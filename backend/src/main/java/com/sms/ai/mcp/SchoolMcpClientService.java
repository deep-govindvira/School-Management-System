package com.sms.ai.mcp;

import io.modelcontextprotocol.client.McpClient;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.client.transport.HttpClientStreamableHttpTransport;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.json.McpJsonMapper;
import io.modelcontextprotocol.spec.McpSchema;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.server.servlet.context.ServletWebServerInitializedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SchoolMcpClientService implements ApplicationListener<ServletWebServerInitializedEvent> {

    private static final Logger log = LoggerFactory.getLogger(SchoolMcpClientService.class);

    private static final String CTX_BEARER_TOKEN = "bearerToken";
    private static final String CTX_TENANT_SLUG = "tenantSlug";

    private final McpProperties mcpProperties;
    private final McpJsonMapper mcpJsonMapper;
    private final int configuredPort;
    private final Object clientLock = new Object();

    private volatile int activePort;
    private volatile McpSyncClient mcpClient;

    public SchoolMcpClientService(
            McpProperties mcpProperties,
            McpJsonMapper mcpJsonMapper,
            @Value("${server.port:8080}") int configuredPort) {
        this.mcpProperties = mcpProperties;
        this.mcpJsonMapper = mcpJsonMapper;
        this.configuredPort = configuredPort;
        this.activePort = configuredPort;
    }

    @Override
    public void onApplicationEvent(ServletWebServerInitializedEvent event) {
        String namespace = event.getApplicationContext().getServerNamespace();
        if (namespace == null || "server".equals(namespace)) {
            int port = event.getWebServer().getPort();
            if (port > 0) {
                this.activePort = port;
            }
        }
    }

    public List<McpSchema.Tool> listAuthorizedTools() {
        requireAuthenticatedJwt();
        McpSyncClient client = getInitializedClient();
        List<McpSchema.Tool> tools = new ArrayList<>();
        String cursor = null;
        do {
            McpSchema.ListToolsResult page = cursor == null
                    ? client.listTools()
                    : client.listTools(cursor);
            if (page.tools() != null) {
                tools.addAll(page.tools());
            }
            cursor = page.nextCursor();
        } while (cursor != null && !cursor.isBlank());
        return tools;
    }

    public Object callTool(String toolName, Map<String, Object> arguments) {
        requireAuthenticatedJwt();
        McpSyncClient client = getInitializedClient();
        McpSchema.CallToolResult result = client.callTool(new McpSchema.CallToolRequest(
                toolName,
                arguments != null ? arguments : Map.of()
        ));
        return unwrapResult(result);
    }

    @PreDestroy
    public void shutdown() {
        synchronized (clientLock) {
            if (mcpClient != null) {
                try {
                    mcpClient.closeGracefully();
                } catch (Exception ex) {
                    log.debug("Ignoring MCP client shutdown error: {}", ex.getMessage());
                }
                mcpClient = null;
            }
        }
    }

    private McpSyncClient getInitializedClient() {
        McpSyncClient current = this.mcpClient;
        if (current != null && current.isInitialized()) {
            return current;
        }
        synchronized (clientLock) {
            if (this.mcpClient == null || !this.mcpClient.isInitialized()) {
                if (this.mcpClient != null) {
                    try {
                        this.mcpClient.closeGracefully();
                    } catch (Exception ignored) {
                    }
                }
                McpSyncClient created = buildClient();
                created.initialize();
                this.mcpClient = created;
            }
            return this.mcpClient;
        }
    }

    private McpSyncClient buildClient() {
        EndpointTarget target = resolveEndpoint();
        HttpClientStreamableHttpTransport transport = HttpClientStreamableHttpTransport.builder(target.baseUrl())
                .endpoint(target.endpointPath())
                .jsonMapper(mcpJsonMapper)
                .customizeClient(builder -> builder
                        .version(HttpClient.Version.HTTP_1_1)
                        .connectTimeout(Duration.ofSeconds(5)))
                .connectTimeout(Duration.ofSeconds(5))
                .openConnectionOnStartup(false)
                .resumableStreams(false)
                .httpRequestCustomizer(this::applyAuthHeaders)
                .build();

        return McpClient.sync(transport)
                .clientInfo(new McpSchema.Implementation("vidyasetu-ai-assistant", "1.0.0"))
                .requestTimeout(Duration.ofSeconds(15))
                .initializationTimeout(Duration.ofSeconds(10))
                .transportContextProvider(this::captureAuthTransportContext)
                .build();
    }

    private EndpointTarget resolveEndpoint() {
        String configuredUrl = mcpProperties.getServerUrl();
        if (!configuredUrl.isBlank()) {
            URI uri = URI.create(configuredUrl);
            String baseUrl = uri.getScheme() + "://" + uri.getRawAuthority();
            String path = uri.getRawPath();
            String endpoint = (path == null || path.isBlank()) ? mcpProperties.getEndpoint() : path;
            return new EndpointTarget(baseUrl, endpoint);
        }
        int port = activePort > 0 ? activePort : configuredPort;
        return new EndpointTarget("http://127.0.0.1:" + port, mcpProperties.getEndpoint());
    }

    private McpTransportContext captureAuthTransportContext() {
        Map<String, Object> ctx = new HashMap<>();
        String bearer = extractBearerTokenOrNull();
        if (bearer != null) {
            ctx.put(CTX_BEARER_TOKEN, bearer);
        }
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            String tenantSlug = attrs.getRequest().getHeader("X-Tenant-Slug");
            if (tenantSlug != null && !tenantSlug.isBlank()) {
                ctx.put(CTX_TENANT_SLUG, tenantSlug.trim());
            }
        }
        return McpTransportContext.create(ctx);
    }

    private void applyAuthHeaders(
            HttpRequest.Builder requestBuilder,
            String method,
            URI uri,
            String body,
            McpTransportContext ctx) {
        if (ctx == null) {
            return;
        }
        Object bearer = ctx.get(CTX_BEARER_TOKEN);
        if (bearer instanceof String token && !token.isBlank()) {
            requestBuilder.header("Authorization", "Bearer " + token);
        }
        Object slug = ctx.get(CTX_TENANT_SLUG);
        if (slug instanceof String tenantSlug && !tenantSlug.isBlank()) {
            requestBuilder.header("X-Tenant-Slug", tenantSlug);
        }
    }

    private Object unwrapResult(McpSchema.CallToolResult result) {
        if (result == null) {
            return Map.of();
        }
        if (result.structuredContent() != null) {
            return result.structuredContent();
        }
        if (result.content() == null || result.content().isEmpty()) {
            return Map.of();
        }
        String joinedText = result.content().stream()
                .filter(McpSchema.TextContent.class::isInstance)
                .map(c -> ((McpSchema.TextContent) c).text())
                .collect(Collectors.joining("\n"));
        if (joinedText.isBlank()) {
            return Map.of();
        }
        try {
            return mcpJsonMapper.readValue(joinedText, Object.class);
        } catch (Exception ex) {
            return joinedText;
        }
    }

    private static void requireAuthenticatedJwt() {
        if (extractBearerTokenOrNull() == null) {
            throw new IllegalStateException("Authenticated JWT is required to invoke VidyaSetu MCP tools");
        }
    }

    private static String extractBearerTokenOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwtAuth) {
            String value = jwtAuth.getToken().getTokenValue();
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private record EndpointTarget(String baseUrl, String endpointPath) {}
}
