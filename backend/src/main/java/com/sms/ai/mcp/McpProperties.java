package com.sms.ai.mcp;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class McpProperties {

    @Value("${sms.ai.mcp.endpoint:/mcp}")
    private String endpoint;

    @Value("${sms.ai.mcp.server-url:}")
    private String serverUrl;

    public String getEndpoint() {
        return endpoint != null && !endpoint.isBlank() ? endpoint.trim() : "/mcp";
    }

    public String getServerUrl() {
        return serverUrl != null ? serverUrl.trim() : "";
    }
}
