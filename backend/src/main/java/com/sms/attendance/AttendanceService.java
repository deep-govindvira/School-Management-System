package com.sms.attendance;

import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.academic.SectionSubjectAllocationRepository;
import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Guardian;
import com.sms.directory.GuardianRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentGuardianLink;
import com.sms.directory.StudentGuardianLinkRepository;
import com.sms.directory.StudentRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private static final Logger log = LoggerFactory.getLogger(AttendanceService.class);

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final SectionRepository sectionRepository;
    private final SectionSubjectAllocationRepository allocationRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final GuardianRepository guardianRepository;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public AttendanceService(
            AttendanceSessionRepository sessionRepository,
            AttendanceRecordRepository recordRepository,
            LeaveRequestRepository leaveRequestRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            SectionRepository sectionRepository,
            SectionSubjectAllocationRepository allocationRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            GuardianRepository guardianRepository,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.sectionRepository = sectionRepository;
        this.allocationRepository = allocationRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.guardianRepository = guardianRepository;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    public List<AttendanceController.AttendanceRecordView> getSessionRecords(UUID sectionId, LocalDate date) {
        List<Enrollment> enrollments = enrollmentRepository.findBySectionIdAndStatus(sectionId, "ENROLLED");
        Map<UUID, Student> students = studentRepository.findAllById(
                enrollments.stream().map(Enrollment::getStudentId).toList()
        ).stream().collect(Collectors.toMap(Student::getId, s -> s));

        Map<UUID, AttendanceRecord> existing = sessionRepository
                .findBySectionIdAndSessionDateAndSubjectAllocationIdIsNull(sectionId, date)
                .map(sess -> recordRepository.findBySessionId(sess.getId()).stream()
                        .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, r -> r)))
                .orElse(Map.of());

        return enrollments.stream()
                .map(e -> {
                    Student s = students.get(e.getStudentId());
                    AttendanceRecord r = existing.get(e.getId());
                    String fullName = s != null ? s.getFirstName() + " " + s.getLastName() : "";
                    return new AttendanceController.AttendanceRecordView(
                            e.getId(), e.getStudentId(), s != null ? s.getAdmissionNo() : "",
                            fullName, e.getRollNumber(),
                            r != null ? r.getStatus() : "UNMARKED",
                            r != null ? r.getRemarks() : null
                    );
                })
                .sorted(Comparator.comparing((AttendanceController.AttendanceRecordView v) -> v.rollNumber() != null ? v.rollNumber() : "")
                        .thenComparing(AttendanceController.AttendanceRecordView::studentName))
                .toList();
    }

    @Transactional
    public AttendanceController.AttendanceSummaryResponse markAttendance(AttendanceController.MarkAttendanceRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();

        if (actor != null && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN")) {
            boolean allowed = sectionRepository.existsByIdAndHomeroomTeacherId(req.sectionId(), actor.userId())
                    || allocationRepository.existsBySectionIdAndTeacherId(req.sectionId(), actor.userId());
            if (!allowed) {
                throw new AccessDeniedException("Teacher is not assigned to this section");
            }
        }

        AttendanceSession session = sessionRepository
                .findBySectionIdAndSessionDateAndSubjectAllocationIdIsNull(req.sectionId(), req.sessionDate())
                .orElseGet(() -> {
                    AttendanceSession s = new AttendanceSession();
                    s.setId(UUID.randomUUID());
                    s.setTenantId(tenantId);
                    s.setSectionId(req.sectionId());
                    s.setSessionDate(req.sessionDate());
                    s.setMarkedByUserId(actor.userId());
                    return sessionRepository.save(s);
                });

        int presentCount = 0;
        int absentCount = 0;

        for (AttendanceController.MarkEntry entry : req.entries()) {
            AttendanceRecord record = recordRepository
                    .findBySessionIdAndEnrollmentId(session.getId(), entry.enrollmentId())
                    .orElseGet(() -> {
                        AttendanceRecord r = new AttendanceRecord();
                        r.setId(UUID.randomUUID());
                        r.setTenantId(tenantId);
                        r.setSessionId(session.getId());
                        r.setEnrollmentId(entry.enrollmentId());
                        return r;
                    });
            record.setStatus(entry.status());
            record.setRemarks(entry.remarks());
            record.setUpdatedAt(OffsetDateTime.now());
            recordRepository.save(record);

            if ("PRESENT".equals(entry.status())) {
                presentCount++;
            } else if ("ABSENT".equals(entry.status())) {
                absentCount++;
                publishAbsenceNotification(tenantId, entry.enrollmentId(), req.sessionDate());
            }
        }

        tenantLookupService.recordAudit("ATTENDANCE_MARKED", "attendance_session", session.getId().toString(),
                "{\"sectionId\":\"" + req.sectionId() + "\",\"date\":\"" + req.sessionDate() + "\"}");
        log.info("Marked attendance section={} date={} present={} absent={}",
                req.sectionId(), req.sessionDate(), presentCount, absentCount);

        return new AttendanceController.AttendanceSummaryResponse(
                session.getId(), req.entries().size(), presentCount, absentCount);
    }

    public List<AttendanceController.LeaveRequestDto> listLeaveRequests() {
        List<LeaveRequest> leaves = leaveRequestRepository.findAllByOrderByCreatedAtDesc();
        Map<UUID, Enrollment> enrollments = enrollmentRepository.findAll().stream()
                .collect(Collectors.toMap(Enrollment::getId, e -> e));
        Map<UUID, Student> students = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getId, s -> s));

        return leaves.stream().map(lr -> {
            Enrollment e = enrollments.get(lr.getEnrollmentId());
            Student s = e != null ? students.get(e.getStudentId()) : null;
            String name = s != null ? s.getFirstName() + " " + s.getLastName() : "";
            return new AttendanceController.LeaveRequestDto(
                    lr.getId(), lr.getEnrollmentId(), name, lr.getStartDate(), lr.getEndDate(), lr.getReason(), lr.getStatus());
        }).toList();
    }

    @Transactional
    public AttendanceController.LeaveRequestDto submitLeaveRequest(AttendanceController.CreateLeaveRequest req) {
        if (req.endDate().isBefore(req.startDate())) {
            throw new DomainConflictException("Leave end date cannot precede start date");
        }
        UUID tenantId = TenantContext.requireTenantId();
        LeaveRequest lr = new LeaveRequest();
        lr.setId(UUID.randomUUID());
        lr.setTenantId(tenantId);
        lr.setEnrollmentId(req.enrollmentId());
        lr.setStartDate(req.startDate());
        lr.setEndDate(req.endDate());
        lr.setReason(req.reason());
        lr.setAttachmentKey(req.attachmentKey());
        lr.setStatus("PENDING");
        leaveRequestRepository.save(lr);

        return listLeaveRequests().stream().filter(l -> l.id().equals(lr.getId())).findFirst().orElseThrow();
    }

    @Transactional
    public AttendanceController.LeaveRequestDto decideLeaveRequest(UUID leaveId, AttendanceController.LeaveDecisionRequest req) {
        var actor = TenantContext.currentActorOrNull();
        String decision = req.status().toUpperCase();
        if (!"APPROVED".equals(decision) && !"REJECTED".equals(decision)) {
            throw new DomainConflictException("Decision must be APPROVED or REJECTED");
        }
        LeaveRequest lr = leaveRequestRepository.findById(leaveId)
                .orElseThrow(() -> new DomainNotFoundException("Leave request not found"));
        lr.setStatus(decision);
        lr.setReviewedBy(actor.userId());
        leaveRequestRepository.save(lr);

        tenantLookupService.recordAudit("LEAVE_REQUEST_" + decision, "leave_request", leaveId.toString(), "{}");
        return listLeaveRequests().stream().filter(l -> l.id().equals(leaveId)).findFirst().orElseThrow();
    }

    public List<AttendanceController.MyAttendanceDto> getMyAttendanceRecords() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));

        List<UUID> studentIds;
        if (!isStaff && actor != null && actor.hasRole("STUDENT")) {
            studentIds = studentRepository.findByUserId(actor.userId()).map(s -> List.of(s.getId())).orElse(List.of());
        } else {
            studentIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
        }
        if (studentIds.isEmpty()) {
            return List.of();
        }

        List<Enrollment> enrollments = enrollmentRepository.findByStudentIdInAndStatus(studentIds, "ENROLLED");
        if (enrollments.isEmpty()) {
            return List.of();
        }

        Map<UUID, Enrollment> enrollmentMap = enrollments.stream().collect(Collectors.toMap(Enrollment::getId, e -> e));
        Map<UUID, Student> students = studentRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(Student::getId, s -> s));
        Map<UUID, AttendanceSession> sessions = sessionRepository.findAll().stream()
                .collect(Collectors.toMap(AttendanceSession::getId, s -> s));
        Map<UUID, Section> sections = sectionRepository.findAll().stream()
                .collect(Collectors.toMap(Section::getId, s -> s));

        return recordRepository.findByEnrollmentIdIn(enrollments.stream().map(Enrollment::getId).toList()).stream()
                .map(r -> {
                    AttendanceSession sess = sessions.get(r.getSessionId());
                    Enrollment enr = enrollmentMap.get(r.getEnrollmentId());
                    Student st = enr != null ? students.get(enr.getStudentId()) : null;
                    Section sec = sess != null ? sections.get(sess.getSectionId()) : null;
                    return new AttendanceController.MyAttendanceDto(
                            sess != null ? sess.getSessionDate() : null,
                            sec != null ? sec.getName() : "",
                            st != null ? st.getFirstName() + " " + st.getLastName() : "",
                            r.getStatus(),
                            r.getRemarks()
                    );
                })
                .sorted(Comparator.comparing(AttendanceController.MyAttendanceDto::sessionDate, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(50)
                .toList();
    }

    private void publishAbsenceNotification(UUID tenantId, UUID enrollmentId, LocalDate date) {
        enrollmentRepository.findById(enrollmentId).ifPresent(enrollment -> {
            Student student = studentRepository.findById(enrollment.getStudentId()).orElse(null);
            if (student == null) return;
            String studentName = student.getFirstName() + " " + student.getLastName();
            List<UUID> guardianIds = studentGuardianLinkRepository
                    .findByStudentIdAndReceivesAcademicAlertsTrue(student.getId()).stream()
                    .map(StudentGuardianLink::getGuardianId)
                    .toList();
            if (guardianIds.isEmpty()) return;

            for (Guardian g : guardianRepository.findAllById(guardianIds)) {
                try {
                    String payload = objectMapper.writeValueAsString(Map.of(
                            "eventType", "STUDENT_ABSENT",
                            "tenantId", tenantId.toString(),
                            "recipientEmail", g.getEmail(),
                            "subject", "Attendance Alert: " + studentName,
                            "body", "Dear Guardian, " + studentName + " was marked ABSENT on " + date + "."
                    ));
                    snsClient.publish(PublishRequest.builder()
                            .topicArn(domainEventsTopicArn)
                            .message(payload)
                            .build());
                } catch (Exception ex) {
                    log.warn("Failed to publish absence alert for {}: {}", g.getEmail(), ex.getMessage());
                }
            }
        });
    }
}
