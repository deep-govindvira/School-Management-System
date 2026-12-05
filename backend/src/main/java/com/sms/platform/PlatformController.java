package com.sms.platform;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PlatformController {

    private final PlatformService platformService;

    public PlatformController(PlatformService platformService) {
        this.platformService = platformService;
    }

    @GetMapping("/tenants/resolve")
    public TenantLookupService.TenantSummary resolveTenant(@RequestParam String slug) {
        return platformService.resolveTenant(slug);
    }

    @GetMapping("/platform/tenants")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public List<TenantLookupService.TenantSummary> listAllTenants() {
        return platformService.listAllTenants();
    }

    @PostMapping("/platform/tenants")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public TenantLookupService.TenantSummary createTenant(@Valid @RequestBody CreateTenantRequest req) {
        return platformService.createTenant(req.slug(), req.name(), req.timezone(), req.currency());
    }

    @PutMapping("/platform/tenants/{tenantId}/subscription")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public TenantLookupService.TenantSummary updateSubscription(
            @PathVariable UUID tenantId,
            @Valid @RequestBody UpdateSubscriptionRequest req) {
        return platformService.updateSubscription(tenantId, req.subscriptionPlan(), req.subscriptionStatus(), req.maxStudents());
    }

    @PostMapping("/platform/tenants/{tenantId}/school-admins")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public Map<String, Object> provisionSchoolAdmin(
            @PathVariable UUID tenantId,
            @Valid @RequestBody CreateSchoolAdminRequest req) {
        return platformService.provisionSchoolAdmin(tenantId, req.email(), req.fullName(), req.password());
    }

    @GetMapping("/platform/config")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public List<PlatformConfigDto> listPlatformConfig() {
        return platformService.listPlatformConfig();
    }

    @PutMapping("/platform/config/{key}")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public PlatformConfigDto upsertPlatformConfig(@PathVariable String key, @Valid @RequestBody UpdateConfigRequest req) {
        return platformService.upsertPlatformConfig(key, req.value());
    }

    @PutMapping("/platform/settings")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('TENANT_MANAGE')")
    public TenantLookupService.TenantSummary updateSchoolSettings(@Valid @RequestBody UpdateSchoolSettingsRequest req) {
        return platformService.updateSchoolSettings(req.name(), req.timezone(), req.currency());
    }

    @GetMapping("/platform/campuses")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<CampusDto> listCampuses() {
        return platformService.listCampuses();
    }

    @GetMapping("/platform/feature-flags")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<FeatureFlagDto> listFeatureFlags() {
        return platformService.listFeatureFlags();
    }

    @PutMapping("/platform/feature-flags/{flagKey}")
    @PreAuthorize("hasAuthority('TENANT_MANAGE')")
    public FeatureFlagDto upsertFeatureFlag(
            @PathVariable String flagKey,
            @Valid @RequestBody UpdateFlagRequest req) {
        return platformService.upsertFeatureFlag(flagKey, req.enabled());
    }

    @GetMapping("/platform/audit-logs")
    @PreAuthorize("hasAuthority('AUDIT_READ')")
    public List<AuditLogDto> listAuditLogs(@RequestParam(defaultValue = "50") int limit) {
        return platformService.listAuditLogs(limit);
    }

    public record CreateTenantRequest(@NotBlank String slug, @NotBlank String name,
                                      @NotBlank String timezone, @NotBlank String currency) {}
    public record UpdateSubscriptionRequest(@NotBlank String subscriptionPlan, @NotBlank String subscriptionStatus,
                                            @Min(10) int maxStudents) {}
    public record CreateSchoolAdminRequest(@NotBlank @Email String email, @NotBlank String fullName, @NotBlank String password) {}
    public record PlatformConfigDto(String key, String value) {}
    public record UpdateConfigRequest(@NotBlank String value) {}
    public record UpdateSchoolSettingsRequest(@NotBlank String name, @NotBlank String timezone, @NotBlank String currency) {}
    public record CampusDto(UUID id, String code, String name, String address, String timezone, boolean isActive) {}
    public record FeatureFlagDto(String flagKey, boolean enabled) {}
    public record UpdateFlagRequest(boolean enabled) {}
    public record AuditLogDto(UUID id, String actorEmail, String action, String entityType,
                              String entityId, String detailsJson, OffsetDateTime createdAt) {}
}
