package com.sms.directory;

import com.sms.platform.TenantLookupService;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class DirectoryController {

    private final JdbcTemplate jdbcTemplate;
    private final TenantLookupService tenantLookupService;

    public DirectoryController(JdbcTemplate jdbcTemplate, TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/students")
    @PreAuthorize("hasAuthority('STUDENT_READ')")
    public List<StudentRowDto> listStudents(@RequestParam(required = false) UUID sectionId) {
        var actor = TenantContext.currentActorOrNull();
        boolean parentOnly = actor != null && actor.hasRole("PARENT")
                && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN")
                && !actor.hasRole("TEACHER") && !actor.hasRole("ACCOUNTANT") && !actor.hasRole("LIBRARIAN");

        if (parentOnly) {
            return jdbcTemplate.query(
                    """
                    SELECT s.id, s.admission_no, s.first_name, s.last_name, s.date_of_birth, s.gender,
                           s.photo_s3_key, s.status, e.id AS enrollment_id, e.section_id, sec.name AS section_name,
                           e.roll_number
                    FROM students s
                    JOIN student_guardian_links sgl ON sgl.student_id = s.id
                    JOIN guardians g ON g.id = sgl.guardian_id
                    LEFT JOIN enrollments e ON e.student_id = s.id AND e.status = 'ENROLLED'
                    LEFT JOIN sections sec ON sec.id = e.section_id
                    WHERE g.user_id = ?
                    ORDER BY s.first_name, s.last_name
                    """,
                    this::mapStudentRow,
                    actor.userId()
            );
        }

        if (sectionId != null) {
            return jdbcTemplate.query(
                    """
                    SELECT s.id, s.admission_no, s.first_name, s.last_name, s.date_of_birth, s.gender,
                           s.photo_s3_key, s.status, e.id AS enrollment_id, e.section_id, sec.name AS section_name,
                           e.roll_number
                    FROM students s
                    JOIN enrollments e ON e.student_id = s.id AND e.status = 'ENROLLED'
                    JOIN sections sec ON sec.id = e.section_id
                    WHERE e.section_id = ?
                    ORDER BY e.roll_number, s.first_name
                    """,
                    this::mapStudentRow,
                    sectionId
            );
        }

        return jdbcTemplate.query(
                """
                SELECT s.id, s.admission_no, s.first_name, s.last_name, s.date_of_birth, s.gender,
                       s.photo_s3_key, s.status, e.id AS enrollment_id, e.section_id, sec.name AS section_name,
                       e.roll_number
                FROM students s
                LEFT JOIN enrollments e ON e.student_id = s.id AND e.status = 'ENROLLED'
                LEFT JOIN sections sec ON sec.id = e.section_id
                ORDER BY s.first_name, s.last_name
                """,
                this::mapStudentRow
        );
    }

    @PostMapping("/students")
    @PreAuthorize("hasAuthority('STUDENT_WRITE')")
    @Transactional
    public StudentRowDto enrollStudent(@Valid @RequestBody CreateStudentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID studentId = UUID.randomUUID();
        UUID enrollmentId = UUID.randomUUID();

        jdbcTemplate.update(
                """
                INSERT INTO students (id, tenant_id, admission_no, first_name, last_name, date_of_birth, gender, photo_s3_key, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
                """,
                studentId, tenantId, req.admissionNo(), req.firstName(), req.lastName(),
                req.dateOfBirth(), req.gender(), req.photoS3Key()
        );

        jdbcTemplate.update(
                """
                INSERT INTO enrollments (id, tenant_id, student_id, academic_year_id, section_id, roll_number, status)
                VALUES (?, ?, ?, ?, ?, ?, 'ENROLLED')
                """,
                enrollmentId, tenantId, studentId, req.academicYearId(), req.sectionId(), req.rollNumber()
        );

        if (req.guardianEmail() != null && !req.guardianEmail().isBlank()) {
            List<UUID> existingGuardian = jdbcTemplate.query(
                    "SELECT id FROM guardians WHERE email = ?",
                    (rs, rowNum) -> UUID.fromString(rs.getString("id")),
                    req.guardianEmail()
            );
            UUID guardianId;
            if (existingGuardian.isEmpty()) {
                guardianId = UUID.randomUUID();
                jdbcTemplate.update(
                        """
                        INSERT INTO guardians (id, tenant_id, full_name, email, phone)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        guardianId, tenantId,
                        req.guardianName() != null ? req.guardianName() : req.guardianEmail(),
                        req.guardianEmail(),
                        req.guardianPhone() != null ? req.guardianPhone() : "+1-555-0000"
                );
            } else {
                guardianId = existingGuardian.getFirst();
            }

            jdbcTemplate.update(
                    """
                    INSERT INTO student_guardian_links (id, tenant_id, student_id, guardian_id, relationship, is_primary_payer)
                    VALUES (?, ?, ?, ?, 'GUARDIAN', TRUE)
                    """,
                    UUID.randomUUID(), tenantId, studentId, guardianId
            );
        }

        tenantLookupService.recordAudit("STUDENT_ENROLLED", "student", studentId.toString(),
                "{\"admissionNo\":\"" + req.admissionNo() + "\"}");

        return listStudents(null).stream().filter(s -> s.id().equals(studentId)).findFirst().orElseThrow();
    }

    private StudentRowDto mapStudentRow(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        String enrollmentStr = rs.getString("enrollment_id");
        String sectionStr = rs.getString("section_id");
        return new StudentRowDto(
                UUID.fromString(rs.getString("id")),
                rs.getString("admission_no"),
                rs.getString("first_name"),
                rs.getString("last_name"),
                rs.getObject("date_of_birth", LocalDate.class),
                rs.getString("gender"),
                rs.getString("photo_s3_key"),
                rs.getString("status"),
                enrollmentStr != null ? UUID.fromString(enrollmentStr) : null,
                sectionStr != null ? UUID.fromString(sectionStr) : null,
                rs.getString("section_name"),
                rs.getString("roll_number")
        );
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
