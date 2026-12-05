package com.sms.platform;

import com.sms.identity.Permission;
import com.sms.identity.PermissionRepository;
import com.sms.identity.Role;
import com.sms.identity.RolePermission;
import com.sms.identity.RolePermissionRepository;
import com.sms.identity.RoleRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.identity.UserRoleAssignment;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class PlatformService {

    private static final Logger log = LoggerFactory.getLogger(PlatformService.class);

    private final TenantLookupService tenantLookupService;
    private final TenantRepository tenantRepository;
    private final CampusRepository campusRepository;
    private final FeatureFlagRepository featureFlagRepository;
    private final PlatformConfigRepository platformConfigRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final CognitoIdentityProviderClient cognitoClient;
    private final TransactionTemplate transactionTemplate;

    @Value("${sms.aws.cognito.user-pool-id}")
    private String userPoolId;

    public PlatformService(
            TenantLookupService tenantLookupService,
            TenantRepository tenantRepository,
            CampusRepository campusRepository,
            FeatureFlagRepository featureFlagRepository,
            PlatformConfigRepository platformConfigRepository,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            PermissionRepository permissionRepository,
            RolePermissionRepository rolePermissionRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            CognitoIdentityProviderClient cognitoClient,
            TransactionTemplate transactionTemplate) {
        this.tenantLookupService = tenantLookupService;
        this.tenantRepository = tenantRepository;
        this.campusRepository = campusRepository;
        this.featureFlagRepository = featureFlagRepository;
        this.platformConfigRepository = platformConfigRepository;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.rolePermissionRepository = rolePermissionRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.cognitoClient = cognitoClient;
        this.transactionTemplate = transactionTemplate;
    }

    public TenantLookupService.TenantSummary resolveTenant(String slug) {
        return tenantLookupService.getTenantBySlug(slug);
    }

    public List<TenantLookupService.TenantSummary> listAllTenants() {
        return tenantRepository.findBySlugNotOrderByCreatedAtDesc("platform").stream()
                .map(TenantLookupService::toSummary)
                .toList();
    }

    public TenantLookupService.TenantSummary createTenant(String slug, String name, String timezone, String currency) {
        UUID tenantId = UUID.randomUUID();
        Tenant tenant = new Tenant();
        tenant.setId(tenantId);
        tenant.setSlug(slug);
        tenant.setName(name);
        tenant.setTimezone(timezone);
        tenant.setCurrency(currency);
        tenant.setStatus("ACTIVE");
        tenantRepository.save(tenant);

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                transactionTemplate.executeWithoutResult(status -> {
                    Campus campus = new Campus();
                    campus.setId(UUID.randomUUID());
                    campus.setTenantId(tenantId);
                    campus.setCode("MAIN");
                    campus.setName(name + " Main Campus");
                    campus.setTimezone(timezone);
                    campusRepository.save(campus);

                    List<Permission> schoolPerms = permissionRepository.findByCodeNot("PLATFORM_ADMIN");
                    List<String> schoolRoles = List.of(
                            "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "PARENT", "STUDENT", "LIBRARIAN"
                    );
                    for (String code : schoolRoles) {
                        Role role = new Role();
                        role.setId(UUID.randomUUID());
                        role.setTenantId(tenantId);
                        role.setCode(code);
                        role.setName(formatRoleName(code));
                        roleRepository.save(role);

                        if ("SCHOOL_ADMIN".equals(code) || "PRINCIPAL".equals(code)) {
                            List<RolePermission> mappings = schoolPerms.stream()
                                    .map(p -> new RolePermission(role.getId(), p.getCode(), tenantId))
                                    .toList();
                            rolePermissionRepository.saveAll(mappings);
                        }
                    }
                });
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to seed new tenant", t);
        }

        tenantLookupService.recordAudit("TENANT_CREATED", "tenant", tenantId.toString(), "{\"slug\":\"" + slug + "\"}");
        log.info("Provisioned new school tenant slug={} id={}", slug, tenantId);
        return TenantLookupService.toSummary(tenant);
    }

    @Transactional
    public TenantLookupService.TenantSummary updateSubscription(UUID tenantId, String plan, String status, int maxStudents) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("Tenant not found: " + tenantId));
        tenant.setSubscriptionPlan(plan);
        tenant.setSubscriptionStatus(status);
        tenant.setMaxStudents(maxStudents);
        tenant.setUpdatedAt(OffsetDateTime.now());
        tenantRepository.save(tenant);

        tenantLookupService.recordAudit("SUBSCRIPTION_UPDATED", "tenant", tenantId.toString(),
                "{\"plan\":\"" + plan + "\",\"status\":\"" + status + "\"}");
        log.info("Updated subscription for tenant={} plan={} status={}", tenantId, plan, status);
        return TenantLookupService.toSummary(tenant);
    }

    public Map<String, Object> provisionSchoolAdmin(UUID tenantId, String email, String fullName, String password) {
        String cognitoSub = email;
        try {
            var created = cognitoClient.adminCreateUser(AdminCreateUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .userAttributes(
                            AttributeType.builder().name("email").value(email).build(),
                            AttributeType.builder().name("email_verified").value("true").build(),
                            AttributeType.builder().name("custom:tenant_id").value(tenantId.toString()).build()
                    )
                    .messageAction(MessageActionType.SUPPRESS)
                    .build());
            cognitoClient.adminSetUserPassword(AdminSetUserPasswordRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .password(password)
                    .permanent(true)
                    .build());
            if (created.user() != null) {
                cognitoSub = created.user().attributes().stream()
                        .filter(a -> "sub".equals(a.name()))
                        .map(AttributeType::value)
                        .findFirst()
                        .orElse(email);
            }
        } catch (UsernameExistsException ignored) {
            log.debug("Cognito user already exists for {}", email);
        }

        UUID userId = UUID.randomUUID();
        String finalSub = cognitoSub;
        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                transactionTemplate.executeWithoutResult(status -> {
                    Role role = roleRepository.findByCode("SCHOOL_ADMIN")
                            .orElseThrow(() -> new DomainNotFoundException("SCHOOL_ADMIN role not found"));
                    UUID campusId = campusRepository.findAllByOrderByNameAsc().stream()
                            .findFirst()
                            .map(Campus::getId)
                            .orElse(null);

                    User user = new User();
                    user.setId(userId);
                    user.setTenantId(tenantId);
                    user.setCognitoSub(finalSub);
                    user.setEmail(email);
                    user.setFullName(fullName);
                    user.setStatus("ACTIVE");
                    userRepository.save(user);

                    UserRoleAssignment assignment = new UserRoleAssignment();
                    assignment.setId(UUID.randomUUID());
                    assignment.setTenantId(tenantId);
                    assignment.setUserId(userId);
                    assignment.setRoleId(role.getId());
                    assignment.setCampusId(campusId);
                    userRoleAssignmentRepository.save(assignment);
                });
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to create school admin", t);
        }

        tenantLookupService.recordAudit("SCHOOL_ADMIN_PROVISIONED", "user", userId.toString(), "{\"email\":\"" + email + "\"}");
        log.info("Provisioned SCHOOL_ADMIN email={} for tenant={}", email, tenantId);
        return Map.of("userId", userId, "email", email, "role", "SCHOOL_ADMIN");
    }

    public List<PlatformController.PlatformConfigDto> listPlatformConfig() {
        return platformConfigRepository.findAllByOrderByConfigKeyAsc().stream()
                .map(c -> new PlatformController.PlatformConfigDto(c.getConfigKey(), c.getConfigValue()))
                .toList();
    }

    @Transactional
    public PlatformController.PlatformConfigDto upsertPlatformConfig(String key, String value) {
        PlatformConfig cfg = platformConfigRepository.findById(key).orElseGet(PlatformConfig::new);
        cfg.setConfigKey(key);
        cfg.setConfigValue(value);
        cfg.setUpdatedAt(OffsetDateTime.now());
        platformConfigRepository.save(cfg);

        tenantLookupService.recordAudit("PLATFORM_CONFIG_UPDATED", "platform_config", key, "{\"value\":\"" + value + "\"}");
        return new PlatformController.PlatformConfigDto(key, value);
    }

    @Transactional
    public TenantLookupService.TenantSummary updateSchoolSettings(String name, String timezone, String currency) {
        UUID tenantId = TenantContext.requireTenantId();
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("Tenant not found: " + tenantId));
        tenant.setName(name);
        tenant.setTimezone(timezone);
        tenant.setCurrency(currency);
        tenant.setUpdatedAt(OffsetDateTime.now());
        tenantRepository.save(tenant);

        tenantLookupService.recordAudit("SCHOOL_SETTINGS_UPDATED", "tenant", tenantId.toString(),
                "{\"name\":\"" + name + "\",\"currency\":\"" + currency + "\"}");
        return TenantLookupService.toSummary(tenant);
    }

    public List<PlatformController.CampusDto> listCampuses() {
        return campusRepository.findAllByOrderByNameAsc().stream()
                .map(c -> new PlatformController.CampusDto(c.getId(), c.getCode(), c.getName(), c.getAddress(), c.getTimezone(), c.isActive()))
                .toList();
    }

    public List<PlatformController.FeatureFlagDto> listFeatureFlags() {
        return featureFlagRepository.findAllByOrderByFlagKeyAsc().stream()
                .map(f -> new PlatformController.FeatureFlagDto(f.getFlagKey(), f.isEnabled()))
                .toList();
    }

    @Transactional
    public PlatformController.FeatureFlagDto upsertFeatureFlag(String flagKey, boolean enabled) {
        UUID tenantId = TenantContext.requireTenantId();
        FeatureFlag flag = featureFlagRepository.findByFlagKey(flagKey).orElseGet(() -> {
            FeatureFlag f = new FeatureFlag();
            f.setId(UUID.randomUUID());
            f.setTenantId(tenantId);
            f.setFlagKey(flagKey);
            return f;
        });
        flag.setEnabled(enabled);
        flag.setUpdatedAt(OffsetDateTime.now());
        featureFlagRepository.save(flag);

        tenantLookupService.recordAudit("FEATURE_FLAG_UPDATED", "feature_flag", flagKey, "{\"enabled\":" + enabled + "}");
        return new PlatformController.FeatureFlagDto(flagKey, enabled);
    }

    public List<PlatformController.AuditLogDto> listAuditLogs(int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        List<AuditLog> logs = auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, safeLimit));
        Map<UUID, String> emailByUserId = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, User::getEmail, (a, b) -> a));

        return logs.stream()
                .map(a -> new PlatformController.AuditLogDto(
                        a.getId(),
                        a.getActorUserId() != null ? emailByUserId.getOrDefault(a.getActorUserId(), "system") : "system",
                        a.getAction(),
                        a.getEntityType(),
                        a.getEntityId(),
                        a.getDetailsJson(),
                        a.getCreatedAt()
                ))
                .toList();
    }

    private static String formatRoleName(String code) {
        return switch (code) {
            case "SCHOOL_ADMIN" -> "School Admin";
            case "PRINCIPAL" -> "Principal";
            case "TEACHER" -> "Teacher";
            case "ACCOUNTANT" -> "Accountant";
            case "PARENT" -> "Parent";
            case "STUDENT" -> "Student";
            case "LIBRARIAN" -> "Librarian";
            default -> code;
        };
    }
}
