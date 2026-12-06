package com.sms.enrollments;

import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.identity.RoleRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class EnrollmentService {

    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final AuditService auditService;

    public EnrollmentService(
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            AuditService auditService) {
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.auditService = auditService;
    }

    public EnrollmentController.EnrollmentsOverview listOverview() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isManager = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL"));
        boolean isTeacher = actor != null && actor.hasRole("TEACHER");
        boolean isParent = actor != null && actor.hasRole("PARENT");

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        Map<UUID, SchoolClass> classesById = allClasses.stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));

        List<StudentEnrollment> raw;
        if (isManager) {
            raw = enrollmentRepository.findAllByOrderByRollNumberAsc();
        } else if (isTeacher) {
            List<UUID> myClassIds = allClasses.stream()
                    .filter(c -> actor.userId().equals(c.getClassTeacherId()))
                    .map(SchoolClass::getId)
                    .toList();
            raw = myClassIds.isEmpty() ? List.of() :
                    enrollmentRepository.findAllByOrderByRollNumberAsc().stream()
                            .filter(e -> myClassIds.contains(e.getClassId()))
                            .toList();
        } else if (isParent) {
            raw = enrollmentRepository.findByParentUserId(actor.userId());
        } else {
            raw = actor == null ? List.of() :
                    enrollmentRepository.findByStudentUserId(actor.userId()).map(List::of).orElse(List.of());
        }

        List<EnrollmentController.EnrollmentSummary> enrollments = raw.stream()
                .map(e -> toSummary(e, classesById, usersById))
                .toList();

        if (!isManager) {
            return new EnrollmentController.EnrollmentsOverview(enrollments, List.of(), List.of(), List.of());
        }

        List<EnrollmentController.ClassOption> classOptions = allClasses.stream()
                .map(c -> new EnrollmentController.ClassOption(
                        c.getId(), c.getGradeName() + " - " + c.getSectionName() + " (" + c.getAcademicYear() + ")"))
                .toList();
        List<EnrollmentController.UserOption> studentOptions = userRoleAssignmentRepository.findUsersByRoleCode("STUDENT").stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .map(u -> new EnrollmentController.UserOption(u.getId(), u.getFullName(), u.getEmail()))
                .toList();
        List<EnrollmentController.UserOption> parentOptions = userRoleAssignmentRepository.findUsersByRoleCode("PARENT").stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .map(u -> new EnrollmentController.UserOption(u.getId(), u.getFullName(), u.getEmail()))
                .toList();

        return new EnrollmentController.EnrollmentsOverview(enrollments, classOptions, studentOptions, parentOptions);
    }

    @Transactional
    public EnrollmentController.EnrollmentSummary enrollStudent(EnrollmentController.CreateEnrollmentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String roll = req.rollNumber().trim();

        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));
        User student = requireActiveUserWithRole(req.studentUserId(), "STUDENT");
        User parent = req.parentUserId() != null ? requireActiveUserWithRole(req.parentUserId(), "PARENT") : null;

        if (enrollmentRepository.existsByStudentUserId(student.getId())) {
            throw new DomainConflictException(student.getFullName() + " is already enrolled in a class");
        }
        if (enrollmentRepository.existsByClassIdAndRollNumberIgnoreCase(sc.getId(), roll)) {
            throw new DomainConflictException("Roll number " + roll + " is already taken in this class");
        }

        StudentEnrollment en = new StudentEnrollment();
        en.setId(UUID.randomUUID());
        en.setTenantId(tenantId);
        en.setClassId(sc.getId());
        en.setStudentUserId(student.getId());
        en.setParentUserId(parent != null ? parent.getId() : null);
        en.setRollNumber(roll);
        en.setUpdatedAt(OffsetDateTime.now());
        StudentEnrollment saved = enrollmentRepository.saveAndFlush(en);

        auditService.record("STUDENT_ENROLLED", "ENROLLMENT", saved.getId().toString(),
                student.getEmail() + " -> " + sc.getGradeName() + "-" + sc.getSectionName() + " (Roll " + roll + ")");
        return toSummary(saved, Map.of(sc.getId(), sc), buildUserMap(student, parent, null));
    }

    @Transactional
    public EnrollmentController.EnrollmentSummary updateEnrollment(UUID id, EnrollmentController.UpdateEnrollmentRequest req) {
        StudentEnrollment en = enrollmentRepository.findById(id)
                .orElseThrow(() -> new DomainNotFoundException("Enrollment not found"));

        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));
        User parent = req.parentUserId() != null ? requireActiveUserWithRole(req.parentUserId(), "PARENT") : null;
        String roll = req.rollNumber().trim();

        boolean slotChanged = !en.getClassId().equals(sc.getId()) || !en.getRollNumber().equalsIgnoreCase(roll);
        if (slotChanged && enrollmentRepository.existsByClassIdAndRollNumberIgnoreCase(sc.getId(), roll)) {
            throw new DomainConflictException("Roll number " + roll + " is already taken in this class");
        }

        en.setClassId(sc.getId());
        en.setParentUserId(parent != null ? parent.getId() : null);
        en.setRollNumber(roll);
        en.setUpdatedAt(OffsetDateTime.now());
        StudentEnrollment saved = enrollmentRepository.saveAndFlush(en);

        User student = userRepository.findById(saved.getStudentUserId()).orElse(null);
        auditService.record("ENROLLMENT_UPDATED", "ENROLLMENT", saved.getId().toString(),
                (student != null ? student.getEmail() : saved.getStudentUserId()) + " -> " + sc.getGradeName() + "-" + sc.getSectionName());
        return toSummary(saved, Map.of(sc.getId(), sc), buildUserMap(student, parent, null));
    }

    @Transactional
    public EnrollmentController.BulkEnrollResult bulkEnroll(EnrollmentController.BulkEnrollRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        Map<String, SchoolClass> classByLabel = new java.util.HashMap<>();
        for (SchoolClass sc : allClasses) {
            classByLabel.put((sc.getGradeName() + " - " + sc.getSectionName() + " (" + sc.getAcademicYear() + ")").toLowerCase(), sc);
            classByLabel.putIfAbsent((sc.getGradeName() + " - " + sc.getSectionName()).toLowerCase(), sc);
        }

        int count = 0;
        for (EnrollmentController.BulkEnrollRow row : req.items()) {
            String studentEmail = row.studentEmail().trim().toLowerCase();
            User student = userRepository.findByEmail(studentEmail)
                    .orElseThrow(() -> new DomainNotFoundException("Student email not found: " + row.studentEmail()));
            requireActiveUserWithRole(student.getId(), "STUDENT");

            SchoolClass sc = classByLabel.get(row.classLabel().trim().toLowerCase());
            if (sc == null) {
                throw new DomainNotFoundException("Class not found for label: " + row.classLabel());
            }

            User parent = null;
            if (row.parentEmail() != null && !row.parentEmail().isBlank()) {
                parent = userRepository.findByEmail(row.parentEmail().trim().toLowerCase())
                        .orElseThrow(() -> new DomainNotFoundException("Parent email not found: " + row.parentEmail()));
                requireActiveUserWithRole(parent.getId(), "PARENT");
            }

            String roll = row.rollNumber().trim();
            if (enrollmentRepository.existsByStudentUserId(student.getId())) {
                throw new DomainConflictException(student.getFullName() + " is already enrolled in a class");
            }
            if (enrollmentRepository.existsByClassIdAndRollNumberIgnoreCase(sc.getId(), roll)) {
                throw new DomainConflictException("Roll number " + roll + " is already taken in " + sc.getGradeName() + "-" + sc.getSectionName());
            }

            StudentEnrollment en = new StudentEnrollment();
            en.setId(UUID.randomUUID());
            en.setTenantId(tenantId);
            en.setClassId(sc.getId());
            en.setStudentUserId(student.getId());
            en.setParentUserId(parent != null ? parent.getId() : null);
            en.setRollNumber(roll);
            en.setUpdatedAt(OffsetDateTime.now());
            enrollmentRepository.saveAndFlush(en);
            count++;
        }

        auditService.record("STUDENTS_BULK_ENROLLED", "ENROLLMENT", "BULK",
                "Bulk enrolled " + count + " student(s) via CSV");
        return new EnrollmentController.BulkEnrollResult(count);
    }

    @Transactional
    public void removeEnrollment(UUID id) {
        StudentEnrollment en = enrollmentRepository.findById(id)
                .orElseThrow(() -> new DomainNotFoundException("Enrollment not found"));
        enrollmentRepository.delete(en);
        auditService.record("ENROLLMENT_REMOVED", "ENROLLMENT", id.toString(), "Removed roll " + en.getRollNumber());
    }

    private User requireActiveUserWithRole(UUID userId, String roleCode) {
        User u = userRepository.findById(userId)
                .orElseThrow(() -> new DomainNotFoundException(roleCode + " user not found in this school"));
        if (!"ACTIVE".equals(u.getStatus())) {
            throw new IllegalArgumentException(u.getFullName() + " is currently suspended");
        }
        if (!roleRepository.findRoleCodesByUserId(userId).contains(roleCode)) {
            throw new IllegalArgumentException(u.getFullName() + " does not hold the " + roleCode + " role");
        }
        return u;
    }

    private Map<UUID, User> buildUserMap(User a, User b, User c) {
        Map<UUID, User> map = new java.util.HashMap<>();
        if (a != null) map.put(a.getId(), a);
        if (b != null) map.put(b.getId(), b);
        if (c != null) map.put(c.getId(), c);
        if (c == null && b == null && a == null) return map;
        return map;
    }

    private EnrollmentController.EnrollmentSummary toSummary(
            StudentEnrollment en, Map<UUID, SchoolClass> classesById, Map<UUID, User> usersById) {
        SchoolClass sc = classesById.get(en.getClassId());
        User student = usersById.get(en.getStudentUserId());
        User parent = en.getParentUserId() != null ? usersById.get(en.getParentUserId()) : null;
        User teacher = (sc != null && sc.getClassTeacherId() != null)
                ? usersById.getOrDefault(sc.getClassTeacherId(), userRepository.findById(sc.getClassTeacherId()).orElse(null))
                : null;
        return new EnrollmentController.EnrollmentSummary(
                en.getId(),
                en.getClassId(),
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "Unknown",
                sc != null ? sc.getAcademicYear() : "",
                teacher != null ? teacher.getFullName() : null,
                en.getStudentUserId(),
                student != null ? student.getFullName() : "Unknown",
                student != null ? student.getEmail() : "",
                en.getParentUserId(),
                parent != null ? parent.getFullName() : null,
                parent != null ? parent.getEmail() : null,
                en.getRollNumber()
        );
    }
}
