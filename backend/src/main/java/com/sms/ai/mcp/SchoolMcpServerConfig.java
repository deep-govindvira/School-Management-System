package com.sms.ai.mcp;

import com.sms.shared.tenant.TenantContext;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.json.McpJsonMapper;
import io.modelcontextprotocol.json.jackson3.JacksonMcpJsonMapper;
import io.modelcontextprotocol.server.McpServer;
import io.modelcontextprotocol.server.McpStatelessSyncServer;
import io.modelcontextprotocol.server.transport.HttpServletStatelessServerTransport;
import io.modelcontextprotocol.server.transport.ServerTransportSecurityValidator;
import io.modelcontextprotocol.spec.McpSchema;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.json.JsonMapper;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Configuration
public class SchoolMcpServerConfig {

    @Bean
    public McpJsonMapper mcpJsonMapper(JsonMapper jsonMapper) {
        return new JacksonMcpJsonMapper(jsonMapper);
    }

    @Bean
    public HttpServletStatelessServerTransport mcpServerTransport(
            McpJsonMapper mcpJsonMapper,
            McpProperties mcpProperties) {
        return HttpServletStatelessServerTransport.builder()
                .jsonMapper(mcpJsonMapper)
                .messageEndpoint(mcpProperties.getEndpoint())
                .contextExtractor(SchoolMcpServerConfig::extractTenantContext)
                .securityValidator(ServerTransportSecurityValidator.NOOP)
                .build();
    }

    @Bean
    public ServletRegistrationBean<HttpServletStatelessServerTransport> mcpServletRegistration(
            HttpServletStatelessServerTransport transport,
            McpProperties mcpProperties) {
        ServletRegistrationBean<HttpServletStatelessServerTransport> bean =
                new ServletRegistrationBean<>(transport, mcpProperties.getEndpoint());
        bean.setName("mcpServerServlet");
        return bean;
    }

    @Bean(destroyMethod = "close")
    public McpStatelessSyncServer mcpStatelessSyncServer(
            HttpServletStatelessServerTransport transport,
            McpJsonMapper mcpJsonMapper,
            SchoolMcpToolService toolService) {
        return McpServer.sync(transport)
                .serverInfo("vidyasetu-school-mcp", "1.0.0")
                .jsonMapper(mcpJsonMapper)
                .capabilities(McpSchema.ServerCapabilities.builder()
                        .tools(false)
                        .build())
                .addToolFilter(toolService::isToolVisible)
                .tools(toolService.buildSpecifications())
                .build();
    }

    private static McpTransportContext extractTenantContext(HttpServletRequest request) {
        Map<String, Object> ctx = new HashMap<>();
        UUID tenantId = TenantContext.currentTenantIdOrNull();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (tenantId != null) {
            ctx.put(SchoolMcpToolService.CTX_TENANT_ID, tenantId);
        }
        if (actor != null) {
            ctx.put(SchoolMcpToolService.CTX_ACTOR, actor);
        }
        return McpTransportContext.create(ctx);
    }
}
