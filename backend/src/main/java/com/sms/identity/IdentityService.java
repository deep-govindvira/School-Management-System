package com.sms.identity;

import com.sms.platform.TenantLookupService;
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
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InitiateAuthResponse;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class IdentityService {

    private static final Logger log = LoggerFactory.getLogger(IdentityService.class);

    public static final List<IdentityController.RoleSummary> ALL_SYSTEM_ROLES = List.of(
            new IdentityController.RoleSummary("SUPER_ADMIN", "Super Admin", "PLATFORM"),
            new IdentityController.RoleSummary("SCHOOL_ADMIN", "School Admin", "SCHOOL"),
            new IdentityController.RoleSummary("PRINCIPAL", "Principal", "SCHOOL"),
            new IdentityController.RoleSummary("TEACHER", "Teacher", "SCHOOL"),
            new IdentityController.RoleSummary("ACCOUNTANT", "Accountant", "SCHOOL"),
            new IdentityController.RoleSummary("PARENT", "Parent", "SCHOOL"),
            new IdentityController.RoleSummary("STUDENT", "Student", "SCHOOL"),
            new IdentityController.RoleSummary("LIBRARIAN", "Librarian", "SCHOOL")
    );

    private final CognitoIdentityProviderClient cognitoClient;
    private final CognitoDirectoryService cognitoDirectoryService;
    private final TenantLookupService tenantLookupService;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;

    @Value("${sms.aws.cognito.client-id}")
    private String clientId;

    public IdentityService(
            CognitoIdentityProviderClient cognitoClient,
            CognitoDirectoryService cognitoDirectoryService,
            TenantLookupService tenantLookupService,
            UserRepository userRepository,
            RoleRepository roleRepository) {
        this.cognitoClient = cognitoClient;
        this.cognitoDirectoryService = cognitoDirectoryService;
        this.tenantLookupService = tenantLookupService;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
    }

    public IdentityController.LoginResponse login(IdentityController.LoginRequest req) {
        TenantLookupService.TenantSummary tenant = tenantLookupService.getTenantBySlug(req.tenantSlug());
        if (!"ACTIVE".equals(tenant.status())) {
            throw new AccessDeniedException("School is not active");
        }

        Boolean existsInTenant;
        try {
            existsInTenant = ScopedValue.where(TenantContext.TENANT_ID, tenant.id())
                    .call(() -> userRepository.existsByEmailAndStatus(req.email(), "ACTIVE"));
        } catch (Throwable t) {
            throw new IllegalStateException("User verification failed", t);
        }
        if (!Boolean.TRUE.equals(existsInTenant)) {
            throw new AccessDeniedException("Invalid credentials for selected school");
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

    public IdentityController.LoginResponse refresh(IdentityController.RefreshRequest req) {
        TenantLookupService.TenantSummary tenant = tenantLookupService.getTenantBySlug(req.tenantSlug());
        if (!"ACTIVE".equals(tenant.status())) {
            throw new AccessDeniedException("School is not active");
        }
        try {
            InitiateAuthResponse auth = cognitoClient.initiateAuth(InitiateAuthRequest.builder()
                    .clientId(clientId)
                    .authFlow(AuthFlowType.REFRESH_TOKEN_AUTH)
                    .authParameters(Map.of("REFRESH_TOKEN", req.refreshToken()))
                    .build());
            var res = auth.authenticationResult();
            String nextRefresh = StringUtils.hasText(res.refreshToken()) ? res.refreshToken() : req.refreshToken();
            return new IdentityController.LoginResponse(
                    res.idToken(), res.accessToken(), nextRefresh, res.expiresIn(), tenant
            );
        } catch (CognitoIdentityProviderException e) {
            log.warn("Cognito token refresh rejected for tenant={}: {}", req.tenantSlug(), e.awsErrorDetails().errorMessage());
            throw new AccessDeniedException("Session expired. Please sign in again.");
        }
    }

    @Transactional
    public TenantContext.ActorPrincipal loadActorForJwt(UUID tenantId, Jwt jwt) {
        if (!tenantLookupService.isActiveTenant(tenantId)) {
            return null;
        }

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
        return new TenantContext.ActorPrincipal(
                user.getId(), tenantId, user.getEmail(), user.getFullName(), roles
        );
    }

    public IdentityController.MeResponse getMe() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        TenantLookupService.TenantSummary tenant = tenantLookupService.getCurrentTenant();
        return new IdentityController.MeResponse(
                actor.userId(), actor.email(), actor.fullName(), actor.roles(), tenant, ALL_SYSTEM_ROLES
        );
    }

    public List<IdentityController.RoleSummary> listSystemRoles() {
        return ALL_SYSTEM_ROLES;
    }

    public void changeOwnPassword(String currentPassword, String newPassword) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            throw new AccessDeniedException("Not authenticated");
        }
        cognitoDirectoryService.verifyPassword(actor.email(), currentPassword);
        cognitoDirectoryService.setPermanentPassword(actor.email(), newPassword);
        log.info("User changed own password email={} tenant={}", actor.email(), actor.tenantId());
    }
}
