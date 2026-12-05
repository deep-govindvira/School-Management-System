package com.sms.gradebook;

import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.academic.SectionSubjectAllocation;
import com.sms.academic.SectionSubjectAllocationRepository;
import com.sms.academic.Subject;
import com.sms.academic.SubjectRepository;
import com.sms.academic.Term;
import com.sms.academic.TermRepository;
import com.sms.attendance.AttendanceRecord;
import com.sms.attendance.AttendanceRecordRepository;
import com.sms.attendance.LeaveRequestRepository;
import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentGuardianLinkRepository;
import com.sms.directory.StudentRepository;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.GetQueueUrlRequest;
import software.amazon.awssdk.services.sqs.model.SendMessageRequest;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class GradebookService {

    private static final Logger log = LoggerFactory.getLogger(GradebookService.class);

    private final AssessmentRepository assessmentRepository;
    private final AssessmentScoreRepository scoreRepository;
    private final ReportCardRepository reportCardRepository;
    private final TermRepository termRepository;
    private final SectionSubjectAllocationRepository allocationRepository;
    private final SectionRepository sectionRepository;
    private final SubjectRepository subjectRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final SqsClient sqsClient;
    private final S3Presigner s3Presigner;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sqs.report-cards-queue}")
    private String reportCardsQueueName;

    @Value("${sms.aws.s3.report-cards-bucket}")
    private String reportCardsBucket;

    public GradebookService(
            AssessmentRepository assessmentRepository,
            AssessmentScoreRepository scoreRepository,
            ReportCardRepository reportCardRepository,
            TermRepository termRepository,
            SectionSubjectAllocationRepository allocationRepository,
            SectionRepository sectionRepository,
            SubjectRepository subjectRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            AttendanceRecordRepository attendanceRecordRepository,
            LeaveRequestRepository leaveRequestRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            SqsClient sqsClient,
            S3Presigner s3Presigner,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.assessmentRepository = assessmentRepository;
        this.scoreRepository = scoreRepository;
        this.reportCardRepository = reportCardRepository;
        this.termRepository = termRepository;
        this.allocationRepository = allocationRepository;
        this.sectionRepository = sectionRepository;
        this.subjectRepository = subjectRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.sqsClient = sqsClient;
        this.s3Presigner = s3Presigner;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    public List<GradebookController.AssessmentDto> listAssessments() {
        Map<UUID, Term> terms = termRepository.findAll().stream().collect(Collectors.toMap(Term::getId, t -> t));
        Map<UUID, SectionSubjectAllocation> allocs = allocationRepository.findAll().stream()
                .collect(Collectors.toMap(SectionSubjectAllocation::getId, a -> a));
        Map<UUID, String> sectionNames = sectionRepository.findAll().stream().collect(Collectors.toMap(Section::getId, Section::getName));
        Map<UUID, String> subjectNames = subjectRepository.findAll().stream().collect(Collectors.toMap(Subject::getId, Subject::getName));

        return assessmentRepository.findAllByOrderByCreatedAtDesc().stream().map(a -> {
            Term t = terms.get(a.getTermId());
            SectionSubjectAllocation alloc = allocs.get(a.getSectionSubjectId());
            return new GradebookController.AssessmentDto(
                    a.getId(), a.getTermId(), t != null ? t.getName() : "",
                    a.getSectionSubjectId(),
                    alloc != null ? sectionNames.getOrDefault(alloc.getSectionId(), "") : "",
                    alloc != null ? subjectNames.getOrDefault(alloc.getSubjectId(), "") : "",
                    a.getTitle(), a.getAssessmentType(), a.getMaxMarks(), a.getWeightPct(), a.getDueDate()
            );
        }).toList();
    }

    @Transactional
    public GradebookController.AssessmentDto createAssessment(GradebookController.CreateAssessmentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        Assessment a = new Assessment();
        a.setId(UUID.randomUUID());
        a.setTenantId(tenantId);
        a.setTermId(req.termId());
        a.setSectionSubjectId(req.sectionSubjectId());
        a.setTitle(req.title());
        a.setAssessmentType(req.assessmentType());
        a.setMaxMarks(req.maxMarks());
        a.setWeightPct(req.weightPct());
        a.setDueDate(req.dueDate());
        assessmentRepository.save(a);

        return listAssessments().stream().filter(x -> x.id().equals(a.getId())).findFirst().orElseThrow();
    }

    public List<GradebookController.ScoreRowDto> getAssessmentScores(UUID assessmentId) {
        Assessment assessment = assessmentRepository.findById(assessmentId)
                .orElseThrow(() -> new DomainNotFoundException("Assessment not found"));
        SectionSubjectAllocation alloc = allocationRepository.findById(assessment.getSectionSubjectId())
                .orElseThrow(() -> new DomainNotFoundException("Section subject allocation not found"));

        List<Enrollment> enrollments = enrollmentRepository.findBySectionIdAndStatus(alloc.getSectionId(), "ENROLLED");
        Map<UUID, Student> students = studentRepository.findAllById(
                enrollments.stream().map(Enrollment::getStudentId).toList()
        ).stream().collect(Collectors.toMap(Student::getId, s -> s));
        Map<UUID, AssessmentScore> scoresByEnrollment = scoreRepository.findByAssessmentId(assessmentId).stream()
                .collect(Collectors.toMap(AssessmentScore::getEnrollmentId, s -> s));

        return enrollments.stream()
                .map(e -> {
                    Student st = students.get(e.getStudentId());
                    AssessmentScore sc = scoresByEnrollment.get(e.getId());
                    return new GradebookController.ScoreRowDto(
                            e.getId(),
                            st != null ? st.getAdmissionNo() : "",
                            st != null ? st.getFirstName() + " " + st.getLastName() : "",
                            sc != null ? sc.getMarksObtained() : null,
                            sc != null && sc.isAbsent(),
                            sc != null ? sc.getRemarks() : null
                    );
                })
                .sorted(Comparator.comparing(GradebookController.ScoreRowDto::studentName))
                .toList();
    }

    @Transactional
    public Map<String, Object> saveScoresBulk(UUID assessmentId, GradebookController.BulkScoreRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        Assessment assessment = assessmentRepository.findById(assessmentId)
                .orElseThrow(() -> new DomainNotFoundException("Assessment not found"));
        Term term = termRepository.findById(assessment.getTermId())
                .orElseThrow(() -> new DomainNotFoundException("Term not found"));
        if (term.isLocked()) {
            throw new DomainConflictException("Term is locked; marks cannot be modified");
        }

        for (GradebookController.ScoreEntry entry : req.scores()) {
            if (!entry.isAbsent() && entry.marksObtained() != null
                    && entry.marksObtained().compareTo(assessment.getMaxMarks()) > 0) {
                throw new DomainConflictException("Marks exceed maxMarks (" + assessment.getMaxMarks() + ")");
            }
            AssessmentScore sc = scoreRepository.findByAssessmentIdAndEnrollmentId(assessmentId, entry.enrollmentId())
                    .orElseGet(() -> {
                        AssessmentScore created = new AssessmentScore();
                        created.setId(UUID.randomUUID());
                        created.setTenantId(tenantId);
                        created.setAssessmentId(assessmentId);
                        created.setEnrollmentId(entry.enrollmentId());
                        return created;
                    });
            sc.setMarksObtained(entry.isAbsent() ? null : entry.marksObtained());
            sc.setAbsent(entry.isAbsent());
            sc.setRemarks(entry.remarks());
            sc.setUpdatedAt(OffsetDateTime.now());
            scoreRepository.save(sc);
        }

        tenantLookupService.recordAudit("SCORES_SAVED", "assessment", assessmentId.toString(),
                "{\"count\":" + req.scores().size() + "}");
        log.info("Saved {} assessment scores for assessment={}", req.scores().size(), assessmentId);
        return Map.of("savedCount", req.scores().size());
    }

    @Transactional
    public Map<String, Object> enqueueReportCards(UUID termId) {
        UUID tenantId = TenantContext.requireTenantId();
        List<Enrollment> enrollments = enrollmentRepository.findByStatus("ENROLLED");

        String queueUrl = sqsClient.getQueueUrl(GetQueueUrlRequest.builder()
                .queueName(reportCardsQueueName).build()).queueUrl();

        for (Enrollment enr : enrollments) {
            ReportCard rc = reportCardRepository.findByEnrollmentIdAndTermId(enr.getId(), termId)
                    .orElseGet(() -> {
                        ReportCard created = new ReportCard();
                        created.setId(UUID.randomUUID());
                        created.setTenantId(tenantId);
                        created.setEnrollmentId(enr.getId());
                        created.setTermId(termId);
                        return created;
                    });
            rc.setStatus("QUEUED");
            reportCardRepository.save(rc);

            String msg = objectMapper.writeValueAsString(Map.of(
                    "tenantId", tenantId.toString(),
                    "enrollmentId", enr.getId().toString(),
                    "termId", termId.toString()
            ));
            sqsClient.sendMessage(SendMessageRequest.builder()
                    .queueUrl(queueUrl)
                    .messageBody(msg)
                    .build());
        }

        tenantLookupService.recordAudit("REPORT_CARDS_QUEUED", "term", termId.toString(),
                "{\"count\":" + enrollments.size() + "}");
        log.info("Enqueued {} report cards onto SQS for term={}", enrollments.size(), termId);
        return Map.of("queuedCount", enrollments.size(), "status", "QUEUED");
    }

    public List<GradebookController.ReportCardDto> listReportCards() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));
        boolean studentOnly = actor != null && actor.hasRole("STUDENT") && !isStaff;
        boolean parentOnly = actor != null && actor.hasRole("PARENT") && !isStaff && !studentOnly;

        List<ReportCard> cards;
        if (studentOnly) {
            List<UUID> enrIds = studentRepository.findByUserId(actor.userId())
                    .map(s -> enrollmentRepository.findByStudentIdAndStatus(s.getId(), "ENROLLED")
                            .stream().map(Enrollment::getId).toList())
                    .orElse(List.of());
            cards = enrIds.isEmpty() ? List.of() : reportCardRepository.findByEnrollmentIdInOrderByCreatedAtDesc(enrIds);
        } else if (parentOnly) {
            List<UUID> childIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
            List<UUID> enrIds = childIds.isEmpty() ? List.of() :
                    enrollmentRepository.findByStudentIdInAndStatus(childIds, "ENROLLED")
                            .stream().map(Enrollment::getId).toList();
            cards = enrIds.isEmpty() ? List.of() : reportCardRepository.findByEnrollmentIdInOrderByCreatedAtDesc(enrIds);
        } else {
            cards = reportCardRepository.findAllByOrderByCreatedAtDesc();
        }

        Map<UUID, Enrollment> enrollments = enrollmentRepository.findAll().stream()
                .collect(Collectors.toMap(Enrollment::getId, e -> e));
        Map<UUID, Student> students = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getId, s -> s));
        Map<UUID, String> termNames = termRepository.findAll().stream()
                .collect(Collectors.toMap(Term::getId, Term::getName));

        return cards.stream().map(rc -> {
            Enrollment e = enrollments.get(rc.getEnrollmentId());
            Student s = e != null ? students.get(e.getStudentId()) : null;
            String studentName = s != null ? s.getFirstName() + " " + s.getLastName() : "";
            String downloadUrl = null;
            if (rc.getS3ObjectKey() != null && !rc.getS3ObjectKey().isBlank()) {
                downloadUrl = s3Presigner.presignGetObject(GetObjectPresignRequest.builder()
                        .signatureDuration(Duration.ofMinutes(15))
                        .getObjectRequest(GetObjectRequest.builder()
                                .bucket(reportCardsBucket)
                                .key(rc.getS3ObjectKey())
                                .build())
                        .build()).url().toString();
            }
            return new GradebookController.ReportCardDto(
                    rc.getId(), rc.getEnrollmentId(), studentName,
                    termNames.getOrDefault(rc.getTermId(), ""),
                    rc.getPercentage(), rc.getGpa(), rc.getLetterGrade(),
                    rc.getStatus(), downloadUrl, rc.getPublishedAt()
            );
        }).toList();
    }

    public List<GradebookController.StudentScoreDetailDto> listMyScores() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));

        List<UUID> studentIds;
        if (actor != null && actor.hasRole("STUDENT") && !isStaff) {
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
        Map<UUID, Assessment> assessments = assessmentRepository.findAll().stream()
                .collect(Collectors.toMap(Assessment::getId, a -> a));
        Map<UUID, SectionSubjectAllocation> allocs = allocationRepository.findAll().stream()
                .collect(Collectors.toMap(SectionSubjectAllocation::getId, a -> a));
        Map<UUID, String> subjectNames = subjectRepository.findAll().stream()
                .collect(Collectors.toMap(Subject::getId, Subject::getName));

        return scoreRepository.findByEnrollmentIdIn(enrollments.stream().map(Enrollment::getId).toList()).stream()
                .map(sc -> {
                    Enrollment e = enrollmentMap.get(sc.getEnrollmentId());
                    Student st = e != null ? students.get(e.getStudentId()) : null;
                    Assessment a = assessments.get(sc.getAssessmentId());
                    SectionSubjectAllocation alloc = a != null ? allocs.get(a.getSectionSubjectId()) : null;
                    return new GradebookController.StudentScoreDetailDto(
                            st != null ? st.getFirstName() + " " + st.getLastName() : "",
                            alloc != null ? subjectNames.getOrDefault(alloc.getSubjectId(), "") : "",
                            a != null ? a.getTitle() : "",
                            a != null ? a.getAssessmentType() : "",
                            sc.getMarksObtained(),
                            a != null ? a.getMaxMarks() : BigDecimal.ZERO,
                            sc.isAbsent()
                    );
                })
                .toList();
    }

    public List<GradebookController.StudentPerformanceDto> getStudentPerformance(UUID sectionId) {
        List<Enrollment> enrollments = sectionId != null
                ? enrollmentRepository.findBySectionIdAndStatus(sectionId, "ENROLLED")
                : enrollmentRepository.findByStatus("ENROLLED");

        Map<UUID, Student> students = studentRepository.findAll().stream().collect(Collectors.toMap(Student::getId, s -> s));
        Map<UUID, String> sectionNames = sectionRepository.findAll().stream().collect(Collectors.toMap(Section::getId, Section::getName));
        Map<UUID, List<AttendanceRecord>> recordsByEnr = attendanceRecordRepository.findAll().stream()
                .collect(Collectors.groupingBy(AttendanceRecord::getEnrollmentId));
        Map<UUID, List<AssessmentScore>> scoresByEnr = scoreRepository.findAll().stream()
                .collect(Collectors.groupingBy(AssessmentScore::getEnrollmentId));
        Map<UUID, Assessment> assessments = assessmentRepository.findAll().stream()
                .collect(Collectors.toMap(Assessment::getId, a -> a));

        return enrollments.stream()
                .map(e -> {
                    Student s = students.get(e.getStudentId());
                    List<AttendanceRecord> recs = recordsByEnr.getOrDefault(e.getId(), List.of());
                    long present = recs.stream().filter(r -> "PRESENT".equals(r.getStatus())).count();
                    BigDecimal attPct = recs.isEmpty() ? BigDecimal.ZERO :
                            BigDecimal.valueOf(present * 100.0 / recs.size()).setScale(1, RoundingMode.HALF_UP);

                    List<AssessmentScore> scs = scoresByEnr.getOrDefault(e.getId(), List.of()).stream()
                            .filter(sc -> !sc.isAbsent() && sc.getMarksObtained() != null)
                            .toList();
                    BigDecimal totalMarks = BigDecimal.ZERO;
                    BigDecimal totalMax = BigDecimal.ZERO;
                    for (AssessmentScore sc : scs) {
                        Assessment a = assessments.get(sc.getAssessmentId());
                        if (a != null) {
                            totalMarks = totalMarks.add(sc.getMarksObtained());
                            totalMax = totalMax.add(a.getMaxMarks());
                        }
                    }
                    BigDecimal avgScorePct = totalMax.compareTo(BigDecimal.ZERO) > 0
                            ? totalMarks.multiply(BigDecimal.valueOf(100)).divide(totalMax, 1, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;

                    return new GradebookController.StudentPerformanceDto(
                            e.getId(),
                            s != null ? s.getAdmissionNo() : "",
                            s != null ? s.getFirstName() + " " + s.getLastName() : "",
                            sectionNames.getOrDefault(e.getSectionId(), ""),
                            attPct,
                            avgScorePct
                    );
                })
                .sorted(Comparator.comparing(GradebookController.StudentPerformanceDto::sectionName)
                        .thenComparing(GradebookController.StudentPerformanceDto::studentName))
                .toList();
    }

    public GradebookController.SchoolSummaryReportDto getSchoolSummaryReport() {
        int totalStudents = (int) studentRepository.countByStatus("ACTIVE");
        int totalTeachers = (int) userRoleAssignmentRepository.countDistinctUsersByRoleCode("TEACHER");
        int pendingLeaves = (int) leaveRequestRepository.countByStatus("PENDING");

        List<AttendanceRecord> recs = attendanceRecordRepository.findAll();
        long present = recs.stream().filter(r -> "PRESENT".equals(r.getStatus())).count();
        BigDecimal avgAttendance = recs.isEmpty() ? BigDecimal.ZERO :
                BigDecimal.valueOf(present * 100.0 / recs.size()).setScale(1, RoundingMode.HALF_UP);

        Map<UUID, Assessment> assessments = assessmentRepository.findAll().stream()
                .collect(Collectors.toMap(Assessment::getId, a -> a));
        BigDecimal totalMarks = BigDecimal.ZERO;
        BigDecimal totalMax = BigDecimal.ZERO;
        for (AssessmentScore sc : scoreRepository.findAll()) {
            if (!sc.isAbsent() && sc.getMarksObtained() != null) {
                Assessment a = assessments.get(sc.getAssessmentId());
                if (a != null) {
                    totalMarks = totalMarks.add(sc.getMarksObtained());
                    totalMax = totalMax.add(a.getMaxMarks());
                }
            }
        }
        BigDecimal avgMarks = totalMax.compareTo(BigDecimal.ZERO) > 0
                ? totalMarks.multiply(BigDecimal.valueOf(100)).divide(totalMax, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return new GradebookController.SchoolSummaryReportDto(
                totalStudents, totalTeachers, pendingLeaves, avgAttendance, avgMarks);
    }
}
