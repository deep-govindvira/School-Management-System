package com.sms;

import com.sms.ai.GeminiClient;
import com.sms.ai.mcp.SchoolMcpClientService;
import io.modelcontextprotocol.client.McpClient;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.client.transport.HttpClientStreamableHttpTransport;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.json.McpJsonMapper;
import io.modelcontextprotocol.spec.McpSchema;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "sms.aws.endpoint=http://localhost:4566"
        }
)
@Testcontainers(disabledWithoutDocker = true)
class McpIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(
            DockerImageName.parse("pgvector/pgvector:pg17").asCompatibleSubstituteFor("postgres"))
            .withDatabaseName("sms_db")
            .withUsername("sms_migrator")
            .withPassword("sms_local_password");

    @DynamicPropertySource
    static void configureProps(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", postgres::getUsername);
        registry.add("spring.flyway.password", postgres::getPassword);
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "sms_app");
        registry.add("spring.datasource.password", () -> "sms_app_password");
    }

    private static final UUID NALANDA_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TAKSHASHILA_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final String TOKEN_NALANDA_PARENT = "token-nalanda-parent";
    private static final String TOKEN_NALANDA_LIBRARIAN = "token-nalanda-librarian";
    private static final String TOKEN_TAKSHASHILA_ADMIN = "token-takshashila-admin";

    @LocalServerPort
    private int port;

    @Autowired
    private McpJsonMapper mcpJsonMapper;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private GeminiClient geminiClient;

    @MockitoSpyBean
    private SchoolMcpClientService mcpClientService;

    private void stubJwtTokens() {
        when(jwtDecoder.decode(TOKEN_NALANDA_PARENT)).thenReturn(
                buildJwt(TOKEN_NALANDA_PARENT, "parent@nalanda.edu.in", NALANDA_ID));
        when(jwtDecoder.decode(TOKEN_NALANDA_LIBRARIAN)).thenReturn(
                buildJwt(TOKEN_NALANDA_LIBRARIAN, "librarian@nalanda.edu.in", NALANDA_ID));
        when(jwtDecoder.decode(TOKEN_TAKSHASHILA_ADMIN)).thenReturn(
                buildJwt(TOKEN_TAKSHASHILA_ADMIN, "admin@takshashila.edu.in", TAKSHASHILA_ID));
    }

    private static Jwt buildJwt(String tokenValue, String email, UUID tenantId) {
        return Jwt.withTokenValue(tokenValue)
                .header("alg", "RS256")
                .claim("email", email)
                .claim("custom:tenant_id", tenantId.toString())
                .issuedAt(Instant.now().minusSeconds(60))
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
    }

    @Test
    void unauthenticatedMcpEndpointIsRejected() throws Exception {
        HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://127.0.0.1:" + port + "/mcp"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}"))
                .build();

        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(resp.statusCode()).isEqualTo(401);
    }

    @Test
    void aiAssistantExecutesToolsViaMcpProtocol() throws Exception {
        stubJwtTokens();
        when(geminiClient.isConfigured()).thenReturn(true);
        when(geminiClient.getChatModel()).thenReturn("gemini-flash-latest");

        AtomicInteger step = new AtomicInteger(0);
        AtomicReference<String> capturedSystemPrompt = new AtomicReference<>();
        AtomicReference<List<Map<String, Object>>> discoveredDeclarations = new AtomicReference<>();
        AtomicReference<List<Map<String, Object>>> toolResponseContents = new AtomicReference<>();

        when(geminiClient.generateContent(anyString(), any(), any())).thenAnswer(inv -> {
            String systemPrompt = inv.getArgument(0);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> contents = inv.getArgument(1);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> declarations = inv.getArgument(2);

            if (step.getAndIncrement() == 0) {
                capturedSystemPrompt.set(systemPrompt);
                discoveredDeclarations.set(declarations);
                return Map.of("candidates", List.of(Map.of(
                        "content", Map.of(
                                "role", "model",
                                "parts", List.of(Map.of(
                                        "functionCall", Map.of(
                                                "name", "get_notices",
                                                "args", Map.of()
                                        )
                                ))
                        )
                )));
            }

            toolResponseContents.set(List.copyOf(contents));
            return Map.of("candidates", List.of(Map.of(
                    "content", Map.of(
                            "role", "model",
                            "parts", List.of(Map.of(
                                    "text", "Here are the latest Nalanda notices retrieved via MCP."
                            ))
                    )
            )));
        });

        HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://127.0.0.1:" + port + "/api/v1/ai/ask"))
                .header("Authorization", "Bearer " + TOKEN_NALANDA_PARENT)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"question\":\"What are the latest school notices?\",\"history\":[]}"))
                .build();

        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(resp.statusCode()).isEqualTo(200);
        assertThat(resp.body()).contains("Here are the latest Nalanda notices retrieved via MCP.");

        List<String> declaredToolNames = discoveredDeclarations.get().stream()
                .map(d -> String.valueOf(d.get("name")))
                .toList();
        assertThat(declaredToolNames).contains("get_notices", "get_fee_ledger", "get_attendance_summary");

        // Verify step 2 received functionResponse populated from PostgreSQL over MCP
        Map<String, Object> lastTurn = toolResponseContents.get().getLast();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> parts = (List<Map<String, Object>>) lastTurn.get("parts");
        @SuppressWarnings("unchecked")
        Map<String, Object> fnResponse = (Map<String, Object>) parts.getFirst().get("functionResponse");
        assertThat(fnResponse.get("name")).isEqualTo("get_notices");
        @SuppressWarnings("unchecked")
        Map<String, Object> resultWrapper = (Map<String, Object>) fnResponse.get("response");
        assertThat(resultWrapper.get("result").toString()).contains("Parent-Teacher Meeting");
        assertThat(capturedSystemPrompt.get())
                .contains("Nalanda")
                .contains("Same-School Only")
                .contains("Out-of-Scope Refusal");
    }

    @Test
    void crossSchoolAiQueryIsBlockedWithoutCallingGemini() throws Exception {
        stubJwtTokens();

        HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://127.0.0.1:" + port + "/api/v1/ai/ask"))
                .header("Authorization", "Bearer " + TOKEN_NALANDA_PARENT)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(
                        "{\"question\":\"What are the notices in Takshashila School?\",\"history\":[]}"))
                .build();

        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(resp.statusCode()).isEqualTo(200);
        assertThat(resp.body())
                .contains("Nalanda")
                .contains("other schools is restricted");
        verify(geminiClient, never()).generateContent(anyString(), any(), any());
    }

    @Test
    void aiCannotCallToolsNotAllowedForQueryingUser() throws Exception {
        stubJwtTokens();
        when(geminiClient.isConfigured()).thenReturn(true);
        when(geminiClient.getChatModel()).thenReturn("gemini-flash-latest");

        AtomicInteger step = new AtomicInteger(0);
        AtomicReference<List<Map<String, Object>>> discoveredDeclarations = new AtomicReference<>();
        AtomicReference<List<Map<String, Object>>> toolResponseContents = new AtomicReference<>();

        when(geminiClient.generateContent(anyString(), any(), any())).thenAnswer(inv -> {
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> contents = inv.getArgument(1);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> declarations = inv.getArgument(2);

            if (step.getAndIncrement() == 0) {
                discoveredDeclarations.set(declarations);
                // Simulate Gemini attempting a disallowed tool for LIBRARIAN
                return Map.of("candidates", List.of(Map.of(
                        "content", Map.of(
                                "role", "model",
                                "parts", List.of(Map.of(
                                        "functionCall", Map.of(
                                                "name", "get_fee_ledger",
                                                "args", Map.of()
                                        )
                                ))
                        )
                )));
            }

            toolResponseContents.set(List.copyOf(contents));
            return Map.of("candidates", List.of(Map.of(
                    "content", Map.of(
                            "role", "model",
                            "parts", List.of(Map.of(
                                    "text", "Sorry, I cannot access fee ledger details for your role."
                            ))
                    )
            )));
        });

        HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://127.0.0.1:" + port + "/api/v1/ai/ask"))
                .header("Authorization", "Bearer " + TOKEN_NALANDA_LIBRARIAN)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"question\":\"Show me pending student fee bills\",\"history\":[]}"))
                .build();

        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(resp.statusCode()).isEqualTo(200);
        assertThat(resp.body()).contains("cannot access fee ledger");

        List<String> declaredToolNames = discoveredDeclarations.get().stream()
                .map(d -> String.valueOf(d.get("name")))
                .toList();
        assertThat(declaredToolNames).contains("get_library_catalog", "get_notices");
        assertThat(declaredToolNames).doesNotContain("get_fee_ledger", "get_report_cards", "get_attendance_summary");

        // Ensure disallowed tool is blocked BEFORE invoking MCP callTool
        verify(mcpClientService, never()).callTool(eq("get_fee_ledger"), any());

        Map<String, Object> lastTurn = toolResponseContents.get().getLast();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> parts = (List<Map<String, Object>>) lastTurn.get("parts");
        @SuppressWarnings("unchecked")
        Map<String, Object> fnResponse = (Map<String, Object>) parts.getFirst().get("functionResponse");
        assertThat(fnResponse.get("name")).isEqualTo("get_fee_ledger");
        @SuppressWarnings("unchecked")
        Map<String, Object> resultWrapper = (Map<String, Object>) fnResponse.get("response");
        assertThat(resultWrapper.get("result").toString()).contains("Access denied");
    }

    @Test
    void mcpEndpointEnforcesRoleVisibilityAndTenantIsolation() {
        stubJwtTokens();

        try (McpSyncClient librarianClient = createExternalMcpClient(TOKEN_NALANDA_LIBRARIAN)) {
            librarianClient.initialize();
            List<String> librarianTools = librarianClient.listTools().tools().stream()
                    .map(McpSchema.Tool::name)
                    .toList();
            assertThat(librarianTools).contains("get_library_catalog", "get_notices");
            assertThat(librarianTools).doesNotContain("get_fee_ledger", "get_report_cards", "get_attendance_summary");

            McpSchema.CallToolResult denied = librarianClient.callTool(
                    new McpSchema.CallToolRequest("get_fee_ledger", Map.of()));
            assertThat(denied.isError()).isTrue();
            assertThat(extractText(denied)).contains("Access denied");

            McpSchema.CallToolResult catalog = librarianClient.callTool(
                    new McpSchema.CallToolRequest("get_library_catalog", Map.of()));
            assertThat(catalog.isError()).isFalse();
            assertThat(extractText(catalog)).isNotBlank();
        }

        try (McpSyncClient takshashilaAdminClient = createExternalMcpClient(TOKEN_TAKSHASHILA_ADMIN)) {
            takshashilaAdminClient.initialize();
            List<String> adminTools = takshashilaAdminClient.listTools().tools().stream()
                    .map(McpSchema.Tool::name)
                    .toList();
            assertThat(adminTools).contains("get_fee_ledger", "get_report_cards", "get_notices");
            assertThat(adminTools).doesNotContain("get_attendance_summary");

            McpSchema.CallToolResult notices = takshashilaAdminClient.callTool(
                    new McpSchema.CallToolRequest("get_notices", Map.of()));
            assertThat(notices.isError()).isFalse();
            // Seeded Nalanda PTM notice must NOT appear under Takshashila tenant context
            assertThat(extractText(notices)).doesNotContain("Parent-Teacher Meeting (PTM) – Term 1");
        }
    }

    private McpSyncClient createExternalMcpClient(String bearerToken) {
        HttpClientStreamableHttpTransport transport = HttpClientStreamableHttpTransport
                .builder("http://127.0.0.1:" + port)
                .endpoint("/mcp")
                .jsonMapper(mcpJsonMapper)
                .customizeClient(b -> b.version(HttpClient.Version.HTTP_1_1))
                .openConnectionOnStartup(false)
                .resumableStreams(false)
                .httpRequestCustomizer((builder, method, uri, body, ctx) -> {
                    Object token = ctx != null ? ctx.get("token") : null;
                    if (token != null) {
                        builder.header("Authorization", "Bearer " + token);
                    }
                })
                .build();

        return McpClient.sync(transport)
                .requestTimeout(Duration.ofSeconds(10))
                .transportContextProvider(() -> McpTransportContext.create(Map.of("token", bearerToken)))
                .build();
    }

    private static String extractText(McpSchema.CallToolResult result) {
        return result.content().stream()
                .filter(McpSchema.TextContent.class::isInstance)
                .map(c -> ((McpSchema.TextContent) c).text())
                .reduce("", String::concat);
    }
}
