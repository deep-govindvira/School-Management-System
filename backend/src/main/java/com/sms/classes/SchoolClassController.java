package com.sms.classes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/classes")
public class SchoolClassController {

    private final SchoolClassService schoolClassService;

    public SchoolClassController(SchoolClassService schoolClassService) {
        this.schoolClassService = schoolClassService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public ClassesOverview listClasses() {
        return schoolClassService.listOverview();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public SchoolClassSummary createClass(@Valid @RequestBody SchoolClassRequest req) {
        return schoolClassService.createClass(req);
    }

    @PutMapping("/{classId}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public SchoolClassSummary updateClass(
            @PathVariable UUID classId,
            @Valid @RequestBody SchoolClassRequest req) {
        return schoolClassService.updateClass(classId, req);
    }

    @DeleteMapping("/{classId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void deleteClass(@PathVariable UUID classId) {
        schoolClassService.deleteClass(classId);
    }

    public record SchoolClassRequest(
            @NotBlank String gradeName,
            @NotBlank String sectionName,
            @NotBlank String academicYear,
            UUID classTeacherId,
            @Min(1) int capacity
    ) {}

    public record TeacherOption(UUID id, String fullName, String email) {}

    public record SchoolClassSummary(
            UUID id,
            String gradeName,
            String sectionName,
            String academicYear,
            int capacity,
            UUID classTeacherId,
            String classTeacherName,
            String classTeacherEmail,
            boolean isMyClass
    ) {}

    public record ClassesOverview(List<SchoolClassSummary> classes, List<TeacherOption> teachers) {}
}
