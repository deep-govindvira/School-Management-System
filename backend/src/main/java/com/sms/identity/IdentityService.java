package com.sms.identity;

import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.academic.SectionSubjectAllocation;
import com.sms.academic.SectionSubjectAllocationRepository;
import com.sms.attendance.AttendanceSessionRepository;
import com.sms.billing.InvoiceRepository;
import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentGuardianLinkRepository;
import com.sms.directory.StudentRepository;
import com.sms.platform.FeatureFlag;
import com.sms.platform.FeatureFlagRepository;
import com.sms.platform.TenantLookupService;
import com.sms.platform.TenantRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InitiateAuthResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class IdentityService {

    private static final Logger log = LoggerFactory.getLogger(IdentityService.class);

    private final CognitoIdentityProviderClient cognitoClient;
    private final TenantLookupService tenantLookupService;
    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final FeatureFlagRepository featureFlagRepository;
    private final SectionSubjectAllocationRepository allocationRepository;
    private final SectionRepository sectionRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final StudentRepository studentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final InvoiceRepository invoiceRepository;
    private final AttendanceSessionRepository attendanceSessionRepository;

    @Value("${sms.aws.cognito.user-pool-id}")
    private String userPoolId;

    @Value("${sms.aws.cognito.client-id}")
    private String clientId;

    public IdentityService(
            CognitoIdentityProviderClient cognitoClient,
            TenantLookupService tenantLookupService,
            TenantRepository tenantRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            RolePermissionRepository rolePermissionRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            FeatureFlagRepository featureFlagRepository,
            SectionSubjectAllocationRepository allocationRepository,
            SectionRepository sectionRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            StudentRepository studentRepository,
            EnrollmentRepository enrollmentRepository,
            InvoiceRepository invoiceRepository,
            AttendanceSessionRepository attendanceSessionRepository) {
        this.cognitoClient = cognitoClient;
        this.tenantLookupService = tenantLookupService;
        this.tenantRepository = tenantRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.rolePermissionRepository = rolePermissionRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.featureFlagRepository = featureFlagRepository;
        this.allocationRepository = allocationRepository;
        this.sectionRepository = sectionRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.invoiceRepository = invoiceRepository;
        this.attendanceSessionRepository = attendanceSessionRepository;
    }

    public IdentityController.LoginResponse login(IdentityController.LoginRequest req) {
        TenantLookupService.TenantSummary tenant = tenantLookupService.getTenantBySlug(req.tenantSlug());
        if (!"ACTIVE".equals(tenant.status())) {
            throw new AccessDeniedException("Tenant is not active");
        }

        Boolean existsInTenant;
        try {
            existsInTenant = ScopedValue.where(TenantContext.TENANT_ID, tenant.id())
                    .call(() -> userRepository.existsByEmailAndStatus(req.email(), "ACTIVE"));
        } catch (Throwable t) {
            throw new IllegalStateException("Tenant user verification failed", t);
        }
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

            var res = auth.authenticationResult();
            log.info("Authenticated user email={} tenant={}", req.email(), req.tenantSlug());
            return new IdentityController.LoginResponse(
                    res.idToken(), res.accessToken(), res.refreshToken(), res.expiresIn(), tenant
            );
        } catch (CognitoIdentityProviderException e) {
            log.warn("Cognito auth rejected for email={}: {}", req.email(), e.awsErrorDetails().errorMessage());
            throw new AccessDeniedException("Authentication failed: " + e.awsErrorDetails().errorMessage());
        }
    }

    @Transactional
    public TenantContext.ActorPrincipal loadActorForJwt(UUID tenantId, Jwt jwt) {
        String sub = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        if (!StringUtils.hasText(email)) {
            email = jwt.getClaimAsString("cognito:username");
        }

        User user = userRepository.findFirstByCognitoSubOrEmail(sub, email).orElse(null);
        if (user == null || !"ACTIVE".equals(user.getStatus())) {
            return null;
        }

        if (StringUtils.hasText(sub) && !sub.equals(user.getCognitoSub())) {
            user.setCognitoSub(sub);
            userRepository.save(user);
        }

        Set<String> roles = Set.copyOf(roleRepository.findRoleCodesByUserId(user.getId()));
        Set<String> perms = Set.copyOf(rolePermissionRepository.findPermissionCodesByUserId(user.getId()));

        return new TenantContext.ActorPrincipal(
                user.getId(), tenantId, user.getEmail(), user.getFullName(), roles, perms
        );
    }

    public IdentityController.MeResponse getMe() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        TenantLookupService.TenantSummary tenant = tenantLookupService.getCurrentTenant();

        List<String> flags = featureFlagRepository.findByEnabledTrue().stream()
                .map(FeatureFlag::getFlagKey)
                .toList();

        Set<UUID> sectionIds = new HashSet<>();
        allocationRepository.findByTeacherId(actor.userId()).stream()
                .map(SectionSubjectAllocation::getSectionId)
                .forEach(sectionIds::add);
        sectionRepository.findByHomeroomTeacherId(actor.userId()).stream()
                .map(Section::getId)
                .forEach(sectionIds::add);

        List<UUID> linkedStudentIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
        IdentityController.DashboardStats stats = computeStats(actor, linkedStudentIds);

        return new IdentityController.MeResponse(
                actor.userId(), actor.email(), actor.fullName(), actor.roles(), actor.permissions(),
                tenant, flags, List.copyOf(sectionIds), linkedStudentIds, stats
        );
    }

    private IdentityController.DashboardStats computeStats(TenantContext.ActorPrincipal actor, List<UUID> linkedStudentIds) {
        if (actor.hasRole("SUPER_ADMIN")) {
            int tenantCount = (int) tenantRepository.countBySlugNot("platform");
            return new IdentityController.DashboardStats(tenantCount, 0, 0L, 0);
        }

        if (actor.hasRole("STUDENT") && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("TEACHER")) {
            long unpaid = studentRepository.findByUserId(actor.userId())
                    .map(s -> enrollmentRepository.findByStudentIdAndStatus(s.getId(), "ENROLLED").stream().map(Enrollment::getId).toList())
                    .filter(ids -> !ids.isEmpty())
                    .map(invoiceRepository::sumPendingBalanceMinorByEnrollmentIds)
                    .orElse(0L);
            return new IdentityController.DashboardStats(1, 0, unpaid, 0);
        }

        if (actor.hasRole("PARENT") && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN") && !actor.hasRole("TEACHER")) {
            long unpaid = linkedStudentIds.isEmpty() ? 0L :
                    enrollmentRepository.findByStudentIdInAndStatus(linkedStudentIds, "ENROLLED").stream()
                            .map(Enrollment::getId)
                            .toList()
                            .stream()
                            .findAny()
                            .map(ignored -> invoiceRepository.sumPendingBalanceMinorByEnrollmentIds(
                                    enrollmentRepository.findByStudentIdInAndStatus(linkedStudentIds, "ENROLLED")
                                            .stream().map(Enrollment::getId).toList()))
                            .orElse(0L);
            return new IdentityController.DashboardStats(linkedStudentIds.size(), 0, unpaid, 0);
        }

        int studentCount = (int) studentRepository.countByStatus("ACTIVE");
        int sectionCount = (int) sectionRepository.count();
        long pendingFeesMinor = invoiceRepository.sumPendingBalanceMinor();
        int todaySessions = (int) attendanceSessionRepository.countBySessionDate(LocalDate.now());
        return new IdentityController.DashboardStats(studentCount, sectionCount, pendingFeesMinor, todaySessions);
    }

    public List<IdentityController.UserSummary> listUsers() {
        List<User> users = userRepository.findAllByOrderByFullNameAsc();
        Map<UUID, String> roleNamesById = roleRepository.findAll().stream()
                .collect(Collectors.toMap(Role::getId, Role::getCode));
        Map<UUID, String> rolesByUser = users.isEmpty() ? Map.of() :
                userRoleAssignmentRepository.findByUserIdIn(users.stream().map(User::getId).toList()).stream()
                        .collect(Collectors.groupingBy(
                                UserRoleAssignment::getUserId,
                                Collectors.mapping(a -> roleNamesById.getOrDefault(a.getRoleId(), ""), Collectors.joining(","))
                        ));

        return users.stream()
                .map(u -> new IdentityController.UserSummary(
                        u.getId(), u.getEmail(), u.getFullName(), u.getPhone(), u.getStatus(),
                        rolesByUser.getOrDefault(u.getId(), "")
                ))
                .toList();
    }

    @Transactional
    public IdentityController.UserSummary createUser(IdentityController.CreateUserRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        if (userRepository.existsByEmail(req.email())) {
            throw new DomainConflictException("User already exists in this tenant: " + req.email());
        }
        Role role = roleRepository.findByCode(req.roleCode())
                .orElseThrow(() -> new DomainNotFoundException("Role not found: " + req.roleCode()));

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
            log.debug("Cognito user already exists for {}", req.email());
        }

        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setTenantId(tenantId);
        user.setCognitoSub(cognitoSub);
        user.setEmail(req.email());
        user.setFullName(req.fullName());
        user.setPhone(req.phone());
        user.setStatus("ACTIVE");
        userRepository.save(user);

        UserRoleAssignment ura = new UserRoleAssignment();
        ura.setId(UUID.randomUUID());
        ura.setTenantId(tenantId);
        ura.setUserId(userId);
        ura.setRoleId(role.getId());
        ura.setCampusId(req.campusId());
        userRoleAssignmentRepository.save(ura);

        tenantLookupService.recordAudit("USER_CREATED", "user", userId.toString(),
                "{\"email\":\"" + req.email() + "\",\"role\":\"" + req.roleCode() + "\"}");
        log.info("Created user email={} role={} tenant={}", req.email(), req.roleCode(), tenantId);
        return new IdentityController.UserSummary(userId, req.email(), req.fullName(), req.phone(), "ACTIVE", req.roleCode());
    }
}
