package com.sms.platform;

import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PlatformController {

    private final TenantLookupService tenantLookupService;
    private final JdbcTemplate jdbcTemplate;

    public PlatformController(TenantLookupService tenantLookupService, JdbcTemplate jdbcTemplate) {
        this.tenantLookupService = tenantLookupService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/tenants/resolve")
    public TenantLookupService.TenantSummary resolveTenant(@RequestParam String slug) {
        return tenantLookupService.getTenantBySlug(slug);
    }

    @GetMapping("/platform/campuses")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<CampusDto> listCampuses() {
        return jdbcTemplate.query(
                "SELECT id, code, name, address, timezone, is_active FROM campuses ORDER BY name",
                (rs, rowNum) -> new CampusDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("address"),
                        rs.getString("timezone"),
                        rs.getBoolean("is_active")
                )
        );
    }

    @GetMapping("/platform/feature-flags")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<FeatureFlagDto> listFeatureFlags() {
        return jdbcTemplate.query(
                "SELECT flag_key, enabled FROM feature_flags ORDER BY flag_key",
                (rs, rowNum) -> new FeatureFlagDto(rs.getString("flag_key"), rs.getBoolean("enabled"))
        );
    }

    @PutMapping("/platform/feature-flags/{flagKey}")
    @PreAuthorize("hasAuthority('TENANT_MANAGE')")
    @Transactional
    public FeatureFlagDto upsertFeatureFlag(
            @PathVariable String flagKey,
            @Valid @RequestBody UpdateFlagRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        jdbcTemplate.update(
                """
                INSERT INTO feature_flags (id, tenant_id, flag_key, enabled)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (tenant_id, flag_key)
                DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = NOW()
                """,
                UUID.randomUUID(), tenantId, flagKey, req.enabled()
        );
        tenantLookupService.recordAudit("FEATURE_FLAG_UPDATED", "feature_flag", flagKey, "{\"enabled\":" + req.enabled() + "}");
        return new FeatureFlagDto(flagKey, req.enabled());
    }

    @GetMapping("/platform/audit-logs")
    @PreAuthorize("hasAuthority('AUDIT_READ')")
    public List<AuditLogDto> listAuditLogs(@RequestParam(defaultValue = "50") int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return jdbcTemplate.query(
                """
                SELECT a.id, a.action, a.entity_type, a.entity_id, a.details_json, a.created_at,
                       COALESCE(u.email, 'system') AS actor_email
                FROM audit_logs a
                LEFT JOIN users u ON u.id = a.actor_user_id
                ORDER BY a.created_at DESC
                LIMIT ?
                """,
                (rs, rowNum) -> new AuditLogDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("actor_email"),
                        rs.getString("action"),
                        rs.getString("entity_type"),
                        rs.getString("entity_id"),
                        rs.getString("details_json"),
                        rs.getObject("created_at", OffsetDateTime.class)
                ),
                safeLimit
        );
    }

    public record CampusDto(UUID id, String code, String name, String address, String timezone, boolean isActive) {}
    public record FeatureFlagDto(String flagKey, boolean enabled) {}
    public record UpdateFlagRequest(boolean enabled) {}
    public record AuditLogDto(UUID id, String actorEmail, String action, String entityType,
                              String entityId, String detailsJson, OffsetDateTime createdAt) {}
}
