package com.sms.gradebook;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/gradebook")
public class GradebookController {

    private final GradebookService gradebookService;

    public GradebookController(GradebookService gradebookService) {
        this.gradebookService = gradebookService;
    }

    @GetMapping("/assessments")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<AssessmentDto> listAssessments() {
        return gradebookService.listAssessments();
    }

    @PostMapping("/assessments")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE')")
    public AssessmentDto createAssessment(@Valid @RequestBody CreateAssessmentRequest req) {
        return gradebookService.createAssessment(req);
    }

    @GetMapping("/assessments/{assessmentId}/scores")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<ScoreRowDto> getAssessmentScores(@PathVariable UUID assessmentId) {
        return gradebookService.getAssessmentScores(assessmentId);
    }

    @PutMapping("/assessments/{assessmentId}/scores/bulk")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE')")
    public Map<String, Object> saveScoresBulk(
            @PathVariable UUID assessmentId,
            @Valid @RequestBody BulkScoreRequest req) {
        return gradebookService.saveScoresBulk(assessmentId, req);
    }

    @PostMapping("/terms/{termId}/report-cards/generate")
    @PreAuthorize("hasAuthority('GRADEBOOK_PUBLISH')")
    public Map<String, Object> enqueueReportCards(@PathVariable UUID termId) {
        return gradebookService.enqueueReportCards(termId);
    }

    @GetMapping("/report-cards")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<ReportCardDto> listReportCards() {
        return gradebookService.listReportCards();
    }

    @GetMapping("/my-scores")
    @PreAuthorize("hasAuthority('GRADEBOOK_READ')")
    public List<StudentScoreDetailDto> listMyScores() {
        return gradebookService.listMyScores();
    }

    @GetMapping("/performance")
    @PreAuthorize("hasAuthority('GRADEBOOK_WRITE') or hasAuthority('SCHOOL_REPORTS_READ')")
    public List<StudentPerformanceDto> getStudentPerformance(@RequestParam(required = false) UUID sectionId) {
        return gradebookService.getStudentPerformance(sectionId);
    }

    @GetMapping("/school-summary")
    @PreAuthorize("hasAuthority('SCHOOL_REPORTS_READ')")
    public SchoolSummaryReportDto getSchoolSummaryReport() {
        return gradebookService.getSchoolSummaryReport();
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
