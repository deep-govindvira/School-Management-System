package com.sms.remarks;

import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RemarkService {

    private static final Set<String> VALID_CATEGORIES = Set.of("ACADEMIC", "BEHAVIOR", "APPRECIATION", "PTM");

    private final StudentRemarkRepository remarkRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public RemarkService(
            StudentRemarkRepository remarkRepository,
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.remarkRepository = remarkRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public RemarkController.RemarkOverview listOverview() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL") || actor.hasRole("TEACHER"));

        List<StudentEnrollment> allEnrollments = enrollmentRepository.findAllByOrderByRollNumberAsc();
        Map<UUID, StudentEnrollment> enrollmentsById = allEnrollments.stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<StudentRemark> remarks;
        if (isStaff) {
            remarks = remarkRepository.findAllByOrderByCreatedAtDesc();
        } else {
            List<UUID> visibleIds = actor == null ? List.of() :
                    (actor.hasRole("PARENT")
                            ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                            : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of()));
            remarks = visibleIds.isEmpty() ? List.of() : remarkRepository.findByEnrollmentIdInOrderByCreatedAtDesc(visibleIds);
        }

        List<RemarkController.RemarkSummary> items = remarks.stream()
                .map(r -> toSummary(r, enrollmentsById, classesById, usersById))
                .toList();

        List<RemarkController.EnrollmentOption> options = isStaff
                ? allEnrollments.stream()
                        .map(e -> {
                            User st = usersById.get(e.getStudentUserId());
                            SchoolClass sc = classesById.get(e.getClassId());
                            return new RemarkController.EnrollmentOption(
                                    e.getId(),
                                    (st != null ? st.getFullName() : "Student") + " (" + e.getRollNumber() + " · "
                                            + (sc != null ? sc.getGradeName() + "-" + sc.getSectionName() : "") + ")");
                        })
                        .toList()
                : List.of();

        return new RemarkController.RemarkOverview(items, options);
    }

    @Transactional
    public RemarkController.RemarkSummary create(RemarkController.CreateRemarkRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        String category = req.category().trim().toUpperCase();
        if (!VALID_CATEGORIES.contains(category)) {
            throw new IllegalArgumentException("Category must be ACADEMIC, BEHAVIOR, APPRECIATION, or PTM");
        }

        StudentEnrollment en = enrollmentRepository.findById(req.enrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Student enrollment not found"));

        StudentRemark sr = new StudentRemark();
        sr.setId(UUID.randomUUID());
        sr.setTenantId(tenantId);
        sr.setEnrollmentId(en.getId());
        sr.setAuthorUserId(actor != null ? actor.userId() : null);
        sr.setCategory(category);
        sr.setNote(req.note().trim());
        StudentRemark saved = remarkRepository.saveAndFlush(sr);

        User student = userRepository.findById(en.getStudentUserId()).orElse(null);
        auditService.record("STUDENT_REMARK_POSTED", "STUDENT_REMARK", saved.getId().toString(),
                "Posted " + category + " note for " + (student != null ? student.getFullName() : "Student"));

        Map<UUID, SchoolClass> classesById = classRepository.findById(en.getClassId())
                .map(c -> Map.of(c.getId(), c)).orElse(Map.of());
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, Map.of(en.getId(), en), classesById, usersById);
    }

    @Transactional
    public RemarkController.RemarkSummary acknowledge(UUID remarkId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        StudentRemark sr = remarkRepository.findById(remarkId)
                .orElseThrow(() -> new DomainNotFoundException("Student remark not found"));
        StudentEnrollment en = enrollmentRepository.findById(sr.getEnrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Student enrollment not found"));

        if (actor == null || !actor.userId().equals(en.getParentUserId())) {
            throw new AccessDeniedException("Only the student's linked parent can acknowledge this remark");
        }
        if (sr.getAcknowledgedAt() != null) {
            throw new DomainConflictException("Remark is already acknowledged");
        }

        sr.setAcknowledgedAt(OffsetDateTime.now());
        sr.setAcknowledgedByUserId(actor.userId());
        StudentRemark saved = remarkRepository.saveAndFlush(sr);

        auditService.record("STUDENT_REMARK_ACKNOWLEDGED", "STUDENT_REMARK", saved.getId().toString(),
                "Parent acknowledged " + saved.getCategory() + " remark");

        Map<UUID, SchoolClass> classesById = classRepository.findById(en.getClassId())
                .map(c -> Map.of(c.getId(), c)).orElse(Map.of());
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, Map.of(en.getId(), en), classesById, usersById);
    }

    @Transactional
    public void delete(UUID remarkId) {
        StudentRemark sr = remarkRepository.findById(remarkId)
                .orElseThrow(() -> new DomainNotFoundException("Student remark not found"));
        remarkRepository.delete(sr);
        auditService.record("STUDENT_REMARK_DELETED", "STUDENT_REMARK", remarkId.toString(),
                "Deleted " + sr.getCategory() + " student remark");
    }

    private static RemarkController.RemarkSummary toSummary(
            StudentRemark sr,
            Map<UUID, StudentEnrollment> enrollmentsById,
            Map<UUID, SchoolClass> classesById,
            Map<UUID, User> usersById) {
        StudentEnrollment en = enrollmentsById.get(sr.getEnrollmentId());
        SchoolClass sc = en != null ? classesById.get(en.getClassId()) : null;
        User st = en != null ? usersById.get(en.getStudentUserId()) : null;
        User author = sr.getAuthorUserId() != null ? usersById.get(sr.getAuthorUserId()) : null;
        return new RemarkController.RemarkSummary(
                sr.getId(),
                sr.getEnrollmentId(),
                st != null ? st.getFullName() : "Student",
                en != null ? en.getRollNumber() : "",
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                author != null ? author.getFullName() : "Staff",
                sr.getCategory(),
                sr.getNote(),
                sr.getAcknowledgedAt(),
                sr.getCreatedAt()
        );
    }
}
