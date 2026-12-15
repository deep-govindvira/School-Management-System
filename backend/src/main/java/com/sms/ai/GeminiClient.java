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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final GeminiProperties properties;
    private final RestClient restClient;
    private final Set<String> unavailableModels = ConcurrentHashMap.newKeySet();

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
        return generateWithFallback(body);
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
        Map<String, Object> response = generateWithFallback(body);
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

    private Map<String, Object> generateWithFallback(Map<String, Object> body) {
        Set<String> candidates = new LinkedHashSet<>();
        if (properties.getChatModel() != null && !properties.getChatModel().isBlank()) {
            candidates.add(properties.getChatModel().trim());
        }
        candidates.add("gemini-3.5-flash-lite");
        candidates.add("gemini-flash-lite-latest");
        candidates.add("gemini-flash-latest");
        candidates.add("gemini-3.5-flash");

        AiUnavailableException lastError = null;
        int idx = 0;
        for (String model : candidates) {
            if (unavailableModels.contains(model)) {
                continue;
            }
            idx++;
            int attempts = idx == 1 ? 2 : 1;
            for (int attempt = 1; attempt <= attempts; attempt++) {
                try {
                    return postJson("/v1beta/models/" + model + ":generateContent", body);
                } catch (RestClientResponseException ex) {
                    int status = ex.getStatusCode().value();
                    String respBody = ex.getResponseBodyAsString();
                    log.warn("Gemini API error model={} status={} body={}", model, ex.getStatusCode(), respBody);
                    if (status == 404) {
                        unavailableModels.add(model);
                        lastError = buildStatusException(status, respBody);
                        break;
                    }
                    if ((status == 503 || status == 429) && attempt < attempts) {
                        sleepBriefly(350);
                        continue;
                    }
                    lastError = buildStatusException(status, respBody);
                    if (status == 503 || status == 429) {
                        break; // Try next fallback model
                    }
                    throw lastError;
                } catch (Exception ex) {
                    log.warn("Gemini API network error model={}: {}", model, ex.getMessage());
                    throw new AiUnavailableException("Could not reach Gemini API: " + ex.getMessage());
                }
            }
        }
        throw lastError != null ? lastError : new AiUnavailableException("Gemini service is temporarily unavailable.");
    }

    private Map<String, Object> postJson(String uri, Map<String, Object> body) {
        Map<String, Object> res = restClient.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .header("x-goog-api-key", properties.getApiKey())
                .body(body)
                .retrieve()
                .body(MAP_TYPE);
        return res != null ? res : Map.of();
    }

    private static AiUnavailableException buildStatusException(int status, String respBody) {
        if (status == 503) {
            return new AiUnavailableException("Gemini model is temporarily experiencing high demand (503). Please try again shortly.");
        }
        if (status == 429) {
            return new AiUnavailableException("Gemini API rate/quota limit reached (429). Please retry in a moment.");
        }
        if (status == 401 || status == 403) {
            return new AiUnavailableException("Gemini API key was rejected (" + status + "). Verify GEMINI_API_KEY in .env.");
        }
        if (status == 404) {
            return new AiUnavailableException("Configured Gemini model is unavailable (404). Update GEMINI_CHAT_MODEL in .env (e.g. gemini-3.5-flash-lite).");
        }
        String preview = respBody != null && !respBody.isBlank()
                ? respBody.replaceAll("\\s+", " ").trim()
                : ("HTTP " + status);
        if (preview.length() > 180) {
            preview = preview.substring(0, 180) + "...";
        }
        return new AiUnavailableException("Gemini API request failed (" + status + "): " + preview);
    }

    private static void sleepBriefly(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
        }
    }

    private void requireConfigured() {
        if (!properties.isConfigured()) {
            throw new AiUnavailableException("Gemini API key is not configured. Set GEMINI_API_KEY in .env and restart the backend.");
        }
    }
}
