package com.sms.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class GeminiProperties {

    @Value("${sms.ai.gemini.api-key:}")
    private String apiKey;

    @Value("${sms.ai.gemini.base-url:https://generativelanguage.googleapis.com}")
    private String baseUrl;

    @Value("${sms.ai.gemini.chat-model:gemini-2.5-flash}")
    private String chatModel;

    @Value("${sms.ai.gemini.embed-model:gemini-embedding-001}")
    private String embedModel;

    @Value("${sms.ai.gemini.rate-limit-per-hour:30}")
    private int rateLimitPerHour;

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    public String getApiKey() { return apiKey != null ? apiKey.trim() : ""; }
    public String getBaseUrl() { return baseUrl; }
    public String getChatModel() { return chatModel; }
    public String getEmbedModel() { return embedModel; }
    public int getRateLimitPerHour() { return rateLimitPerHour; }
}
