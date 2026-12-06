package com.sms.platform;

import com.sms.audit.AuditService;
import com.sms.identity.CognitoDirectoryService;
import com.sms.identity.Role;
import com.sms.identity.RoleRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.identity.UserRoleAssignment;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PlatformService {

    private static final Logger log = LoggerFactory.getLogger(PlatformService.class);

    private static final List<String> SCHOOL_ROLE_CODES = List.of(
            "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "PARENT", "STUDENT", "LIBRARIAN"
    );

    private final TenantLookupService tenantLookupService;
    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final CognitoDirectoryService cognitoDirectoryService;
    private final AuditService auditService;
    private final TransactionTemplate transactionTemplate;

    public PlatformService(
            TenantLookupService tenantLookupService,
            TenantRepository tenantRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            CognitoDirectoryService cognitoDirectoryService,
            AuditService auditService,
            TransactionTemplate transactionTemplate) {
        this.tenantLookupService = tenantLookupService;
        this.tenantRepository = tenantRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.cognitoDirectoryService = cognitoDirectoryService;
        this.auditService = auditService;
        this.transactionTemplate = transactionTemplate;
    }

    public TenantLookupService.TenantSummary resolveTenant(String slug) {
        return tenantLookupService.getTenantBySlug(slug);
    }

    public List<TenantLookupService.TenantSummary> listPublicTenants() {
        return tenantRepository.findByStatusOrderByNameAsc("ACTIVE").stream()
                .map(TenantLookupService::toSummary)
                .toList();
    }

    public List<PlatformController.SchoolSummary> listSchools() {
        return tenantRepository.findBySlugNotOrderByCreatedAtDesc("platform").stream()
                .map(this::toSchoolSummary)
                .toList();
    }

    public PlatformController.SchoolSummary registerSchool(PlatformController.RegisterSchoolRequest req) {
        String slug = req.slug().trim().toLowerCase();
        if ("platform".equals(slug)) {
            throw new IllegalArgumentException("Short code 'platform' is reserved");
        }
        if (tenantRepository.existsBySlug(slug)) {
            throw new DomainConflictException("A school with short code '" + slug + "' already exists");
        }

        UUID tenantId = UUID.randomUUID();
        String adminEmail = req.adminEmail().trim().toLowerCase();
        String cognitoSub = cognitoDirectoryService.createUser(tenantId, adminEmail, req.adminPassword());

        try {
            PlatformController.SchoolSummary summary = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    transactionTemplate.execute(status -> {
                        Tenant tenant = new Tenant();
                        tenant.setId(tenantId);
                        tenant.setSlug(slug);
                        tenant.setName(req.name().trim());
                        tenant.setStatus("ACTIVE");
                        tenantRepository.save(tenant);

                        Role schoolAdminRole = null;
                        for (String code : SCHOOL_ROLE_CODES) {
                            Role role = new Role();
                            role.setId(UUID.randomUUID());
                            role.setTenantId(tenantId);
                            role.setCode(code);
                            role.setName(formatRoleName(code));
                            roleRepository.save(role);
                            if ("SCHOOL_ADMIN".equals(code)) {
                                schoolAdminRole = role;
                            }
                        }

                        User adminUser = new User();
                        adminUser.setId(UUID.randomUUID());
                        adminUser.setTenantId(tenantId);
                        adminUser.setCognitoSub(cognitoSub);
                        adminUser.setEmail(adminEmail);
                        adminUser.setFullName(req.adminFullName().trim());
                        adminUser.setStatus("ACTIVE");
                        userRepository.save(adminUser);

                        UserRoleAssignment assignment = new UserRoleAssignment();
                        assignment.setId(UUID.randomUUID());
                        assignment.setTenantId(tenantId);
                        assignment.setUserId(adminUser.getId());
                        assignment.setRoleId(schoolAdminRole.getId());
                        userRoleAssignmentRepository.save(assignment);

                        log.info("Registered school slug={} id={} with initial SCHOOL_ADMIN email={}",
                                slug, tenantId, adminEmail);
                        return new PlatformController.SchoolSummary(
                                tenant.getId(),
                                tenant.getSlug(),
                                tenant.getName(),
                                tenant.getStatus(),
                                List.of(new PlatformController.SchoolAdminSummary(
                                        adminUser.getId(), adminUser.getEmail(), adminUser.getFullName(), adminUser.getStatus()
                                ))
                        );
                    })
            );
            auditService.record("SCHOOL_REGISTERED", "SCHOOL", tenantId.toString(),
                    "Registered " + req.name().trim() + " (" + slug + ") with admin " + adminEmail);
            return summary;
        } catch (RuntimeException ex) {
            cognitoDirectoryService.deleteUserQuietly(adminEmail);
            throw ex;
        } catch (Throwable t) {
            cognitoDirectoryService.deleteUserQuietly(adminEmail);
            throw new IllegalStateException("Failed to register school with initial admin", t);
        }
    }

    public void deleteSchool(UUID tenantId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot delete platform control plane");
        }

        List<String> emailsToDelete;
        try {
            emailsToDelete = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    transactionTemplate.execute(status -> {
                        List<String> emails = userRepository.findAllByOrderByFullNameAsc().stream()
                                .map(User::getEmail)
                                .toList();
                        tenantRepository.delete(tenant);
                        tenantRepository.flush();
                        log.info("Deleted school slug={} id={} ({} users removed)",
                                tenant.getSlug(), tenantId, emails.size());
                        return emails;
                    })
            );
        } catch (RuntimeException ex) {
            throw ex;
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to delete school", t);
        }

        tenantLookupService.evictTenantSlugCache(tenant.getSlug());
        if (emailsToDelete != null) {
            emailsToDelete.forEach(cognitoDirectoryService::deleteUserQuietly);
        }
        auditService.record("SCHOOL_DELETED", "SCHOOL", tenantId.toString(),
                "Deleted " + tenant.getName() + " (" + tenant.getSlug() + ")");
    }

    public PlatformController.SchoolSummary updateSchoolStatus(UUID tenantId, String rawStatus) {
        String nextStatus = CognitoDirectoryService.normalizeStatus(rawStatus);
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot suspend platform control plane");
        }

        tenant.setStatus(nextStatus);
        tenant.setUpdatedAt(OffsetDateTime.now());
        tenantRepository.saveAndFlush(tenant);
        tenantLookupService.evictTenantSlugCache(tenant.getSlug());
        auditService.record("SUSPENDED".equals(nextStatus) ? "SCHOOL_SUSPENDED" : "SCHOOL_ACTIVATED",
                "SCHOOL", tenantId.toString(), tenant.getName() + " -> " + nextStatus);
        log.info("Updated school slug={} status={}", tenant.getSlug(), nextStatus);
        return toSchoolSummary(tenant);
    }

    public PlatformController.SchoolSummary renameSchool(UUID tenantId, String rawName) {
        String trimmedName = rawName.trim();
        if (trimmedName.isEmpty()) {
            throw new IllegalArgumentException("School name cannot be blank");
        }
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot rename platform control plane");
        }

        tenant.setName(trimmedName);
        tenant.setUpdatedAt(OffsetDateTime.now());
        tenantRepository.saveAndFlush(tenant);
        auditService.record("SCHOOL_RENAMED", "SCHOOL", tenantId.toString(),
                "Renamed " + tenant.getSlug() + " to " + trimmedName);
        log.info("Renamed school slug={} name={}", tenant.getSlug(), trimmedName);
        return toSchoolSummary(tenant);
    }

    public PlatformController.SchoolAdminSummary addSchoolAdmin(UUID tenantId, PlatformController.AddSchoolAdminRequest req) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot add school admin to platform control plane");
        }

        String email = req.email().trim().toLowerCase();
        Boolean alreadyExists;
        try {
            alreadyExists = ScopedValue.where(TenantContext.TENANT_ID, tenantId)
                    .call(() -> userRepository.existsByEmail(email));
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to verify existing user", t);
        }
        if (Boolean.TRUE.equals(alreadyExists)) {
            throw new DomainConflictException("User already exists in this school: " + email);
        }

        String cognitoSub = cognitoDirectoryService.createUser(tenantId, email, req.password());

        try {
            PlatformController.SchoolAdminSummary created = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    transactionTemplate.execute(status -> {
                        Role role = roleRepository.findByCode("SCHOOL_ADMIN")
                                .orElseThrow(() -> new DomainNotFoundException("SCHOOL_ADMIN role not found"));

                        User user = new User();
                        user.setId(UUID.randomUUID());
                        user.setTenantId(tenantId);
                        user.setCognitoSub(cognitoSub);
                        user.setEmail(email);
                        user.setFullName(req.fullName().trim());
                        user.setStatus("ACTIVE");
                        userRepository.save(user);

                        UserRoleAssignment assignment = new UserRoleAssignment();
                        assignment.setId(UUID.randomUUID());
                        assignment.setTenantId(tenantId);
                        assignment.setUserId(user.getId());
                        assignment.setRoleId(role.getId());
                        userRoleAssignmentRepository.save(assignment);

                        log.info("Added SCHOOL_ADMIN email={} to school={}", email, tenant.getSlug());
                        return new PlatformController.SchoolAdminSummary(
                                user.getId(), user.getEmail(), user.getFullName(), user.getStatus()
                        );
                    })
            );
            auditService.record("SCHOOL_ADMIN_ADDED", "USER", created.userId().toString(),
                    "Added " + email + " to " + tenant.getSlug());
            return created;
        } catch (RuntimeException ex) {
            cognitoDirectoryService.deleteUserQuietly(email);
            throw ex;
        } catch (Throwable t) {
            cognitoDirectoryService.deleteUserQuietly(email);
            throw new IllegalStateException("Failed to add school admin", t);
        }
    }

    public void removeSchoolAdmin(UUID tenantId, UUID userId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot remove users from platform control plane");
        }

        String cognitoEmailToDelete;
        try {
            cognitoEmailToDelete = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    transactionTemplate.execute(status -> {
                        List<User> admins = userRoleAssignmentRepository.findUsersByRoleCode("SCHOOL_ADMIN");
                        User target = admins.stream()
                                .filter(u -> u.getId().equals(userId))
                                .findFirst()
                                .orElseThrow(() -> new DomainNotFoundException("School Admin not found in this school"));

                        long activeCount = admins.stream()
                                .filter(u -> "ACTIVE".equals(u.getStatus()))
                                .count();
                        if ("ACTIVE".equals(target.getStatus()) && activeCount <= 1) {
                            throw new DomainConflictException(
                                    "Cannot remove the last School Admin. Every school must have at least one active School Admin.");
                        }

                        Role schoolAdminRole = roleRepository.findByCode("SCHOOL_ADMIN")
                                .orElseThrow(() -> new DomainNotFoundException("SCHOOL_ADMIN role not found"));
                        List<UserRoleAssignment> userAssignments = userRoleAssignmentRepository.findByUserId(userId);
                        boolean hasOtherRoles = userAssignments.stream()
                                .anyMatch(a -> !a.getRoleId().equals(schoolAdminRole.getId()));

                        if (hasOtherRoles) {
                            userAssignments.stream()
                                    .filter(a -> a.getRoleId().equals(schoolAdminRole.getId()))
                                    .forEach(userRoleAssignmentRepository::delete);
                            userRoleAssignmentRepository.flush();
                            log.info("Removed SCHOOL_ADMIN role from user={} in school={}", target.getEmail(), tenant.getSlug());
                            return null;
                        }

                        userRepository.delete(target);
                        userRepository.flush();
                        log.info("Removed SCHOOL_ADMIN user={} from school={}", target.getEmail(), tenant.getSlug());
                        return target.getEmail();
                    })
            );
        } catch (RuntimeException ex) {
            throw ex;
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to remove school admin", t);
        }

        if (cognitoEmailToDelete != null) {
            cognitoDirectoryService.deleteUserQuietly(cognitoEmailToDelete);
        }
        auditService.record("SCHOOL_ADMIN_REMOVED", "USER", userId.toString(),
                "Removed School Admin from " + tenant.getSlug());
    }

    public PlatformController.SchoolAdminSummary updateSchoolAdminStatus(UUID tenantId, UUID userId, String rawStatus) {
        String nextStatus = CognitoDirectoryService.normalizeStatus(rawStatus);

        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot update users in platform control plane");
        }

        try {
            PlatformController.SchoolAdminSummary updated = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    transactionTemplate.execute(status -> {
                        List<User> admins = userRoleAssignmentRepository.findUsersByRoleCode("SCHOOL_ADMIN");
                        User target = admins.stream()
                                .filter(u -> u.getId().equals(userId))
                                .findFirst()
                                .orElseThrow(() -> new DomainNotFoundException("School Admin not found in this school"));

                        if ("SUSPENDED".equals(nextStatus) && "ACTIVE".equals(target.getStatus())) {
                            long activeCount = admins.stream()
                                    .filter(u -> "ACTIVE".equals(u.getStatus()))
                                    .count();
                            if (activeCount <= 1) {
                                throw new DomainConflictException(
                                        "Cannot suspend the last active School Admin. Every school must have at least one active School Admin.");
                            }
                        }

                        target.setStatus(nextStatus);
                        userRepository.saveAndFlush(target);
                        log.info("Updated SCHOOL_ADMIN status={} for user={} in school={}",
                                nextStatus, target.getEmail(), tenant.getSlug());
                        return new PlatformController.SchoolAdminSummary(
                                target.getId(), target.getEmail(), target.getFullName(), target.getStatus()
                        );
                    })
            );
            auditService.record("SUSPENDED".equals(nextStatus) ? "SCHOOL_ADMIN_SUSPENDED" : "SCHOOL_ADMIN_ACTIVATED",
                    "USER", userId.toString(), updated.email() + " -> " + nextStatus);
            return updated;
        } catch (RuntimeException ex) {
            throw ex;
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to update school admin status", t);
        }
    }

    public void resetSchoolAdminPassword(UUID tenantId, UUID userId, String newPassword) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new DomainNotFoundException("School not found: " + tenantId));
        if ("platform".equals(tenant.getSlug())) {
            throw new IllegalArgumentException("Cannot reset users in platform control plane");
        }

        String targetEmail;
        try {
            targetEmail = ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() ->
                    userRoleAssignmentRepository.findUsersByRoleCode("SCHOOL_ADMIN").stream()
                            .filter(u -> u.getId().equals(userId))
                            .map(User::getEmail)
                            .findFirst()
                            .orElseThrow(() -> new DomainNotFoundException("School Admin not found in this school"))
            );
        } catch (RuntimeException ex) {
            throw ex;
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to look up school admin", t);
        }

        cognitoDirectoryService.setPermanentPassword(targetEmail, newPassword);
        auditService.record("SCHOOL_ADMIN_PASSWORD_RESET", "USER", userId.toString(),
                "Reset temporary password for " + targetEmail + " in " + tenant.getSlug());
        log.info("Reset temporary password for SCHOOL_ADMIN email={} in school={}", targetEmail, tenant.getSlug());
    }

    private PlatformController.SchoolSummary toSchoolSummary(Tenant tenant) {
        try {
            List<PlatformController.SchoolAdminSummary> admins = ScopedValue.where(TenantContext.TENANT_ID, tenant.getId())
                    .call(() -> userRoleAssignmentRepository.findUsersByRoleCode("SCHOOL_ADMIN").stream()
                            .map(u -> new PlatformController.SchoolAdminSummary(
                                    u.getId(), u.getEmail(), u.getFullName(), u.getStatus()))
                            .toList());
            return new PlatformController.SchoolSummary(
                    tenant.getId(), tenant.getSlug(), tenant.getName(), tenant.getStatus(), admins
            );
        } catch (Throwable t) {
            throw new IllegalStateException("Failed to load school admins for " + tenant.getSlug(), t);
        }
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
