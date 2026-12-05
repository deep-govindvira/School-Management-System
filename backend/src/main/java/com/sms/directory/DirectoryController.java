package com.sms.directory;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class DirectoryController {

    private final DirectoryService directoryService;

    public DirectoryController(DirectoryService directoryService) {
        this.directoryService = directoryService;
    }

    @GetMapping("/students")
    @PreAuthorize("hasAuthority('STUDENT_READ')")
    public List<StudentRowDto> listStudents(@RequestParam(required = false) UUID sectionId) {
        return directoryService.listStudents(sectionId);
    }

    @PostMapping("/students")
    @PreAuthorize("hasAuthority('STUDENT_WRITE')")
    public StudentRowDto enrollStudent(@Valid @RequestBody CreateStudentRequest req) {
        return directoryService.enrollStudent(req);
    }

    public record StudentRowDto(UUID id, String admissionNo, String firstName, String lastName,
                                LocalDate dateOfBirth, String gender, String photoS3Key, String status,
                                UUID enrollmentId, UUID sectionId, String sectionName, String rollNumber) {}

    public record CreateStudentRequest(
            @NotBlank String admissionNo,
            @NotBlank String firstName,
            @NotBlank String lastName,
            @NotNull LocalDate dateOfBirth,
            String gender,
            String photoS3Key,
            @NotNull UUID academicYearId,
            @NotNull UUID sectionId,
            String rollNumber,
            @Email String guardianEmail,
            String guardianName,
            String guardianPhone
    ) {}
}
