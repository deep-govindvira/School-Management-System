package com.sms.platform;

import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PlatformController {

    private final TenantLookupService tenantLookupService;
    private final JdbcTemplate jdbcTemplate;
    private final CognitoIdentityProviderClient cognitoClient;

    @Value("${sms.aws.cognito.user-pool-id}")
    private String userPoolId;

    public PlatformController(
            TenantLookupService tenantLookupService,
            JdbcTemplate jdbcTemplate,
            CognitoIdentityProviderClient cognitoClient) {
        this.tenantLookupService = tenantLookupService;
        this.jdbcTemplate = jdbcTemplate;
        this.cognitoClient = cognitoClient;
    }

    @GetMapping("/tenants/resolve")
    public TenantLookupService.TenantSummary resolveTenant(@RequestParam String slug) {
        return tenantLookupService.getTenantBySlug(slug);
    }

    @GetMapping("/platform/tenants")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public List<TenantLookupService.TenantSummary> listAllTenants() {
        return jdbcTemplate.query(
                "SELECT id, slug, name, timezone, currency, status, subscription_plan, subscription_status, max_students FROM tenants WHERE slug <> 'platform' ORDER BY created_at DESC",
                (rs, rowNum) -> new TenantLookupService.TenantSummary(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("slug"),
                        rs.getString("name"),
                        rs.getString("timezone"),
                        rs.getString("currency"),
                        rs.getString("status"),
                        rs.getString("subscription_plan"),
                        rs.getString("subscription_status"),
                        rs.getInt("max_students")
                )
        );
    }

    @PostMapping("/platform/tenants")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    @Transactional
    public TenantLookupService.TenantSummary createTenant(@Valid @RequestBody CreateTenantRequest req) {
        UUID tenantId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO tenants (id, slug, name, timezone, currency, status)
                VALUES (?, ?, ?, ?, ?, 'ACTIVE')
                """,
                tenantId, req.slug(), req.name(), req.timezone(), req.currency()
        );

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                jdbcTemplate.update(
                        "INSERT INTO campuses (id, tenant_id, code, name, timezone) VALUES (?, ?, 'MAIN', ?, ?)",
                        UUID.randomUUID(), tenantId, req.name() + " Main Campus", req.timezone()
                );

                List<String> schoolRoles = List.of(
                        "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "PARENT", "STUDENT", "LIBRARIAN"
                );
                for (String code : schoolRoles) {
                    UUID roleId = UUID.randomUUID();
                    String display = switch (code) {
                        case "SCHOOL_ADMIN" -> "School Admin";
                        case "PRINCIPAL" -> "Principal";
                        case "TEACHER" -> "Teacher";
                        case "ACCOUNTANT" -> "Accountant";
                        case "PARENT" -> "Parent";
                        case "STUDENT" -> "Student";
                        case "LIBRARIAN" -> "Librarian";
                        default -> code;
                    };
                    jdbcTemplate.update(
                            "INSERT INTO roles (id, tenant_id, code, name) VALUES (?, ?, ?, ?)",
                            roleId, tenantId, code, display
                    );
                    if ("SCHOOL_ADMIN".equals(code) || "PRINCIPAL".equals(code)) {
                        jdbcTemplate.update(
                                """
                                INSERT INTO role_permissions (role_id, permission_code, tenant_id)
                                SELECT ?, code, ? FROM permissions WHERE code <> 'PLATFORM_ADMIN'
                                """,
                                roleId, tenantId
                        );
                    }
                }
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to seed new tenant", t);
        }

        tenantLookupService.recordAudit("TENANT_CREATED", "tenant", tenantId.toString(),
                "{\"slug\":\"" + req.slug() + "\"}");
        return tenantLookupService.getTenantBySlug(req.slug());
    }

    @PutMapping("/platform/tenants/{tenantId}/subscription")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    @Transactional
    public TenantLookupService.TenantSummary updateSubscription(
            @PathVariable UUID tenantId,
            @Valid @RequestBody UpdateSubscriptionRequest req) {
        jdbcTemplate.update(
                """
                UPDATE tenants
                SET subscription_plan = ?, subscription_status = ?, max_students = ?, updated_at = NOW()
                WHERE id = ?
                """,
                req.subscriptionPlan(), req.subscriptionStatus(), req.maxStudents(), tenantId
        );
        tenantLookupService.recordAudit("SUBSCRIPTION_UPDATED", "tenant", tenantId.toString(),
                "{\"plan\":\"" + req.subscriptionPlan() + "\",\"status\":\"" + req.subscriptionStatus() + "\"}");
        String slug = jdbcTemplate.queryForObject("SELECT slug FROM tenants WHERE id = ?", String.class, tenantId);
        return tenantLookupService.getTenantBySlug(slug);
    }

    @PostMapping("/platform/tenants/{tenantId}/school-admins")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    @Transactional
    public java.util.Map<String, Object> provisionSchoolAdmin(
            @PathVariable UUID tenantId,
            @Valid @RequestBody CreateSchoolAdminRequest req) {
        String cognitoSub = req.email();
        try {
            var created = cognitoClient.adminCreateUser(AdminCreateUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(req.email())
                    .userAttributes(
                            AttributeType.builder().name("email").value(req.email()).build(),
                            AttributeType.builder().name("email_verified").value("true").build(),
                            AttributeType.builder().name("custom:tenant_id").value(tenantId.toString()).build()
                    )
                    .messageAction(MessageActionType.SUPPRESS)
                    .build());
            cognitoClient.adminSetUserPassword(AdminSetUserPasswordRequest.builder()
                    .userPoolId(userPoolId)
                    .username(req.email())
                    .password(req.password())
                    .permanent(true)
                    .build());
            if (created.user() != null) {
                cognitoSub = created.user().attributes().stream()
                        .filter(a -> "sub".equals(a.name()))
                        .map(AttributeType::value)
                        .findFirst()
                        .orElse(req.email());
            }
        } catch (UsernameExistsException ignored) {}

        UUID userId = UUID.randomUUID();
        String finalSub = cognitoSub;
        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                UUID roleId = jdbcTemplate.queryForObject(
                        "SELECT id FROM roles WHERE code = 'SCHOOL_ADMIN' LIMIT 1", UUID.class);
                UUID campusId = jdbcTemplate.queryForObject(
                        "SELECT id FROM campuses LIMIT 1", UUID.class);
                jdbcTemplate.update(
                        """
                        INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, status)
                        VALUES (?, ?, ?, ?, ?, 'ACTIVE')
                        """,
                        userId, tenantId, finalSub, req.email(), req.fullName()
                );
                jdbcTemplate.update(
                        """
                        INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id, campus_id)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        UUID.randomUUID(), tenantId, userId, roleId, campusId
                );
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to create school admin", t);
        }

        tenantLookupService.recordAudit("SCHOOL_ADMIN_PROVISIONED", "user", userId.toString(),
                "{\"email\":\"" + req.email() + "\"}");
        return java.util.Map.of("userId", userId, "email", req.email(), "role", "SCHOOL_ADMIN");
    }

    @GetMapping("/platform/config")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    public List<PlatformConfigDto> listPlatformConfig() {
        return jdbcTemplate.query(
                "SELECT config_key, config_value FROM platform_configs ORDER BY config_key",
                (rs, rowNum) -> new PlatformConfigDto(rs.getString("config_key"), rs.getString("config_value"))
        );
    }

    @PutMapping("/platform/config/{key}")
    @PreAuthorize("hasAuthority('PLATFORM_ADMIN')")
    @Transactional
    public PlatformConfigDto upsertPlatformConfig(@PathVariable String key, @Valid @RequestBody UpdateConfigRequest req) {
        jdbcTemplate.update(
                """
                INSERT INTO platform_configs (config_key, config_value, updated_at)
                VALUES (?, ?, NOW())
                ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = NOW()
                """,
                key, req.value()
        );
        tenantLookupService.recordAudit("PLATFORM_CONFIG_UPDATED", "platform_config", key, "{\"value\":\"" + req.value() + "\"}");
        return new PlatformConfigDto(key, req.value());
    }

    @PutMapping("/platform/settings")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('TENANT_MANAGE')")
    @Transactional
    public TenantLookupService.TenantSummary updateSchoolSettings(@Valid @RequestBody UpdateSchoolSettingsRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        jdbcTemplate.update(
                "UPDATE tenants SET name = ?, timezone = ?, currency = ?, updated_at = NOW() WHERE id = ?",
                req.name(), req.timezone(), req.currency(), tenantId
        );
        tenantLookupService.recordAudit("SCHOOL_SETTINGS_UPDATED", "tenant", tenantId.toString(),
                "{\"name\":\"" + req.name() + "\",\"currency\":\"" + req.currency() + "\"}");
        return tenantLookupService.getCurrentTenant();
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
