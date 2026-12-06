package com.sms.classes;

import com.sms.audit.AuditService;
import com.sms.identity.RoleRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SchoolClassService {

    private static final Logger log = LoggerFactory.getLogger(SchoolClassService.class);

    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final AuditService auditService;

    public SchoolClassService(
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            AuditService auditService) {
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.auditService = auditService;
    }

    public SchoolClassController.ClassesOverview listOverview() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        UUID currentUserId = actor != null ? actor.userId() : null;

        List<User> activeTeachers = userRoleAssignmentRepository.findUsersByRoleCode("TEACHER").stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .toList();
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<SchoolClassController.SchoolClassSummary> classes = classRepository
                .findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .map(c -> toSummary(c, usersById, currentUserId))
                .toList();

        List<SchoolClassController.TeacherOption> teacherOptions = activeTeachers.stream()
                .map(t -> new SchoolClassController.TeacherOption(t.getId(), t.getFullName(), t.getEmail()))
                .toList();

        return new SchoolClassController.ClassesOverview(classes, teacherOptions);
    }

    @Transactional
    public SchoolClassController.SchoolClassSummary createClass(SchoolClassController.SchoolClassRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String gradeName = req.gradeName().trim();
        String sectionName = req.sectionName().trim();
        String academicYear = req.academicYear().trim();

        if (classRepository.existsByAcademicYearAndGradeNameIgnoreCaseAndSectionNameIgnoreCase(
                academicYear, gradeName, sectionName)) {
            throw new DomainConflictException(
                    "Class " + gradeName + " - " + sectionName + " (" + academicYear + ") already exists");
        }

        User teacher = resolveTeacher(req.classTeacherId());

        SchoolClass sc = new SchoolClass();
        sc.setId(UUID.randomUUID());
        sc.setTenantId(tenantId);
        sc.setGradeName(gradeName);
        sc.setSectionName(sectionName);
        sc.setAcademicYear(academicYear);
        sc.setClassTeacherId(teacher != null ? teacher.getId() : null);
        sc.setCapacity(req.capacity());
        sc.setUpdatedAt(OffsetDateTime.now());
        SchoolClass saved = classRepository.saveAndFlush(sc);

        auditService.record("CLASS_CREATED", "CLASS", saved.getId().toString(),
                gradeName + " - " + sectionName + " (" + academicYear + ")");
        log.info("Created class {}-{} ({}) tenant={}", gradeName, sectionName, academicYear, tenantId);
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        return toSummary(saved, teacher != null ? Map.of(teacher.getId(), teacher) : Map.of(),
                actor != null ? actor.userId() : null);
    }

    @Transactional
    public SchoolClassController.SchoolClassSummary updateClass(UUID classId, SchoolClassController.SchoolClassRequest req) {
        SchoolClass sc = classRepository.findById(classId)
                .orElseThrow(() -> new DomainNotFoundException("Class not found: " + classId));

        String gradeName = req.gradeName().trim();
        String sectionName = req.sectionName().trim();
        String academicYear = req.academicYear().trim();

        boolean identityChanged = !sc.getGradeName().equalsIgnoreCase(gradeName)
                || !sc.getSectionName().equalsIgnoreCase(sectionName)
                || !sc.getAcademicYear().equals(academicYear);
        if (identityChanged && classRepository.existsByAcademicYearAndGradeNameIgnoreCaseAndSectionNameIgnoreCase(
                academicYear, gradeName, sectionName)) {
            throw new DomainConflictException(
                    "Class " + gradeName + " - " + sectionName + " (" + academicYear + ") already exists");
        }

        User teacher = resolveTeacher(req.classTeacherId());

        sc.setGradeName(gradeName);
        sc.setSectionName(sectionName);
        sc.setAcademicYear(academicYear);
        sc.setClassTeacherId(teacher != null ? teacher.getId() : null);
        sc.setCapacity(req.capacity());
        sc.setUpdatedAt(OffsetDateTime.now());
        SchoolClass saved = classRepository.saveAndFlush(sc);

        auditService.record("CLASS_UPDATED", "CLASS", saved.getId().toString(),
                gradeName + " - " + sectionName + " (" + academicYear + ")");
        log.info("Updated class id={} {}-{} tenant={}", classId, gradeName, sectionName, TenantContext.requireTenantId());
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        return toSummary(saved, teacher != null ? Map.of(teacher.getId(), teacher) : Map.of(),
                actor != null ? actor.userId() : null);
    }

    @Transactional
    public void deleteClass(UUID classId) {
        SchoolClass sc = classRepository.findById(classId)
                .orElseThrow(() -> new DomainNotFoundException("Class not found: " + classId));
        classRepository.delete(sc);
        auditService.record("CLASS_DELETED", "CLASS", classId.toString(),
                sc.getGradeName() + " - " + sc.getSectionName());
        log.info("Deleted class id={} tenant={}", classId, TenantContext.requireTenantId());
    }

    private User resolveTeacher(UUID teacherId) {
        if (teacherId == null) {
            return null;
        }
        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new DomainNotFoundException("Teacher not found in this school"));
        if (!"ACTIVE".equals(teacher.getStatus())) {
            throw new IllegalArgumentException("Selected teacher is suspended and cannot be assigned");
        }
        List<String> roles = roleRepository.findRoleCodesByUserId(teacherId);
        if (!roles.contains("TEACHER")) {
            throw new IllegalArgumentException("Selected user does not hold the TEACHER role");
        }
        return teacher;
    }

    private static SchoolClassController.SchoolClassSummary toSummary(
            SchoolClass sc, Map<UUID, User> usersById, UUID currentUserId) {
        User teacher = sc.getClassTeacherId() != null ? usersById.get(sc.getClassTeacherId()) : null;
        boolean isMyClass = currentUserId != null && currentUserId.equals(sc.getClassTeacherId());
        return new SchoolClassController.SchoolClassSummary(
                sc.getId(),
                sc.getGradeName(),
                sc.getSectionName(),
                sc.getAcademicYear(),
                sc.getCapacity(),
                sc.getClassTeacherId(),
                teacher != null ? teacher.getFullName() : null,
                teacher != null ? teacher.getEmail() : null,
                isMyClass
        );
    }
}
