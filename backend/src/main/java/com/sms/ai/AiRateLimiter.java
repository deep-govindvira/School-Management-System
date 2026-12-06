package com.sms.ai;

import com.sms.shared.error.GlobalExceptionHandler.AiUnavailableException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

@Component
public class AiRateLimiter {

    private static final Logger log = LoggerFactory.getLogger(AiRateLimiter.class);

    private final StringRedisTemplate redisTemplate;
    private final GeminiProperties properties;

    public AiRateLimiter(StringRedisTemplate redisTemplate, GeminiProperties properties) {
        this.redisTemplate = redisTemplate;
        this.properties = properties;
    }

    public void checkAndIncrement(UUID tenantId, UUID userId) {
        String key = "sms:ai:ratelimit:" + tenantId + ":" + userId;
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redisTemplate.expire(key, Duration.ofHours(1));
            }
            if (count != null && count > properties.getRateLimitPerHour()) {
                throw new AiUnavailableException(
                        "Hourly AI quota exceeded (" + properties.getRateLimitPerHour() + " requests/hour). Please try again later.");
            }
        } catch (AiUnavailableException ex) {
            throw ex;
        } catch (Exception ex) {
            // Do not block users if Valkey has a transient hiccup
            log.debug("Valkey rate-limit check skipped: {}", ex.getMessage());
        }
    }
}
