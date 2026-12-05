package com.sms.platform;

import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.UUID;

@Service
public class TenantLookupService {

    private static final Logger log = LoggerFactory.getLogger(TenantLookupService.class);

    private final TenantRepository tenantRepository;
    private final AuditLogRepository auditLogRepository;
    private final StringRedisTemplate redisTemplate;

    public TenantLookupService(
            TenantRepository tenantRepository,
            AuditLogRepository auditLogRepository,
            StringRedisTemplate redisTemplate) {
        this.tenantRepository = tenantRepository;
        this.auditLogRepository = auditLogRepository;
        this.redisTemplate = redisTemplate;
    }

    public UUID findActiveTenantIdBySlug(String slug) {
        String cacheKey = "platform:tenant-slug:" + slug;
        try {
            String cached = redisTemplate.opsForValue().get(cacheKey);
            if (cached != null) {
                return UUID.fromString(cached);
            }
        } catch (Exception ex) {
            log.debug("Valkey cache lookup skipped for {}: {}", slug, ex.getMessage());
        }

        UUID id = tenantRepository.findBySlugAndStatus(slug, "ACTIVE")
                .map(Tenant::getId)
                .orElse(null);
        if (id == null) {
            return null;
        }
        try {
            redisTemplate.opsForValue().set(cacheKey, id.toString(), Duration.ofMinutes(15));
        } catch (Exception ex) {
            log.debug("Valkey cache write skipped for {}: {}", slug, ex.getMessage());
        }
        return id;
    }

    public TenantSummary getTenantBySlug(String slug) {
        Tenant tenant = tenantRepository.findBySlug(slug)
                .orElseThrow(() -> new DomainNotFoundException("School tenant not found: " + slug));
        return toSummary(tenant);
    }

    public TenantSummary getCurrentTenant() {
        UUID tenantId = TenantContext.requireTenantId();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("Tenant not found: " + tenantId));
        return toSummary(tenant);
    }

    @Transactional
    public void recordAudit(String action, String entityType, String entityId, String detailsJson) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        AuditLog entry = new AuditLog();
        entry.setId(UUID.randomUUID());
        entry.setTenantId(tenantId);
        entry.setActorUserId(actor != null ? actor.userId() : null);
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setDetailsJson(detailsJson);
        auditLogRepository.save(entry);
        log.info("Audit recorded: tenant={} action={} entityType={} entityId={}", tenantId, action, entityType, entityId);
    }

    public static TenantSummary toSummary(Tenant t) {
        return new TenantSummary(
                t.getId(), t.getSlug(), t.getName(), t.getTimezone(), t.getCurrency(),
                t.getStatus(), t.getSubscriptionPlan(), t.getSubscriptionStatus(), t.getMaxStudents()
        );
    }

    public record TenantSummary(UUID id, String slug, String name, String timezone, String currency, String status,
                                String subscriptionPlan, String subscriptionStatus, int maxStudents) {}
}
