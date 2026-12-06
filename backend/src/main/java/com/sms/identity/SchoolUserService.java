package com.sms.identity;

import com.sms.audit.AuditService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SchoolUserService {

    private static final Logger log = LoggerFactory.getLogger(SchoolUserService.class);

    private static final Set<String> ALLOWED_SCHOOL_ROLES = Set.of(
            "SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACCOUNTANT", "LIBRARIAN", "PARENT", "STUDENT"
    );

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final CognitoDirectoryService cognitoDirectoryService;
    private final AuditService auditService;
    private final TransactionTemplate transactionTemplate;

    public SchoolUserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            CognitoDirectoryService cognitoDirectoryService,
            AuditService auditService,
            TransactionTemplate transactionTemplate) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.cognitoDirectoryService = cognitoDirectoryService;
        this.auditService = auditService;
        this.transactionTemplate = transactionTemplate;
    }

    public List<SchoolUserController.SchoolUserSummary> listUsers() {
        List<User> users = userRepository.findAllByOrderByFullNameAsc();
        if (users.isEmpty()) {
            return List.of();
        }
        Map<UUID, String> roleCodesById = roleRepository.findAll().stream()
                .collect(Collectors.toMap(Role::getId, Role::getCode));
        Map<UUID, List<String>> rolesByUser = userRoleAssignmentRepository
                .findByUserIdIn(users.stream().map(User::getId).toList()).stream()
                .collect(Collectors.groupingBy(
                        UserRoleAssignment::getUserId,
                        Collectors.mapping(a -> roleCodesById.getOrDefault(a.getRoleId(), ""), Collectors.toList())
                ));

        return users.stream()
                .map(u -> new SchoolUserController.SchoolUserSummary(
                        u.getId(),
                        u.getEmail(),
                        u.getFullName(),
                        u.getPhone(),
                        u.getStatus(),
                        rolesByUser.getOrDefault(u.getId(), List.of())
                ))
                .toList();
    }

    public SchoolUserController.SchoolUserSummary createUser(SchoolUserController.CreateSchoolUserRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String roleCode = req.roleCode().trim().toUpperCase();
        if (!ALLOWED_SCHOOL_ROLES.contains(roleCode)) {
            throw new IllegalArgumentException("Invalid school role: " + roleCode);
        }

        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new DomainConflictException("User already exists in this school: " + email);
        }

        String cognitoSub = cognitoDirectoryService.createUser(tenantId, email, req.password());
        try {
            return transactionTemplate.execute(status -> {
                Role role = roleRepository.findByCode(roleCode)
                        .orElseThrow(() -> new DomainNotFoundException("Role not found in school: " + roleCode));

                User user = new User();
                user.setId(UUID.randomUUID());
                user.setTenantId(tenantId);
                user.setCognitoSub(cognitoSub);
                user.setEmail(email);
                user.setFullName(req.fullName().trim());
                user.setPhone(req.phone() != null && !req.phone().isBlank() ? req.phone().trim() : null);
                user.setStatus("ACTIVE");
                userRepository.save(user);

                UserRoleAssignment assignment = new UserRoleAssignment();
                assignment.setId(UUID.randomUUID());
                assignment.setTenantId(tenantId);
                assignment.setUserId(user.getId());
                assignment.setRoleId(role.getId());
                userRoleAssignmentRepository.save(assignment);

                auditService.record("SCHOOL_USER_CREATED", "USER", user.getId().toString(),
                        "Created " + email + " (" + roleCode + ")");
                log.info("School Admin created user email={} role={} tenant={}", email, roleCode, tenantId);
                return new SchoolUserController.SchoolUserSummary(
                        user.getId(), user.getEmail(), user.getFullName(), user.getPhone(), user.getStatus(), List.of(roleCode)
                );
            });
        } catch (RuntimeException ex) {
            cognitoDirectoryService.deleteUserQuietly(email);
            throw ex;
        }
    }

    public SchoolUserController.SchoolUserSummary updateUser(UUID userId, SchoolUserController.UpdateSchoolUserRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String nextRoleCode = req.roleCode().trim().toUpperCase();
        if (!ALLOWED_SCHOOL_ROLES.contains(nextRoleCode)) {
            throw new IllegalArgumentException("Invalid school role: " + nextRoleCode);
        }

        return transactionTemplate.execute(status -> {
            User target = userRepository.findById(userId)
                    .orElseThrow(() -> new DomainNotFoundException("User not found in this school"));

            List<String> currentRoles = roleRepository.findRoleCodesByUserId(userId);
            if ("ACTIVE".equals(target.getStatus())
                    && currentRoles.contains("SCHOOL_ADMIN")
                    && !"SCHOOL_ADMIN".equals(nextRoleCode)) {
                ensureNotLastActiveSchoolAdmin(userId, "change the role of");
            }

            Role nextRole = roleRepository.findByCode(nextRoleCode)
                    .orElseThrow(() -> new DomainNotFoundException("Role not found in school: " + nextRoleCode));

            target.setFullName(req.fullName().trim());
            target.setPhone(req.phone() != null && !req.phone().isBlank() ? req.phone().trim() : null);
            userRepository.saveAndFlush(target);

            if (!currentRoles.equals(List.of(nextRoleCode))) {
                userRoleAssignmentRepository.deleteByUserId(userId);
                userRoleAssignmentRepository.flush();

                UserRoleAssignment assignment = new UserRoleAssignment();
                assignment.setId(UUID.randomUUID());
                assignment.setTenantId(tenantId);
                assignment.setUserId(userId);
                assignment.setRoleId(nextRole.getId());
                userRoleAssignmentRepository.saveAndFlush(assignment);
            }

            auditService.record("SCHOOL_USER_UPDATED", "USER", target.getId().toString(),
                    "Updated " + target.getEmail() + " (" + nextRoleCode + ")");
            log.info("School Admin updated user email={} role={} tenant={}", target.getEmail(), nextRoleCode, tenantId);
            return new SchoolUserController.SchoolUserSummary(
                    target.getId(), target.getEmail(), target.getFullName(), target.getPhone(), target.getStatus(), List.of(nextRoleCode)
            );
        });
    }

    public void resetPassword(UUID userId, String newPassword) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new DomainNotFoundException("User not found in this school"));
        cognitoDirectoryService.setPermanentPassword(target.getEmail(), newPassword);
        auditService.record("USER_PASSWORD_RESET", "USER", userId.toString(),
                "Reset temporary password for " + target.getEmail());
        log.info("School Admin reset temporary password for user email={} tenant={}",
                target.getEmail(), TenantContext.requireTenantId());
    }

    public SchoolUserController.SchoolUserSummary updateStatus(UUID userId, String rawStatus) {
        String nextStatus = CognitoDirectoryService.normalizeStatus(rawStatus);
        return transactionTemplate.execute(status -> {
            User target = userRepository.findById(userId)
                    .orElseThrow(() -> new DomainNotFoundException("User not found in this school"));

            if ("SUSPENDED".equals(nextStatus) && "ACTIVE".equals(target.getStatus())) {
                ensureNotLastActiveSchoolAdmin(userId, "suspend");
            }

            target.setStatus(nextStatus);
            userRepository.saveAndFlush(target);

            List<String> roles = roleRepository.findRoleCodesByUserId(userId);
            auditService.record("SUSPENDED".equals(nextStatus) ? "SCHOOL_USER_SUSPENDED" : "SCHOOL_USER_ACTIVATED",
                    "USER", target.getId().toString(), target.getEmail() + " -> " + nextStatus);
            log.info("Updated user email={} status={} in school={}",
                    target.getEmail(), nextStatus, TenantContext.requireTenantId());
            return new SchoolUserController.SchoolUserSummary(
                    target.getId(), target.getEmail(), target.getFullName(), target.getPhone(), target.getStatus(), roles
            );
        });
    }

    public void removeUser(UUID userId) {
        String emailToDelete = transactionTemplate.execute(status -> {
            User target = userRepository.findById(userId)
                    .orElseThrow(() -> new DomainNotFoundException("User not found in this school"));

            if ("ACTIVE".equals(target.getStatus())) {
                ensureNotLastActiveSchoolAdmin(userId, "remove");
            }

            userRepository.delete(target);
            userRepository.flush();
            auditService.record("SCHOOL_USER_REMOVED", "USER", userId.toString(),
                    "Removed " + target.getEmail());
            log.info("Removed user email={} from school={}", target.getEmail(), TenantContext.requireTenantId());
            return target.getEmail();
        });

        if (emailToDelete != null) {
            cognitoDirectoryService.deleteUserQuietly(emailToDelete);
        }
    }

    private void ensureNotLastActiveSchoolAdmin(UUID targetUserId, String actionVerb) {
        List<User> admins = userRoleAssignmentRepository.findUsersByRoleCode("SCHOOL_ADMIN");
        boolean targetIsAdmin = admins.stream().anyMatch(u -> u.getId().equals(targetUserId));
        if (!targetIsAdmin) {
            return;
        }
        long activeAdminCount = admins.stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .count();
        if (activeAdminCount <= 1) {
            throw new DomainConflictException(
                    "Cannot " + actionVerb + " the last active School Admin. Every school must have at least one active School Admin.");
        }
    }
}
