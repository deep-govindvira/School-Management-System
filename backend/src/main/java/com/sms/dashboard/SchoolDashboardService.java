package com.sms.dashboard;

import com.sms.assignments.ClassAssignment;
import com.sms.assignments.ClassAssignmentRepository;
import com.sms.attendance.AttendanceRecord;
import com.sms.attendance.AttendanceRecordRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.events.SchoolEventRepository;
import com.sms.fees.FeeBill;
import com.sms.fees.FeeBillRepository;
import com.sms.leaves.LeaveRequestRepository;
import com.sms.library.LibraryLoan;
import com.sms.library.LibraryLoanRepository;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class SchoolDashboardService {

    private final StudentEnrollmentRepository enrollmentRepository;
    private final FeeBillRepository feeBillRepository;
    private final LibraryLoanRepository libraryLoanRepository;
    private final AttendanceRecordRepository attendanceRepository;
    private final ClassAssignmentRepository assignmentRepository;
    private final LeaveRequestRepository leaveRepository;
    private final SchoolEventRepository eventRepository;

    public SchoolDashboardService(
            StudentEnrollmentRepository enrollmentRepository,
            FeeBillRepository feeBillRepository,
            LibraryLoanRepository libraryLoanRepository,
            AttendanceRecordRepository attendanceRepository,
            ClassAssignmentRepository assignmentRepository,
            LeaveRequestRepository leaveRepository,
            SchoolEventRepository eventRepository) {
        this.enrollmentRepository = enrollmentRepository;
        this.feeBillRepository = feeBillRepository;
        this.libraryLoanRepository = libraryLoanRepository;
        this.attendanceRepository = attendanceRepository;
        this.assignmentRepository = assignmentRepository;
        this.leaveRepository = leaveRepository;
        this.eventRepository = eventRepository;
    }

    public SchoolDashboardController.DashboardSummary summarize() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            return new SchoolDashboardController.DashboardSummary(0, 0, 0, 0L, 0, 0, null, false, 0, 0, 0);
        }

        LocalDate today = LocalDate.now();
        boolean isSchoolLeader = actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL");
        boolean isFinance = isSchoolLeader || actor.hasRole("ACCOUNTANT");
        boolean isLibraryManager = isSchoolLeader || actor.hasRole("LIBRARIAN");
        boolean isAcademic = isSchoolLeader || actor.hasRole("TEACHER");
        boolean isParentOrStudent = actor.hasRole("PARENT") || actor.hasRole("STUDENT");

        int unlinkedStudentsCount = isSchoolLeader
                ? (int) enrollmentRepository.findAllByOrderByRollNumberAsc().stream()
                        .filter(e -> e.getParentUserId() == null)
                        .count()
                : 0;

        List<UUID> scopedEnrollments = List.of();
        if (!isFinance && isParentOrStudent) {
            scopedEnrollments = actor.hasRole("PARENT")
                    ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                    : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of());
        }

        int pendingFeeBillsCount = 0;
        int overdueFeeBillsCount = 0;
        long pendingFeeAmountMinor = 0L;
        if (isFinance || isParentOrStudent) {
            List<FeeBill> bills = isFinance
                    ? feeBillRepository.findAllByOrderByCreatedAtDesc()
                    : (scopedEnrollments.isEmpty() ? List.of() : feeBillRepository.findByEnrollmentIdInOrderByCreatedAtDesc(scopedEnrollments));
            for (FeeBill b : bills) {
                if ("PENDING".equals(b.getStatus())) {
                    pendingFeeBillsCount++;
                    pendingFeeAmountMinor += b.getAmountMinor();
                    if (b.getDueDate().isBefore(today)) {
                        overdueFeeBillsCount++;
                    }
                }
            }
        }

        List<LibraryLoan> loans = isLibraryManager
                ? libraryLoanRepository.findAllByOrderByIssuedAtDesc()
                : libraryLoanRepository.findByBorrowerUserIdOrderByIssuedAtDesc(actor.userId());
        int activeLibraryLoansCount = 0;
        int overdueLibraryLoansCount = 0;
        for (LibraryLoan l : loans) {
            if ("ISSUED".equals(l.getStatus())) {
                activeLibraryLoansCount++;
                if (l.getDueDate().isBefore(today)) {
                    overdueLibraryLoansCount++;
                }
            }
        }

        Double attendancePct = null;
        boolean lowAttendanceAlert = false;
        if (!isAcademic && isParentOrStudent) {
            List<UUID> attEnrollments = actor.hasRole("PARENT")
                    ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                    : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of());
            if (!attEnrollments.isEmpty()) {
                List<AttendanceRecord> recs = attendanceRepository.findByEnrollmentIdInOrderByAttendanceDateDesc(attEnrollments);
                if (!recs.isEmpty()) {
                    long attended = recs.stream()
                            .filter(r -> "PRESENT".equals(r.getStatus()) || "LATE".equals(r.getStatus()))
                            .count();
                    double pct = Math.round((attended * 1000.0) / recs.size()) / 10.0;
                    attendancePct = pct;
                    lowAttendanceAlert = pct < 75.0;
                }
            }
        }

        int upcomingAssignmentsCount = 0;
        if (isAcademic || isParentOrStudent) {
            List<ClassAssignment> assignments;
            if (isAcademic) {
                assignments = assignmentRepository.findAllByOrderByDueDateAsc();
            } else {
                List<UUID> classIds = actor.hasRole("PARENT")
                        ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getClassId).distinct().toList()
                        : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getClassId())).orElse(List.of());
                assignments = classIds.isEmpty() ? List.of() : assignmentRepository.findByClassIdInOrderByDueDateAsc(classIds);
            }
            upcomingAssignmentsCount = (int) assignments.stream()
                    .filter(a -> !a.getDueDate().isBefore(today))
                    .count();
        }

        int pendingLeaveRequestsCount = 0;
        if (isAcademic) {
            pendingLeaveRequestsCount = (int) leaveRepository.findAllByOrderByCreatedAtDesc().stream()
                    .filter(lr -> "PENDING".equals(lr.getStatus()))
                    .count();
        } else if (isParentOrStudent) {
            List<UUID> enrIds = actor.hasRole("PARENT")
                    ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                    : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of());
            if (!enrIds.isEmpty()) {
                pendingLeaveRequestsCount = (int) leaveRepository.findByEnrollmentIdInOrderByCreatedAtDesc(enrIds).stream()
                        .filter(lr -> "PENDING".equals(lr.getStatus()))
                        .count();
            }
        }

        int upcomingEventsCount = (int) eventRepository.findAllByOrderByEventDateAsc().stream()
                .filter(ev -> !ev.getEventDate().isBefore(today))
                .count();

        return new SchoolDashboardController.DashboardSummary(
                unlinkedStudentsCount,
                pendingFeeBillsCount,
                overdueFeeBillsCount,
                pendingFeeAmountMinor,
                activeLibraryLoansCount,
                overdueLibraryLoansCount,
                attendancePct,
                lowAttendanceAlert,
                upcomingAssignmentsCount,
                pendingLeaveRequestsCount,
                upcomingEventsCount
        );
    }
}
