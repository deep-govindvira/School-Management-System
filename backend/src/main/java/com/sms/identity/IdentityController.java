package com.sms.identity;

import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class IdentityController {

    private final CognitoIdentityProviderClient cognitoClient;
    private final TenantLookupService tenantLookupService;
    private final JdbcTemplate jdbcTemplate;

    @Value("${sms.aws.cognito.user-pool-id}")
    private String userPoolId;

    @Value("${sms.aws.cognito.client-id}")
    private String clientId;

    public IdentityController(
            CognitoIdentityProviderClient cognitoClient,
            TenantLookupService tenantLookupService,
            JdbcTemplate jdbcTemplate) {
        this.cognitoClient = cognitoClient;
        this.tenantLookupService = tenantLookupService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostMapping("/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        TenantLookupService.TenantSummary tenant = tenantLookupService.getTenantBySlug(req.tenantSlug());
        if (!"ACTIVE".equals(tenant.status())) {
            throw new AccessDeniedException("Tenant is not active");
        }

        // Verify user belongs to the requested tenant under PostgreSQL RLS
        Boolean existsInTenant = ScopedValue.where(TenantContext.TENANT_ID, tenant.id()).call(() -> {
            Integer cnt = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM users WHERE email = ? AND status = 'ACTIVE'",
                    Integer.class, req.email()
            );
            return cnt != null && cnt > 0;
        });
        if (!Boolean.TRUE.equals(existsInTenant)) {
            throw new AccessDeniedException("Invalid credentials for school tenant");
        }

        try {
            InitiateAuthResponse auth = cognitoClient.initiateAuth(InitiateAuthRequest.builder()
                    .clientId(clientId)
                    .authFlow(AuthFlowType.USER_PASSWORD_AUTH)
                    .authParameters(Map.of(
                            "USERNAME", req.email(),
                            "PASSWORD", req.password()
                    ))
                    .build());

            AuthenticationResultType res = auth.authenticationResult();
            return new LoginResponse(
                    res.idToken(),
                    res.accessToken(),
                    res.refreshToken(),
                    res.expiresIn(),
                    tenant
            );
        } catch (CognitoIdentityProviderException e) {
            throw new AccessDeniedException("Authentication failed: " + e.awsErrorDetails().errorMessage());
        }
    }

    @GetMapping("/me")
    public MeResponse me() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        TenantLookupService.TenantSummary tenant = tenantLookupService.getCurrentTenant();

        List<String> flags = jdbcTemplate.queryForList(
                "SELECT flag_key FROM feature_flags WHERE enabled = TRUE",
                String.class
        );

        List<UUID> assignedSectionIds = jdbcTemplate.queryForList(
                """
                SELECT DISTINCT section_id FROM section_subject_allocations WHERE teacher_id = ?
                UNION
                SELECT DISTINCT id FROM sections WHERE homeroom_teacher_id = ?
                """,
                UUID.class, actor.userId(), actor.userId()
        );

        List<UUID> linkedStudentIds = jdbcTemplate.queryForList(
                """
                SELECT DISTINCT sgl.student_id
                FROM student_guardian_links sgl
                JOIN guardians g ON g.id = sgl.guardian_id
                WHERE g.user_id = ?
                """,
                UUID.class, actor.userId()
        );

        DashboardStats stats = computeStats(actor, linkedStudentIds);

        return new MeResponse(
                actor.userId(),
                actor.email(),
                actor.fullName(),
                actor.roles(),
                actor.permissions(),
                tenant,
                flags,
                assignedSectionIds,
                linkedStudentIds,
                stats
        );
    }

    private DashboardStats computeStats(TenantContext.ActorPrincipal actor, List<UUID> linkedStudentIds) {
        if (actor.hasRole("SUPER_ADMIN")) {
            Integer tenantCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM tenants WHERE slug <> 'platform'", Integer.class);
            return new DashboardStats(tenantCount != null ? tenantCount : 0, 0, 0L, 0);
        }

        if (actor.hasRole("STUDENT") && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("TEACHER")) {
            Long unpaidMinor = jdbcTemplate.queryForObject(
                    """
                    SELECT COALESCE(SUM(i.balance_minor), 0)
                    FROM invoices i
                    JOIN enrollments e ON e.id = i.enrollment_id
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ? AND i.balance_minor > 0
                    """,
                    Long.class, actor.userId()
            );
            return new DashboardStats(1, 0, unpaidMinor != null ? unpaidMinor : 0L, 0);
        }

        if (actor.hasRole("PARENT") && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("TEACHER")) {
            int childCount = linkedStudentIds.size();
            long unpaidMinor = jdbcTemplate.queryForObject(
                    """
                    SELECT COALESCE(SUM(i.balance_minor), 0)
                    FROM invoices i
                    JOIN enrollments e ON e.id = i.enrollment_id
                    JOIN student_guardian_links sgl ON sgl.student_id = e.student_id
                    JOIN guardians g ON g.id = sgl.guardian_id
                    WHERE g.user_id = ? AND i.balance_minor > 0
                    """,
                    Long.class, actor.userId()
            );
            return new DashboardStats(childCount, 0, unpaidMinor, 0);
        }

        int studentCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM students WHERE status = 'ACTIVE'", Integer.class);
        int sectionCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM sections", Integer.class);
        long pendingFeesMinor = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(balance_minor), 0) FROM invoices WHERE balance_minor > 0", Long.class);
        int todaySessions = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM attendance_sessions WHERE session_date = CURRENT_DATE", Integer.class);
        return new DashboardStats(studentCount, sectionCount, pendingFeesMinor, todaySessions);
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    public List<UserSummary> listUsers() {
        return jdbcTemplate.query(
                """
                SELECT u.id, u.email, u.full_name, u.phone, u.status,
                       COALESCE(string_agg(DISTINCT r.code, ','), '') AS roles
                FROM users u
                LEFT JOIN user_role_assignments ura ON ura.user_id = u.id
                LEFT JOIN roles r ON r.id = ura.role_id
                GROUP BY u.id, u.email, u.full_name, u.phone, u.status
                ORDER BY u.full_name
                """,
                (rs, rowNum) -> new UserSummary(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("email"),
                        rs.getString("full_name"),
                        rs.getString("phone"),
                        rs.getString("status"),
                        rs.getString("roles")
                )
        );
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Transactional
    public UserSummary createUser(@Valid @RequestBody CreateUserRequest req) {
        UUID tenantId = TenantContext.requireTenantId();

        Integer existing = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, req.email());
        if (existing != null && existing > 0) {
            throw new DomainConflictException("User already exists in this tenant: " + req.email());
        }

        List<UUID> roleIds = jdbcTemplate.query(
                "SELECT id FROM roles WHERE code = ?",
                (rs, rowNum) -> UUID.fromString(rs.getString("id")),
                req.roleCode()
        );
        if (roleIds.isEmpty()) {
            throw new DomainNotFoundException("Role not found: " + req.roleCode());
        }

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
                    .password(req.temporaryPassword())
                    .permanent(true)
                    .build());
            if (created.user() != null) {
                cognitoSub = created.user().attributes().stream()
                        .filter(a -> "sub".equals(a.name()))
                        .map(AttributeType::value)
                        .findFirst()
                        .orElse(req.email());
            }
        } catch (UsernameExistsException ignored) {
            // User may already exist in shared pool
        }

        UUID userId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone, status)
                VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')
                """,
                userId, tenantId, cognitoSub, req.email(), req.fullName(), req.phone()
        );

        jdbcTemplate.update(
                """
                INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id, campus_id)
                VALUES (?, ?, ?, ?, ?)
                """,
                UUID.randomUUID(), tenantId, userId, roleIds.getFirst(), req.campusId()
        );

        tenantLookupService.recordAudit("USER_CREATED", "user", userId.toString(),
                "{\"email\":\"" + req.email() + "\",\"role\":\"" + req.roleCode() + "\"}");

        return new UserSummary(userId, req.email(), req.fullName(), req.phone(), "ACTIVE", req.roleCode());
    }

    public record LoginRequest(@NotBlank String tenantSlug, @NotBlank @Email String email, @NotBlank String password) {}
    public record LoginResponse(String idToken, String accessToken, String refreshToken, Integer expiresIn,
                                TenantLookupService.TenantSummary tenant) {}
    public record DashboardStats(int activeStudents, int sections, long pendingFeesMinor, int todayAttendanceSessions) {}
    public record MeResponse(UUID userId, String email, String fullName, java.util.Set<String> roles,
                             java.util.Set<String> permissions, TenantLookupService.TenantSummary tenant,
                             List<String> enabledFeatures, List<UUID> assignedSectionIds,
                             List<UUID> linkedStudentIds, DashboardStats stats) {}
    public record UserSummary(UUID id, String email, String fullName, String phone, String status, String roles) {}
    public record CreateUserRequest(@NotBlank @Email String email, @NotBlank String fullName,
                                    String phone, @NotBlank String roleCode,
                                    @NotNull UUID campusId, @NotBlank String temporaryPassword) {}
}
