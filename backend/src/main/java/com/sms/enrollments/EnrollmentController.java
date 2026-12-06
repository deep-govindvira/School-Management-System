package com.sms.enrollments;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/enrollments")
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    public EnrollmentController(EnrollmentService enrollmentService) {
        this.enrollmentService = enrollmentService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public EnrollmentsOverview listEnrollments() {
        return enrollmentService.listOverview();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public EnrollmentSummary enrollStudent(@Valid @RequestBody CreateEnrollmentRequest req) {
        return enrollmentService.enrollStudent(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public EnrollmentSummary updateEnrollment(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateEnrollmentRequest req) {
        return enrollmentService.updateEnrollment(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void removeEnrollment(@PathVariable UUID id) {
        enrollmentService.removeEnrollment(id);
    }

    public record CreateEnrollmentRequest(
            @NotNull UUID classId,
            @NotNull UUID studentUserId,
            UUID parentUserId,
            @NotBlank String rollNumber
    ) {}

    public record UpdateEnrollmentRequest(
            @NotNull UUID classId,
            UUID parentUserId,
            @NotBlank String rollNumber
    ) {}

    public record ClassOption(UUID id, String label) {}
    public record UserOption(UUID id, String fullName, String email) {}

    public record EnrollmentSummary(
            UUID id,
            UUID classId,
            String className,
            String academicYear,
            String classTeacherName,
            UUID studentUserId,
            String studentName,
            String studentEmail,
            UUID parentUserId,
            String parentName,
            String parentEmail,
            String rollNumber
    ) {}

    public record EnrollmentsOverview(
            List<EnrollmentSummary> enrollments,
            List<ClassOption> classes,
            List<UserOption> students,
            List<UserOption> parents
    ) {}
}
