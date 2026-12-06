package com.sms.exams;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/exams")
public class ExamController {

    private final ExamService examService;

    public ExamController(ExamService examService) {
        this.examService = examService;
    }

    @GetMapping("/sheet")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public MarksSheetOverview getSheet(
            @RequestParam(required = false) UUID classId,
            @RequestParam(required = false) String examName,
            @RequestParam(required = false) String subjectName) {
        return examService.getMarksSheet(classId, examName, subjectName);
    }

    @PutMapping("/sheet")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public SaveMarksResult saveSheet(@Valid @RequestBody SaveMarksSheetRequest req) {
        return examService.saveMarksSheet(req);
    }

    @GetMapping("/report-card")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public ReportCardOverview getReportCards(
            @RequestParam(required = false) UUID classId,
            @RequestParam(required = false) String examName) {
        return examService.getReportCards(classId, examName);
    }

    @DeleteMapping("/{markId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public void deleteMark(@PathVariable UUID markId) {
        examService.deleteMark(markId);
    }

    public record MarkEntryInput(@NotNull UUID enrollmentId, BigDecimal marksObtained, String remarks) {}

    public record SaveMarksSheetRequest(
            @NotNull UUID classId,
            @NotBlank String examName,
            @NotBlank String subjectName,
            @NotNull BigDecimal maxMarks,
            @NotEmpty List<@Valid MarkEntryInput> entries
    ) {}

    public record SaveMarksResult(int savedCount) {}

    public record ClassOption(UUID id, String label) {}

    public record StudentMarkRow(
            UUID enrollmentId,
            String rollNumber,
            String studentName,
            String studentEmail,
            UUID markId,
            BigDecimal marksObtained,
            String remarks
    ) {}

    public record MarksSheetOverview(
            UUID selectedClassId,
            String examName,
            String subjectName,
            BigDecimal maxMarks,
            List<StudentMarkRow> students,
            List<ClassOption> classes,
            List<String> knownExams
    ) {}

    public record MarkItemSummary(
            UUID id,
            UUID classId,
            String className,
            UUID enrollmentId,
            String rollNumber,
            String studentName,
            String examName,
            String subjectName,
            BigDecimal marksObtained,
            BigDecimal maxMarks,
            double pct,
            String grade,
            String remarks
    ) {}

    public record StudentExamSummary(
            UUID enrollmentId,
            String studentName,
            String rollNumber,
            String className,
            String examName,
            int subjectCount,
            BigDecimal totalObtained,
            BigDecimal totalMax,
            double overallPct,
            String overallGrade
    ) {}

    public record ReportCardOverview(
            List<MarkItemSummary> items,
            List<StudentExamSummary> studentSummaries,
            List<ClassOption> classes,
            List<String> examNames
    ) {}
}
