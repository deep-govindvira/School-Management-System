package com.sms.attendance;

import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/attendance")
public class AttendanceController {

    private final JdbcTemplate jdbcTemplate;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public AttendanceController(
            JdbcTemplate jdbcTemplate,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<AttendanceRecordView> getSessionRecords(
            @RequestParam UUID sectionId,
            @RequestParam LocalDate date) {
        return jdbcTemplate.query(
                """
                SELECT e.id AS enrollment_id, s.id AS student_id, s.admission_no,
                       s.first_name || ' ' || s.last_name AS student_name, e.roll_number,
                       COALESCE(ar.status, 'UNMARKED') AS status, ar.remarks
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                LEFT JOIN attendance_sessions sess
                    ON sess.section_id = e.section_id
                    AND sess.session_date = ?
                    AND sess.subject_allocation_id IS NULL
                LEFT JOIN attendance_records ar
                    ON ar.session_id = sess.id
                    AND ar.enrollment_id = e.id
                WHERE e.section_id = ? AND e.status = 'ENROLLED'
                ORDER BY e.roll_number, s.first_name
                """,
                (rs, rowNum) -> new AttendanceRecordView(
                        UUID.fromString(rs.getString("enrollment_id")),
                        UUID.fromString(rs.getString("student_id")),
                        rs.getString("admission_no"),
                        rs.getString("student_name"),
                        rs.getString("roll_number"),
                        rs.getString("status"),
                        rs.getString("remarks")
                ),
                date, sectionId
        );
    }

    @PostMapping("/sessions")
    @PreAuthorize("hasAuthority('ATTENDANCE_MARK')")
    @Transactional
    public AttendanceSummaryResponse markAttendance(@Valid @RequestBody MarkAttendanceRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();

        // Teacher relationship ABAC check unless Principal or School Admin
        if (actor != null && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN")) {
            Integer allowed = jdbcTemplate.queryForObject(
                    """
                    SELECT COUNT(*) FROM (
                        SELECT id FROM sections WHERE id = ? AND homeroom_teacher_id = ?
                        UNION ALL
                        SELECT section_id FROM section_subject_allocations WHERE section_id = ? AND teacher_id = ?
                    ) t
                    """,
                    Integer.class, req.sectionId(), actor.userId(), req.sectionId(), actor.userId()
            );
            if (allowed == null || allowed == 0) {
                throw new AccessDeniedException("Teacher is not assigned to this section");
            }
        }

        List<UUID> existingSession = jdbcTemplate.query(
                """
                SELECT id FROM attendance_sessions
                WHERE section_id = ? AND session_date = ? AND subject_allocation_id IS NULL
                """,
                (rs, rowNum) -> UUID.fromString(rs.getString("id")),
                req.sectionId(), req.sessionDate()
        );

        UUID sessionId;
        if (existingSession.isEmpty()) {
            sessionId = UUID.randomUUID();
            jdbcTemplate.update(
                    """
                    INSERT INTO attendance_sessions (id, tenant_id, section_id, subject_allocation_id, session_date, marked_by_user_id)
                    VALUES (?, ?, ?, NULL, ?, ?)
                    """,
                    sessionId, tenantId, req.sectionId(), req.sessionDate(), actor.userId()
            );
        } else {
            sessionId = existingSession.getFirst();
        }

        int presentCount = 0;
        int absentCount = 0;

        for (MarkEntry entry : req.entries()) {
            jdbcTemplate.update(
                    """
                    INSERT INTO attendance_records (id, tenant_id, session_id, enrollment_id, status, remarks)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT (tenant_id, session_id, enrollment_id)
                    DO UPDATE SET status = EXCLUDED.status, remarks = EXCLUDED.remarks, updated_at = NOW()
                    """,
                    UUID.randomUUID(), tenantId, sessionId, entry.enrollmentId(), entry.status(), entry.remarks()
            );

            if ("PRESENT".equals(entry.status())) {
                presentCount++;
            } else if ("ABSENT".equals(entry.status())) {
                absentCount++;
                publishAbsenceNotification(tenantId, entry.enrollmentId(), req.sessionDate());
            }
        }

        tenantLookupService.recordAudit("ATTENDANCE_MARKED", "attendance_session", sessionId.toString(),
                "{\"sectionId\":\"" + req.sectionId() + "\",\"date\":\"" + req.sessionDate() + "\"}");

        return new AttendanceSummaryResponse(sessionId, req.entries().size(), presentCount, absentCount);
    }

    @GetMapping("/leave-requests")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<LeaveRequestDto> listLeaveRequests() {
        return jdbcTemplate.query(
                """
                SELECT lr.id, lr.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                       lr.start_date, lr.end_date, lr.reason, lr.status
                FROM leave_requests lr
                JOIN enrollments e ON e.id = lr.enrollment_id
                JOIN students s ON s.id = e.student_id
                ORDER BY lr.created_at DESC
                """,
                (rs, rowNum) -> new LeaveRequestDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("enrollment_id")),
                        rs.getString("student_name"),
                        rs.getObject("start_date", LocalDate.class),
                        rs.getObject("end_date", LocalDate.class),
                        rs.getString("reason"),
                        rs.getString("status")
                )
        );
    }

    @PostMapping("/leave-requests")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    @Transactional
    public LeaveRequestDto submitLeaveRequest(@Valid @RequestBody CreateLeaveRequest req) {
        if (req.endDate().isBefore(req.startDate())) {
            throw new DomainConflictException("Leave end date cannot precede start date");
        }
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO leave_requests (id, tenant_id, enrollment_id, start_date, end_date, reason, attachment_key, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')
                """,
                id, tenantId, req.enrollmentId(), req.startDate(), req.endDate(), req.reason(), req.attachmentKey()
        );
        return listLeaveRequests().stream().filter(l -> l.id().equals(id)).findFirst().orElseThrow();
    }

    @PostMapping("/leave-requests/{leaveId}/decision")
    @PreAuthorize("hasAuthority('APPROVALS_MANAGE')")
    @Transactional
    public LeaveRequestDto decideLeaveRequest(
            @PathVariable UUID leaveId,
            @Valid @RequestBody LeaveDecisionRequest req) {
        var actor = TenantContext.currentActorOrNull();
        String decision = req.status().toUpperCase();
        if (!"APPROVED".equals(decision) && !"REJECTED".equals(decision)) {
            throw new DomainConflictException("Decision must be APPROVED or REJECTED");
        }
        jdbcTemplate.update(
                "UPDATE leave_requests SET status = ?, reviewed_by = ? WHERE id = ?",
                decision, actor.userId(), leaveId
        );
        tenantLookupService.recordAudit("LEAVE_REQUEST_" + decision, "leave_request", leaveId.toString(), "{}");
        return listLeaveRequests().stream().filter(l -> l.id().equals(leaveId)).findFirst().orElseThrow();
    }

    @GetMapping("/my-records")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<MyAttendanceDto> getMyAttendanceRecords() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));
        if (actor != null && actor.hasRole("STUDENT") && !isStaff) {
            return jdbcTemplate.query(
                    """
                    SELECT sess.session_date, sec.name AS section_name,
                           s.first_name || ' ' || s.last_name AS student_name,
                           ar.status, ar.remarks
                    FROM attendance_records ar
                    JOIN attendance_sessions sess ON sess.id = ar.session_id
                    JOIN sections sec ON sec.id = sess.section_id
                    JOIN enrollments e ON e.id = ar.enrollment_id
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ?
                    ORDER BY sess.session_date DESC
                    LIMIT 50
                    """,
                    this::mapMyAttendance, actor.userId()
            );
        }
        return jdbcTemplate.query(
                """
                SELECT sess.session_date, sec.name AS section_name,
                       s.first_name || ' ' || s.last_name AS student_name,
                       ar.status, ar.remarks
                FROM attendance_records ar
                JOIN attendance_sessions sess ON sess.id = ar.session_id
                JOIN sections sec ON sec.id = sess.section_id
                JOIN enrollments e ON e.id = ar.enrollment_id
                JOIN students s ON s.id = e.student_id
                JOIN student_guardian_links sgl ON sgl.student_id = s.id
                JOIN guardians g ON g.id = sgl.guardian_id
                WHERE g.user_id = ?
                ORDER BY sess.session_date DESC
                LIMIT 50
                """,
                this::mapMyAttendance, actor.userId()
        );
    }

    private MyAttendanceDto mapMyAttendance(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new MyAttendanceDto(
                rs.getObject("session_date", LocalDate.class),
                rs.getString("section_name"),
                rs.getString("student_name"),
                rs.getString("status"),
                rs.getString("remarks")
        );
    }

    private void publishAbsenceNotification(UUID tenantId, UUID enrollmentId, LocalDate date) {
        List<Map<String, Object>> targets = jdbcTemplate.queryForList(
                """
                SELECT g.email, s.first_name || ' ' || s.last_name AS student_name
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN student_guardian_links sgl ON sgl.student_id = s.id AND sgl.receives_academic_alerts = TRUE
                JOIN guardians g ON g.id = sgl.guardian_id
                WHERE e.id = ?
                """,
                enrollmentId
        );
        for (var row : targets) {
            try {
                String payload = objectMapper.writeValueAsString(Map.of(
                        "eventType", "STUDENT_ABSENT",
                        "tenantId", tenantId.toString(),
                        "recipientEmail", String.valueOf(row.get("email")),
                        "subject", "Attendance Alert: " + row.get("student_name"),
                        "body", "Dear Guardian, " + row.get("student_name") + " was marked ABSENT on " + date + "."
                ));
                snsClient.publish(PublishRequest.builder()
                        .topicArn(domainEventsTopicArn)
                        .message(payload)
                        .build());
            } catch (Exception ignored) {
                // Non-blocking notification publish
            }
        }
    }

    public record AttendanceRecordView(UUID enrollmentId, UUID studentId, String admissionNo,
                                       String studentName, String rollNumber, String status, String remarks) {}
    public record MarkEntry(@NotNull UUID enrollmentId, @NotBlank String status, String remarks) {}
    public record MarkAttendanceRequest(@NotNull UUID sectionId, @NotNull LocalDate sessionDate,
                                        @NotEmpty List<@Valid MarkEntry> entries) {}
    public record AttendanceSummaryResponse(UUID sessionId, int totalMarked, int presentCount, int absentCount) {}
    public record LeaveRequestDto(UUID id, UUID enrollmentId, String studentName,
                                  LocalDate startDate, LocalDate endDate, String reason, String status) {}
    public record CreateLeaveRequest(@NotNull UUID enrollmentId, @NotNull LocalDate startDate,
                                     @NotNull LocalDate endDate, @NotBlank String reason, String attachmentKey) {}
    public record LeaveDecisionRequest(@NotBlank String status) {}
    public record MyAttendanceDto(LocalDate sessionDate, String sectionName, String studentName, String status, String remarks) {}
}
