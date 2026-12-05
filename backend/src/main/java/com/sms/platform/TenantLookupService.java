package com.sms.platform;

import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

@Service
public class TenantLookupService {

    private final JdbcTemplate jdbcTemplate;
    private final StringRedisTemplate redisTemplate;

    public TenantLookupService(JdbcTemplate jdbcTemplate, StringRedisTemplate redisTemplate) {
        this.jdbcTemplate = jdbcTemplate;
        this.redisTemplate = redisTemplate;
    }

    public UUID findActiveTenantIdBySlug(String slug) {
        String cacheKey = "platform:tenant-slug:" + slug;
        try {
            String cached = redisTemplate.opsForValue().get(cacheKey);
            if (cached != null) {
                return UUID.fromString(cached);
            }
        } catch (Exception ignored) {
            // Degrade gracefully if Valkey is unavailable
        }

        List<UUID> ids = jdbcTemplate.query(
                "SELECT id FROM tenants WHERE slug = ? AND status = 'ACTIVE'",
                (rs, rowNum) -> UUID.fromString(rs.getString("id")),
                slug
        );
        if (ids.isEmpty()) {
            return null;
        }
        UUID id = ids.getFirst();
        try {
            redisTemplate.opsForValue().set(cacheKey, id.toString(), Duration.ofMinutes(15));
        } catch (Exception ignored) {}
        return id;
    }

    public TenantSummary getTenantBySlug(String slug) {
        List<TenantSummary> rows = jdbcTemplate.query(
                "SELECT id, slug, name, timezone, currency, status, subscription_plan, subscription_status, max_students FROM tenants WHERE slug = ?",
                (rs, rowNum) -> new TenantSummary(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("slug"),
                        rs.getString("name"),
                        rs.getString("timezone"),
                        rs.getString("currency"),
                        rs.getString("status"),
                        rs.getString("subscription_plan"),
                        rs.getString("subscription_status"),
                        rs.getInt("max_students")
                ),
                slug
        );
        if (rows.isEmpty()) {
            throw new DomainNotFoundException("School tenant not found: " + slug);
        }
        return rows.getFirst();
    }

    public TenantSummary getCurrentTenant() {
        UUID tenantId = TenantContext.requireTenantId();
        return jdbcTemplate.queryForObject(
                "SELECT id, slug, name, timezone, currency, status, subscription_plan, subscription_status, max_students FROM tenants WHERE id = ?",
                (rs, rowNum) -> new TenantSummary(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("slug"),
                        rs.getString("name"),
                        rs.getString("timezone"),
                        rs.getString("currency"),
                        rs.getString("status"),
                        rs.getString("subscription_plan"),
                        rs.getString("subscription_status"),
                        rs.getInt("max_students")
                ),
                tenantId
        );
    }

    @Transactional
    public void recordAudit(String action, String entityType, String entityId, String detailsJson) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        jdbcTemplate.update(
                """
                INSERT INTO audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                tenantId,
                actor != null ? actor.userId() : null,
                action,
                entityType,
                entityId,
                detailsJson
        );
    }

    public record TenantSummary(UUID id, String slug, String name, String timezone, String currency, String status,
                                String subscriptionPlan, String subscriptionStatus, int maxStudents) {}
}
