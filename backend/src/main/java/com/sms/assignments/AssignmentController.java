package com.sms.assignments;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/assignments")
public class AssignmentController {

    private final AssignmentService assignmentService;

    public AssignmentController(AssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public AssignmentsOverview list(@RequestParam(required = false) UUID classId) {
        return assignmentService.listAssignments(classId);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public AssignmentSummary create(@Valid @RequestBody CreateAssignmentRequest req) {
        return assignmentService.createAssignment(req);
    }

    @DeleteMapping("/{assignmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public void delete(@PathVariable UUID assignmentId) {
        assignmentService.deleteAssignment(assignmentId);
    }

    public record CreateAssignmentRequest(
            @NotNull UUID classId,
            @NotBlank String subjectName,
            @NotBlank String title,
            String description,
            @NotNull LocalDate dueDate
    ) {}

    public record ClassOption(UUID id, String label) {}

    public record AssignmentSummary(
            UUID id,
            UUID classId,
            String className,
            String subjectName,
            String title,
            String description,
            LocalDate dueDate,
            String assignedByName,
            boolean createdByMe
    ) {}

    public record AssignmentsOverview(
            List<AssignmentSummary> assignments,
            List<ClassOption> classes
    ) {}
}
