package com.sms.leaves;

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
public class LeaveService {

    private static final Set<String> REVIEW_STATUSES = Set.of("APPROVED", "REJECTED");

    private final LeaveRequestRepository leaveRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public LeaveService(
            LeaveRequestRepository leaveRepository,
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.leaveRepository = leaveRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public LeaveController.LeaveOverview listLeaves() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL") || actor.hasRole("TEACHER"));

        List<StudentEnrollment> allEnrollments = enrollmentRepository.findAllByOrderByRollNumberAsc();
        Map<UUID, StudentEnrollment> enrollmentsById = allEnrollments.stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<StudentEnrollment> myEnrollments = actor == null ? List.of() :
                (actor.hasRole("PARENT")
                        ? enrollmentRepository.findByParentUserId(actor.userId())
                        : enrollmentRepository.findByStudentUserId(actor.userId()).map(List::of).orElse(List.of()));

        List<LeaveRequest> requests;
        if (isStaff) {
            requests = leaveRepository.findAllByOrderByCreatedAtDesc();
        } else {
            List<UUID> ids = myEnrollments.stream().map(StudentEnrollment::getId).toList();
            requests = ids.isEmpty() ? List.of() : leaveRepository.findByEnrollmentIdInOrderByCreatedAtDesc(ids);
        }

        List<LeaveController.LeaveSummary> items = requests.stream()
                .map(r -> toSummary(r, enrollmentsById, classesById, usersById))
                .toList();

        List<LeaveController.EnrollmentOption> enrollmentOptions = myEnrollments.stream()
                .map(e -> {
                    User st = usersById.get(e.getStudentUserId());
                    SchoolClass sc = classesById.get(e.getClassId());
                    return new LeaveController.EnrollmentOption(
                            e.getId(),
                            (st != null ? st.getFullName() : "Student") + " (" + e.getRollNumber() + " · "
                                    + (sc != null ? sc.getGradeName() + "-" + sc.getSectionName() : "") + ")");
                })
                .toList();

        return new LeaveController.LeaveOverview(items, enrollmentOptions);
    }

    @Transactional
    public LeaveController.LeaveSummary submitLeave(LeaveController.CreateLeaveRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            throw new AccessDeniedException("Not authenticated");
        }
        if (req.toDate().isBefore(req.fromDate())) {
            throw new IllegalArgumentException("To Date cannot be earlier than From Date");
        }

        StudentEnrollment enrollment = enrollmentRepository.findById(req.enrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Student enrollment not found"));

        boolean ownsStudent = enrollment.getStudentUserId().equals(actor.userId())
                || actor.userId().equals(enrollment.getParentUserId());
        if (!ownsStudent) {
            throw new AccessDeniedException("You can submit leave requests only for yourself or your linked child");
        }

        LeaveRequest lr = new LeaveRequest();
        lr.setId(UUID.randomUUID());
        lr.setTenantId(tenantId);
        lr.setEnrollmentId(enrollment.getId());
        lr.setSubmittedByUserId(actor.userId());
        lr.setFromDate(req.fromDate());
        lr.setToDate(req.toDate());
        lr.setReason(req.reason().trim());
        lr.setStatus("PENDING");
        LeaveRequest saved = leaveRepository.save(lr);

        User student = userRepository.findById(enrollment.getStudentUserId()).orElse(null);
        auditService.record("LEAVE_REQUEST_SUBMITTED", "LEAVE_REQUEST", saved.getId().toString(),
                "Submitted leave for " + (student != null ? student.getFullName() : "Student")
                        + " (" + saved.getFromDate() + " to " + saved.getToDate() + ")");

        Map<UUID, SchoolClass> classesById = classRepository.findById(enrollment.getClassId())
                .map(c -> Map.of(c.getId(), c)).orElse(Map.of());
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, Map.of(enrollment.getId(), enrollment), classesById, usersById);
    }

    @Transactional
    public LeaveController.LeaveSummary reviewLeave(UUID leaveId, LeaveController.ReviewLeaveRequest req) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        String decision = req.status().trim().toUpperCase();
        if (!REVIEW_STATUSES.contains(decision)) {
            throw new IllegalArgumentException("Decision status must be APPROVED or REJECTED");
        }

        LeaveRequest lr = leaveRepository.findById(leaveId)
                .orElseThrow(() -> new DomainNotFoundException("Leave request not found"));
        lr.setStatus(decision);
        lr.setReviewNote(req.reviewNote() != null && !req.reviewNote().isBlank() ? req.reviewNote().trim() : null);
        lr.setReviewedByUserId(actor != null ? actor.userId() : null);
        lr.setReviewedAt(OffsetDateTime.now());
        LeaveRequest saved = leaveRepository.save(lr);

        auditService.record("LEAVE_REQUEST_REVIEWED", "LEAVE_REQUEST", saved.getId().toString(),
                "Marked leave request " + decision + " (" + saved.getFromDate() + " to " + saved.getToDate() + ")");

        Map<UUID, StudentEnrollment> enById = enrollmentRepository.findById(saved.getEnrollmentId())
                .map(e -> Map.of(e.getId(), e)).orElse(Map.of());
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, enById, classesById, usersById);
    }

    @Transactional
    public void deleteLeave(UUID leaveId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        LeaveRequest lr = leaveRepository.findById(leaveId)
                .orElseThrow(() -> new DomainNotFoundException("Leave request not found"));

        boolean isLeader = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL"));
        boolean isSubmitter = actor != null && lr.getSubmittedByUserId().equals(actor.userId());
        if (!isLeader && !isSubmitter) {
            throw new AccessDeniedException("Not allowed to cancel this leave request");
        }
        if (!isLeader && !"PENDING".equals(lr.getStatus())) {
            throw new DomainConflictException("Only pending leave requests can be cancelled");
        }

        leaveRepository.delete(lr);
        auditService.record("LEAVE_REQUEST_DELETED", "LEAVE_REQUEST", leaveId.toString(),
                "Removed leave request (" + lr.getFromDate() + " to " + lr.getToDate() + ")");
    }

    private static LeaveController.LeaveSummary toSummary(
            LeaveRequest lr,
            Map<UUID, StudentEnrollment> enrollmentsById,
            Map<UUID, SchoolClass> classesById,
            Map<UUID, User> usersById) {
        StudentEnrollment en = enrollmentsById.get(lr.getEnrollmentId());
        SchoolClass sc = en != null ? classesById.get(en.getClassId()) : null;
        User student = en != null ? usersById.get(en.getStudentUserId()) : null;
        User submitter = usersById.get(lr.getSubmittedByUserId());
        User reviewer = lr.getReviewedByUserId() != null ? usersById.get(lr.getReviewedByUserId()) : null;
        return new LeaveController.LeaveSummary(
                lr.getId(),
                lr.getEnrollmentId(),
                student != null ? student.getFullName() : "Student",
                en != null ? en.getRollNumber() : "",
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                submitter != null ? submitter.getFullName() : "User",
                lr.getFromDate(),
                lr.getToDate(),
                lr.getReason(),
                lr.getStatus(),
                lr.getReviewNote(),
                reviewer != null ? reviewer.getFullName() : null,
                lr.getReviewedAt()
        );
    }
}
