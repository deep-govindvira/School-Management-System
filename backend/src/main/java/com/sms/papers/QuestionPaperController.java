package com.sms.papers;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/question-papers")
public class QuestionPaperController {

    private final QuestionPaperService service;

    public QuestionPaperController(QuestionPaperService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public PapersOverview list(@RequestParam(required = false) UUID classId) {
        return service.listOverview(classId);
    }

    @GetMapping("/{paperId}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public PaperDetail getDetail(@PathVariable UUID paperId) {
        return service.getPaperDetail(paperId);
    }

    @PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail generateFromUpload(
            @RequestParam UUID classId,
            @RequestParam String subjectName,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String instructions,
            @RequestParam(defaultValue = "8") int questionCount,
            @RequestParam(defaultValue = "MCQ,TRUE_FALSE,SHORT_ANSWER") String questionTypes,
            @RequestParam(defaultValue = "MIXED") String difficulty,
            @RequestParam(defaultValue = "30") int durationMinutes,
            @RequestParam(required = false) String focusPrompt,
            @RequestParam("file") MultipartFile file) {
        return service.generateFromUpload(
                classId, subjectName, title, instructions, questionCount, questionTypes, difficulty, durationMinutes, focusPrompt, file);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail createManual(@Valid @RequestBody CreatePaperRequest req) {
        return service.createManualPaper(req);
    }

    @PutMapping("/{paperId}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail updatePaper(@PathVariable UUID paperId, @RequestBody UpdatePaperRequest req) {
        return service.updatePaper(paperId, req);
    }

    @PostMapping("/{paperId}/publish")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail publishPaper(@PathVariable UUID paperId, @RequestParam(defaultValue = "true") boolean publish) {
        return service.publishPaper(paperId, publish);
    }

    @DeleteMapping("/{paperId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public void deletePaper(@PathVariable UUID paperId) {
        service.deletePaper(paperId);
    }

    @PostMapping("/{paperId}/items")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail addItem(@PathVariable UUID paperId, @Valid @RequestBody UpsertItemRequest req) {
        return service.upsertItem(paperId, null, req);
    }

    @PutMapping("/{paperId}/items/{itemId}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail updateItem(
            @PathVariable UUID paperId,
            @PathVariable UUID itemId,
            @Valid @RequestBody UpsertItemRequest req) {
        return service.upsertItem(paperId, itemId, req);
    }

    @PostMapping("/{paperId}/approve-all")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail approveAll(@PathVariable UUID paperId, @RequestParam(defaultValue = "true") boolean approved) {
        return service.approveAllItems(paperId, approved);
    }

    @DeleteMapping("/{paperId}/items/{itemId}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public PaperDetail deleteItem(@PathVariable UUID paperId, @PathVariable UUID itemId) {
        return service.deleteItem(paperId, itemId);
    }

    @PostMapping("/{paperId}/submit")
    @PreAuthorize("hasRole('STUDENT')")
    public SubmissionDetail submitQuiz(@PathVariable UUID paperId, @Valid @RequestBody SubmitQuizRequest req) {
        return service.submitQuiz(paperId, req);
    }

    @GetMapping("/{paperId}/submissions")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public List<SubmissionDetail> listSubmissions(@PathVariable UUID paperId) {
        return service.listSubmissions(paperId);
    }

    @PutMapping("/submissions/{submissionId}/grade")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public SubmissionDetail gradeSubmission(
            @PathVariable UUID submissionId,
            @Valid @RequestBody GradeSubmissionRequest req) {
        return service.gradeSubmission(submissionId, req);
    }

    public record ClassOption(UUID id, String label) {}

    public record PaperSummary(
            UUID id,
            UUID classId,
            String className,
            String subjectName,
            String title,
            String instructions,
            String sourceFileName,
            int durationMinutes,
            int totalMarks,
            String status,
            boolean quizEnabled,
            boolean showAnswersToStudents,
            int itemCount,
            int approvedCount,
            int submissionCount,
            UUID mySubmissionId,
            BigDecimal myScore,
            Integer myMaxScore,
            String mySubmissionStatus,
            String createdByName,
            Instant publishedAt,
            Instant createdAt
    ) {}

    public record PapersOverview(
            boolean geminiConfigured,
            List<ClassOption> classes,
            List<PaperSummary> papers
    ) {}

    public record PaperItemDto(
            UUID id,
            int sortOrder,
            String questionType,
            String difficulty,
            int marks,
            String questionText,
            List<String> options,
            String answerKey,
            String explanation,
            boolean approved
    ) {}

    public record SubmissionAnswerDto(
            UUID itemId,
            String questionText,
            String questionType,
            int maxMarks,
            String studentAnswer,
            BigDecimal marksAwarded,
            Boolean isCorrect,
            String teacherFeedback,
            String answerKey
    ) {}

    public record SubmissionDetail(
            UUID id,
            UUID paperId,
            UUID enrollmentId,
            String studentName,
            String rollNumber,
            BigDecimal totalScore,
            int maxScore,
            String status,
            Instant submittedAt,
            Instant gradedAt,
            List<SubmissionAnswerDto> answers
    ) {}

    public record PaperDetail(
            UUID id,
            UUID classId,
            String className,
            String subjectName,
            String title,
            String instructions,
            String sourceFileName,
            int durationMinutes,
            int totalMarks,
            String status,
            boolean quizEnabled,
            boolean showAnswersToStudents,
            List<PaperItemDto> items,
            SubmissionDetail mySubmission
    ) {}

    public record CreatePaperRequest(
            @NotNull UUID classId,
            @NotBlank String subjectName,
            @NotBlank String title,
            String instructions,
            Integer durationMinutes
    ) {}

    public record UpdatePaperRequest(
            String title,
            String subjectName,
            String instructions,
            Integer durationMinutes,
            Boolean quizEnabled,
            Boolean showAnswersToStudents
    ) {}

    public record UpsertItemRequest(
            @NotBlank String questionType,
            String difficulty,
            Integer marks,
            @NotBlank String questionText,
            List<String> options,
            @NotBlank String answerKey,
            String explanation,
            Integer sortOrder,
            Boolean approved
    ) {}

    public record SubmitQuizRequest(@NotNull Map<UUID, String> answers) {}

    public record AnswerGradeInput(@NotNull UUID itemId, BigDecimal marksAwarded, String teacherFeedback) {}

    public record GradeSubmissionRequest(@NotNull List<AnswerGradeInput> grades) {}
}
