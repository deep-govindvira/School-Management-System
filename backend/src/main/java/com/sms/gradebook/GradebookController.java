package com.sms.gradebook;

import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.GetQueueUrlRequest;
import software.amazon.awssdk.services.sqs.model.SendMessageRequest;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/gradebook")
public class GradebookController {

    private final JdbcTemplate jdbcTemplate;
    private final SqsClient sqsClient;
    private final S3Presigner s3Presigner;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sqs.report-cards-queue}")
    private String reportCardsQueueName;

    @Value("${sms.aws.s3.report-cards-bucket}")
    private String reportCardsBucket;

    public GradebookController(
            JdbcTemplate jdbcTemplate,
            SqsClient sqsClient,
            S3Presigner s3Presigner,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.sqsClient = sqsClient;
        this.s3Presigner = s3Presigner;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/assessments")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<AssessmentDto> listAssessments() {
        return jdbcTemplate.query(
                """
                SELECT a.id, a.term_id, t.name AS term_name, a.section_subject_id,
                       sec.name AS section_name, sub.name AS subject_name,
                       a.title, a.assessment_type, a.max_marks, a.weight_pct, a.due_date
                FROM assessments a
                JOIN terms t ON t.id = a.term_id
                JOIN section_subject_allocations ssa ON ssa.id = a.section_subject_id
                JOIN sections sec ON sec.id = ssa.section_id
                JOIN subjects sub ON sub.id = ssa.subject_id
                ORDER BY a.created_at DESC
                """,
                (rs, rowNum) -> new AssessmentDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("term_id")),
                        rs.getString("term_name"),
                        UUID.fromString(rs.getString("section_subject_id")),
                        rs.getString("section_name"),
                        rs.getString("subject_name"),
                        rs.getString("title"),
                        rs.getString("assessment_type"),
                        rs.getBigDecimal("max_marks"),
                        rs.getBigDecimal("weight_pct"),
                        rs.getObject("due_date", LocalDate.class)
                )
        );
    }

    @PostMapping("/assessments")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE')")
    @Transactional
    public AssessmentDto createAssessment(@Valid @RequestBody CreateAssessmentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO assessments (id, tenant_id, term_id, section_subject_id, title, assessment_type, max_marks, weight_pct, due_date)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.termId(), req.sectionSubjectId(), req.title(),
                req.assessmentType(), req.maxMarks(), req.weightPct(), req.dueDate()
        );
        return listAssessments().stream().filter(a -> a.id().equals(id)).findFirst().orElseThrow();
    }

    @GetMapping("/assessments/{assessmentId}/scores")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<ScoreRowDto> getAssessmentScores(@PathVariable UUID assessmentId) {
        return jdbcTemplate.query(
                """
                SELECT e.id AS enrollment_id, s.admission_no,
                       s.first_name || ' ' || s.last_name AS student_name,
                       sc.marks_obtained, COALESCE(sc.is_absent, FALSE) AS is_absent, sc.remarks
                FROM assessments a
                JOIN section_subject_allocations ssa ON ssa.id = a.section_subject_id
                JOIN enrollments e ON e.section_id = ssa.section_id AND e.status = 'ENROLLED'
                JOIN students s ON s.id = e.student_id
                LEFT JOIN assessment_scores sc ON sc.assessment_id = a.id AND sc.enrollment_id = e.id
                WHERE a.id = ?
                ORDER BY e.roll_number, s.first_name
                """,
                (rs, rowNum) -> new ScoreRowDto(
                        UUID.fromString(rs.getString("enrollment_id")),
                        rs.getString("admission_no"),
                        rs.getString("student_name"),
                        rs.getBigDecimal("marks_obtained"),
                        rs.getBoolean("is_absent"),
                        rs.getString("remarks")
                ),
                assessmentId
        );
    }

    @PutMapping("/assessments/{assessmentId}/scores/bulk")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE')")
    @Transactional
    public Map<String, Object> saveScoresBulk(
            @PathVariable UUID assessmentId,
            @Valid @RequestBody BulkScoreRequest req) {
        UUID tenantId = TenantContext.requireTenantId();

        List<Map<String, Object>> meta = jdbcTemplate.queryForList(
                """
                SELECT a.max_marks, t.is_locked
                FROM assessments a
                JOIN terms t ON t.id = a.term_id
                WHERE a.id = ?
                """,
                assessmentId
        );
        if (meta.isEmpty()) {
            throw new DomainNotFoundException("Assessment not found");
        }
        if (Boolean.TRUE.equals(meta.getFirst().get("is_locked"))) {
            throw new DomainConflictException("Term is locked; marks cannot be modified");
        }
        BigDecimal maxMarks = (BigDecimal) meta.getFirst().get("max_marks");

        for (ScoreEntry entry : req.scores()) {
            if (!entry.isAbsent() && entry.marksObtained() != null
                    && entry.marksObtained().compareTo(maxMarks) > 0) {
                throw new DomainConflictException("Marks exceed maxMarks (" + maxMarks + ")");
            }
            jdbcTemplate.update(
                    """
                    INSERT INTO assessment_scores (id, tenant_id, assessment_id, enrollment_id, marks_obtained, is_absent, remarks)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (tenant_id, assessment_id, enrollment_id)
                    DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained,
                                  is_absent = EXCLUDED.is_absent,
                                  remarks = EXCLUDED.remarks,
                                  version = assessment_scores.version + 1,
                                  updated_at = NOW()
                    """,
                    UUID.randomUUID(), tenantId, assessmentId, entry.enrollmentId(),
                    entry.isAbsent() ? null : entry.marksObtained(), entry.isAbsent(), entry.remarks()
            );
        }

        tenantLookupService.recordAudit("SCORES_SAVED", "assessment", assessmentId.toString(),
                "{\"count\":" + req.scores().size() + "}");
        return Map.of("savedCount", req.scores().size());
    }

    @PostMapping("/terms/{termId}/report-cards/generate")
    @PreAuthorize("hasAuthority('GRADEBOOK_PUBLISH')")
    @Transactional
    public Map<String, Object> enqueueReportCards(@PathVariable UUID termId) {
        UUID tenantId = TenantContext.requireTenantId();
        List<UUID> enrollmentIds = jdbcTemplate.queryForList(
                "SELECT id FROM enrollments WHERE status = 'ENROLLED'", UUID.class);

        String queueUrl = sqsClient.getQueueUrl(GetQueueUrlRequest.builder()
                .queueName(reportCardsQueueName).build()).queueUrl();

        for (UUID enrollmentId : enrollmentIds) {
            jdbcTemplate.update(
                    """
                    INSERT INTO report_cards (id, tenant_id, enrollment_id, term_id, status)
                    VALUES (?, ?, ?, ?, 'QUEUED')
                    ON CONFLICT (tenant_id, enrollment_id, term_id)
                    DO UPDATE SET status = 'QUEUED'
                    """,
                    UUID.randomUUID(), tenantId, enrollmentId, termId
            );
            String msg = objectMapper.writeValueAsString(Map.of(
                    "tenantId", tenantId.toString(),
                    "enrollmentId", enrollmentId.toString(),
                    "termId", termId.toString()
            ));
            sqsClient.sendMessage(SendMessageRequest.builder()
                    .queueUrl(queueUrl)
                    .messageBody(msg)
                    .build());
        }

        tenantLookupService.recordAudit("REPORT_CARDS_QUEUED", "term", termId.toString(),
                "{\"count\":" + enrollmentIds.size() + "}");
        return Map.of("queuedCount", enrollmentIds.size(), "status", "QUEUED");
    }

    @GetMapping("/report-cards")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<ReportCardDto> listReportCards() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));
        boolean studentOnly = actor != null && actor.hasRole("STUDENT") && !isStaff;
        boolean parentOnly = actor != null && actor.hasRole("PARENT") && !isStaff && !studentOnly;

        if (studentOnly) {
            return jdbcTemplate.query(
                    """
                    SELECT rc.id, rc.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                           t.name AS term_name, rc.percentage, rc.gpa, rc.letter_grade, rc.status,
                           rc.s3_object_key, rc.published_at
                    FROM report_cards rc
                    JOIN enrollments e ON e.id = rc.enrollment_id
                    JOIN students s ON s.id = e.student_id
                    JOIN terms t ON t.id = rc.term_id
                    WHERE s.user_id = ?
                    ORDER BY rc.created_at DESC
                    """,
                    this::mapReportCard, actor.userId());
        }

        String sql = parentOnly
                ? """
                  SELECT rc.id, rc.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                         t.name AS term_name, rc.percentage, rc.gpa, rc.letter_grade, rc.status,
                         rc.s3_object_key, rc.published_at
                  FROM report_cards rc
                  JOIN enrollments e ON e.id = rc.enrollment_id
                  JOIN students s ON s.id = e.student_id
                  JOIN student_guardian_links sgl ON sgl.student_id = s.id
                  JOIN guardians g ON g.id = sgl.guardian_id
                  JOIN terms t ON t.id = rc.term_id
                  WHERE g.user_id = ?
                  ORDER BY rc.created_at DESC
                  """
                : """
                  SELECT rc.id, rc.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                         t.name AS term_name, rc.percentage, rc.gpa, rc.letter_grade, rc.status,
                         rc.s3_object_key, rc.published_at
                  FROM report_cards rc
                  JOIN enrollments e ON e.id = rc.enrollment_id
                  JOIN students s ON s.id = e.student_id
                  JOIN terms t ON t.id = rc.term_id
                  ORDER BY rc.created_at DESC
                  """;

        return parentOnly
                ? jdbcTemplate.query(sql, this::mapReportCard, actor.userId())
                : jdbcTemplate.query(sql, this::mapReportCard);
    }

    @GetMapping("/my-scores")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<StudentScoreDetailDto> listMyScores() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));
        if (actor != null && actor.hasRole("STUDENT") && !isStaff) {
            return jdbcTemplate.query(
                    """
                    SELECT s.first_name || ' ' || s.last_name AS student_name,
                           sub.name AS subject_name, a.title AS assessment_title,
                           a.assessment_type, sc.marks_obtained, a.max_marks, sc.is_absent
                    FROM assessment_scores sc
                    JOIN assessments a ON a.id = sc.assessment_id
                    JOIN section_subject_allocations ssa ON ssa.id = a.section_subject_id
                    JOIN subjects sub ON sub.id = ssa.subject_id
                    JOIN enrollments e ON e.id = sc.enrollment_id
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ?
                    ORDER BY a.created_at DESC
                    """,
                    this::mapMyScore, actor.userId()
            );
        }
        return jdbcTemplate.query(
                """
                SELECT s.first_name || ' ' || s.last_name AS student_name,
                       sub.name AS subject_name, a.title AS assessment_title,
                       a.assessment_type, sc.marks_obtained, a.max_marks, sc.is_absent
                FROM assessment_scores sc
                JOIN assessments a ON a.id = sc.assessment_id
                JOIN section_subject_allocations ssa ON ssa.id = a.section_subject_id
                JOIN subjects sub ON sub.id = ssa.subject_id
                JOIN enrollments e ON e.id = sc.enrollment_id
                JOIN students s ON s.id = e.student_id
                JOIN student_guardian_links sgl ON sgl.student_id = s.id
                JOIN guardians g ON g.id = sgl.guardian_id
                WHERE g.user_id = ?
                ORDER BY a.created_at DESC
                """,
                this::mapMyScore, actor.userId()
        );
    }

    @GetMapping("/performance")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE') or hasAuthority('SCHOOL_REPORTS_READ')")
    public List<StudentPerformanceDto> getStudentPerformance(@RequestParam(required = false) UUID sectionId) {
        String filter = sectionId != null ? "AND e.section_id = ?" : "";
        String sql = """
                SELECT e.id AS enrollment_id, s.admission_no,
                       s.first_name || ' ' || s.last_name AS student_name,
                       sec.name AS section_name,
                       COALESCE(ROUND(100.0 * SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END) / NULLIF(COUNT(DISTINCT ar.id), 0), 1), 0) AS attendance_pct,
                       COALESCE(ROUND(100.0 * SUM(sc.marks_obtained) / NULLIF(SUM(CASE WHEN sc.id IS NOT NULL AND NOT sc.is_absent THEN a.max_marks ELSE 0 END), 0), 1), 0) AS avg_score_pct
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN sections sec ON sec.id = e.section_id
                LEFT JOIN attendance_records ar ON ar.enrollment_id = e.id
                LEFT JOIN assessment_scores sc ON sc.enrollment_id = e.id
                LEFT JOIN assessments a ON a.id = sc.assessment_id
                WHERE e.status = 'ENROLLED' %s
                GROUP BY e.id, s.admission_no, s.first_name, s.last_name, sec.name
                ORDER BY sec.name, s.first_name
                """.formatted(filter);
        return sectionId != null
                ? jdbcTemplate.query(sql, this::mapPerformance, sectionId)
                : jdbcTemplate.query(sql, this::mapPerformance);
    }

    @GetMapping("/school-summary")
    @PreAuthorize("hasAuthority('SCHOOL_REPORTS_READ')")
    public SchoolSummaryReportDto getSchoolSummaryReport() {
        Integer totalStudents = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM students WHERE status = 'ACTIVE'", Integer.class);
        Integer totalTeachers = jdbcTemplate.queryForObject(
                "SELECT COUNT(DISTINCT ura.user_id) FROM user_role_assignments ura JOIN roles r ON r.id = ura.role_id WHERE r.code = 'TEACHER'",
                Integer.class);
        Integer pendingLeaves = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM leave_requests WHERE status = 'PENDING'", Integer.class);
        BigDecimal avgAttendance = jdbcTemplate.queryForObject(
                "SELECT COALESCE(ROUND(100.0 * SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1), 0) FROM attendance_records",
                BigDecimal.class);
        BigDecimal avgMarks = jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(ROUND(100.0 * SUM(sc.marks_obtained) / NULLIF(SUM(a.max_marks), 0), 1), 0)
                FROM assessment_scores sc JOIN assessments a ON a.id = sc.assessment_id
                WHERE NOT sc.is_absent
                """,
                BigDecimal.class);
        return new SchoolSummaryReportDto(
                totalStudents != null ? totalStudents : 0,
                totalTeachers != null ? totalTeachers : 0,
                pendingLeaves != null ? pendingLeaves : 0,
                avgAttendance != null ? avgAttendance : BigDecimal.ZERO,
                avgMarks != null ? avgMarks : BigDecimal.ZERO
        );
    }

    private StudentScoreDetailDto mapMyScore(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new StudentScoreDetailDto(
                rs.getString("student_name"),
                rs.getString("subject_name"),
                rs.getString("assessment_title"),
                rs.getString("assessment_type"),
                rs.getBigDecimal("marks_obtained"),
                rs.getBigDecimal("max_marks"),
                rs.getBoolean("is_absent")
        );
    }

    private StudentPerformanceDto mapPerformance(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new StudentPerformanceDto(
                UUID.fromString(rs.getString("enrollment_id")),
                rs.getString("admission_no"),
                rs.getString("student_name"),
                rs.getString("section_name"),
                rs.getBigDecimal("attendance_pct"),
                rs.getBigDecimal("avg_score_pct")
        );
    }

    private ReportCardDto mapReportCard(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        String key = rs.getString("s3_object_key");
        String downloadUrl = null;
        if (key != null && !key.isBlank()) {
            downloadUrl = s3Presigner.presignGetObject(GetObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofMinutes(15))
                    .getObjectRequest(GetObjectRequest.builder()
                            .bucket(reportCardsBucket)
                            .key(key)
                            .build())
                    .build()).url().toString();
        }
        return new ReportCardDto(
                UUID.fromString(rs.getString("id")),
                UUID.fromString(rs.getString("enrollment_id")),
                rs.getString("student_name"),
                rs.getString("term_name"),
                rs.getBigDecimal("percentage"),
                rs.getBigDecimal("gpa"),
                rs.getString("letter_grade"),
                rs.getString("status"),
                downloadUrl,
                rs.getObject("published_at", OffsetDateTime.class)
        );
    }

    public record AssessmentDto(UUID id, UUID termId, String termName, UUID sectionSubjectId,
                                String sectionName, String subjectName, String title,
                                String assessmentType, BigDecimal maxMarks, BigDecimal weightPct, LocalDate dueDate) {}
    public record CreateAssessmentRequest(@NotNull UUID termId, @NotNull UUID sectionSubjectId,
                                          @NotBlank String title, @NotBlank String assessmentType,
                                          @NotNull BigDecimal maxMarks, @NotNull BigDecimal weightPct, LocalDate dueDate) {}
    public record ScoreRowDto(UUID enrollmentId, String admissionNo, String studentName,
                              BigDecimal marksObtained, boolean isAbsent, String remarks) {}
    public record ScoreEntry(@NotNull UUID enrollmentId, BigDecimal marksObtained, boolean isAbsent, String remarks) {}
    public record BulkScoreRequest(@NotEmpty List<@Valid ScoreEntry> scores) {}
    public record ReportCardDto(UUID id, UUID enrollmentId, String studentName, String termName,
                                BigDecimal percentage, BigDecimal gpa, String letterGrade,
                                String status, String downloadUrl, OffsetDateTime publishedAt) {}
    public record StudentScoreDetailDto(String studentName, String subjectName, String assessmentTitle,
                                        String assessmentType, BigDecimal marksObtained, BigDecimal maxMarks, boolean isAbsent) {}
    public record StudentPerformanceDto(UUID enrollmentId, String admissionNo, String studentName,
                                        String sectionName, BigDecimal attendancePct, BigDecimal avgScorePct) {}
    public record SchoolSummaryReportDto(int totalStudents, int totalTeachers, int pendingLeaveApprovals,
                                         BigDecimal overallAttendancePct, BigDecimal overallMarksPct) {}
}
