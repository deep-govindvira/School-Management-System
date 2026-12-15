package com.sms.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class GeminiProperties {

    @Value("${sms.ai.gemini.api-key:}")
    private String apiKey;

    @Value("${sms.ai.gemini.base-url:https://generativelanguage.googleapis.com}")
    private String baseUrl;

    @Value("${sms.ai.gemini.chat-model:gemini-flash-latest}")
    private String chatModel;

    @Value("${sms.ai.gemini.rate-limit-per-hour:30}")
    private int rateLimitPerHour;

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    public String getApiKey() { return apiKey != null ? apiKey.trim() : ""; }
    public String getBaseUrl() { return baseUrl; }
    public String getChatModel() { return chatModel; }
    public int getRateLimitPerHour() { return rateLimitPerHour; }
}
