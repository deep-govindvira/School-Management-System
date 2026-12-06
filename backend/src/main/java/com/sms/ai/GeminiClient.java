package com.sms.ai;

import com.sms.shared.error.GlobalExceptionHandler.AiUnavailableException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final GeminiProperties properties;
    private final RestClient restClient;

    public GeminiClient(GeminiProperties properties) {
        this.properties = properties;
        this.restClient = RestClient.builder()
                .baseUrl(properties.getBaseUrl())
                .build();
    }

    public boolean isConfigured() {
        return properties.isConfigured();
    }

    public String getChatModel() {
        return properties.getChatModel();
    }

    public String getEmbedModel() {
        return properties.getEmbedModel();
    }

    public float[] embedText(String text, String taskType) {
        requireConfigured();
        String model = properties.getEmbedModel();
        Map<String, Object> body = Map.of(
                "model", "models/" + model,
                "content", Map.of("parts", List.of(Map.of("text", text))),
                "taskType", taskType,
                "outputDimensionality", 768
        );

        Map<String, Object> response = postJson("/v1beta/models/" + model + ":embedContent", body);
        Object embObj = response.get("embedding");
        if (!(embObj instanceof Map<?, ?> embMap) || !(embMap.get("values") instanceof List<?> values)) {
            throw new AiUnavailableException("Gemini embedding response did not contain vector values");
        }
        float[] vec = new float[values.size()];
        for (int i = 0; i < values.size(); i++) {
            vec[i] = ((Number) values.get(i)).floatValue();
        }
        return vec;
    }

    public String generateText(String systemInstruction, String userPrompt) {
        List<Map<String, Object>> contents = List.of(
                Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))
        );
        Map<String, Object> response = generateContent(systemInstruction, contents, null);
        return extractFirstText(response);
    }

    public Map<String, Object> generateContent(
            String systemInstruction,
            List<Map<String, Object>> contents,
            List<Map<String, Object>> functionDeclarations) {
        requireConfigured();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
        body.put("contents", contents);
        if (functionDeclarations != null && !functionDeclarations.isEmpty()) {
            body.put("tools", List.of(Map.of("functionDeclarations", functionDeclarations)));
        }
        return postJson("/v1beta/models/" + properties.getChatModel() + ":generateContent", body);
    }

    public String generateJsonWithParts(
            String systemInstruction,
            List<Map<String, Object>> parts,
            Map<String, Object> responseSchema) {
        requireConfigured();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
        body.put("contents", List.of(Map.of("role", "user", "parts", parts)));
        Map<String, Object> genConfig = new LinkedHashMap<>();
        genConfig.put("responseMimeType", "application/json");
        if (responseSchema != null && !responseSchema.isEmpty()) {
            genConfig.put("responseSchema", responseSchema);
        }
        body.put("generationConfig", genConfig);
        Map<String, Object> response = postJson("/v1beta/models/" + properties.getChatModel() + ":generateContent", body);
        return extractFirstText(response);
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> extractCandidateContent(Map<String, Object> response) {
        Object candsObj = response.get("candidates");
        if (!(candsObj instanceof List<?> candidates) || candidates.isEmpty()) {
            return null;
        }
        Object first = candidates.getFirst();
        if (!(first instanceof Map<?, ?> candMap)) {
            return null;
        }
        Object content = candMap.get("content");
        return content instanceof Map<?, ?> ? (Map<String, Object>) content : null;
    }

    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> extractParts(Map<String, Object> content) {
        if (content == null || !(content.get("parts") instanceof List<?> parts)) {
            return List.of();
        }
        return (List<Map<String, Object>>) parts;
    }

    public static String extractFirstText(Map<String, Object> response) {
        Map<String, Object> content = extractCandidateContent(response);
        StringBuilder sb = new StringBuilder();
        for (Map<String, Object> part : extractParts(content)) {
            Object text = part.get("text");
            if (text instanceof String s && !s.isBlank()) {
                if (!sb.isEmpty()) sb.append("\n");
                sb.append(s);
            }
        }
        if (sb.isEmpty()) {
            throw new AiUnavailableException("Gemini returned an empty response");
        }
        return sb.toString().trim();
    }

    private Map<String, Object> postJson(String uri, Map<String, Object> body) {
        try {
            Map<String, Object> res = restClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", properties.getApiKey())
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);
            return res != null ? res : Map.of();
        } catch (RestClientResponseException ex) {
            log.warn("Gemini API error status={} body={}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new AiUnavailableException("Gemini API request failed (" + ex.getStatusCode().value() + "). Check your GEMINI_API_KEY and model quota.");
        } catch (Exception ex) {
            log.warn("Gemini API network error: {}", ex.getMessage());
            throw new AiUnavailableException("Could not reach Gemini API: " + ex.getMessage());
        }
    }

    private void requireConfigured() {
        if (!properties.isConfigured()) {
            throw new AiUnavailableException("Gemini API key is not configured. Set GEMINI_API_KEY in .env and restart the backend.");
        }
    }
}
