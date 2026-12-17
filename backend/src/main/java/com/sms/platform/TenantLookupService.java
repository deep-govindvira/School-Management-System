package com.sms.platform;

import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

@Service
public class TenantLookupService {

    private static final Logger log = LoggerFactory.getLogger(TenantLookupService.class);

    private final TenantRepository tenantRepository;
    private final StringRedisTemplate redisTemplate;

    public TenantLookupService(TenantRepository tenantRepository, StringRedisTemplate redisTemplate) {
        this.tenantRepository = tenantRepository;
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
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + slug));
        return toSummary(tenant);
    }

    public TenantSummary getCurrentTenant() {
        UUID tenantId = TenantContext.requireTenantId();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        return toSummary(tenant);
    }

    public void evictTenantSlugCache(String slug) {
        try {
            redisTemplate.delete("platform:tenant-slug:" + slug);
        } catch (Exception ex) {
            log.debug("Valkey cache evict skipped for {}: {}", slug, ex.getMessage());
        }
    }

    public boolean isActiveTenant(UUID tenantId) {
        return tenantRepository.findById(tenantId)
                .map(t -> "ACTIVE".equals(t.getStatus()))
                .orElse(false);
    }

    public List<TenantSummary> listOtherActiveTenants(UUID currentTenantId) {
        return tenantRepository.findByStatusOrderByNameAsc("ACTIVE").stream()
                .filter(t -> !t.getId().equals(currentTenantId))
                .map(TenantLookupService::toSummary)
                .toList();
    }

    public static TenantSummary toSummary(Tenant t) {
        return new TenantSummary(t.getId(), t.getSlug(), t.getName(), t.getStatus());
    }

    public record TenantSummary(UUID id, String slug, String name, String status) {}
}
