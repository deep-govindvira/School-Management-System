package com.sms.academic;

import com.sms.platform.TenantLookupService;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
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
@RequestMapping("/api/v1/academic")
public class AcademicController {

    private final JdbcTemplate jdbcTemplate;
    private final TenantLookupService tenantLookupService;

    public AcademicController(JdbcTemplate jdbcTemplate, TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/years")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AcademicYearDto> listAcademicYears() {
        return jdbcTemplate.query(
                "SELECT id, campus_id, name, start_date, end_date, status FROM academic_years ORDER BY start_date DESC",
                (rs, rowNum) -> new AcademicYearDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("campus_id")),
                        rs.getString("name"),
                        rs.getObject("start_date", LocalDate.class),
                        rs.getObject("end_date", LocalDate.class),
                        rs.getString("status")
                )
        );
    }

    @GetMapping("/terms")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<TermDto> listTerms() {
        return jdbcTemplate.query(
                "SELECT id, academic_year_id, name, sequence_order, start_date, end_date, is_locked FROM terms ORDER BY sequence_order",
                (rs, rowNum) -> new TermDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("academic_year_id")),
                        rs.getString("name"),
                        rs.getInt("sequence_order"),
                        rs.getObject("start_date", LocalDate.class),
                        rs.getObject("end_date", LocalDate.class),
                        rs.getBoolean("is_locked")
                )
        );
    }

    @GetMapping("/grades")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<GradeLevelDto> listGrades() {
        return jdbcTemplate.query(
                "SELECT id, campus_id, code, name, sort_order FROM grade_levels ORDER BY sort_order",
                (rs, rowNum) -> new GradeLevelDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("campus_id")),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getInt("sort_order")
                )
        );
    }

    @GetMapping("/sections")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<SectionDto> listSections() {
        return jdbcTemplate.query(
                """
                SELECT s.id, s.academic_year_id, s.grade_level_id, g.name AS grade_name,
                       s.name, s.capacity, u.full_name AS homeroom_teacher
                FROM sections s
                JOIN grade_levels g ON g.id = s.grade_level_id
                LEFT JOIN users u ON u.id = s.homeroom_teacher_id
                ORDER BY g.sort_order, s.name
                """,
                (rs, rowNum) -> new SectionDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("academic_year_id")),
                        UUID.fromString(rs.getString("grade_level_id")),
                        rs.getString("grade_name"),
                        rs.getString("name"),
                        rs.getInt("capacity"),
                        rs.getString("homeroom_teacher")
                )
        );
    }

    @PostMapping("/sections")
    @PreAuthorize("hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public SectionDto createSection(@Valid @RequestBody CreateSectionRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO sections (id, tenant_id, academic_year_id, grade_level_id, name, homeroom_teacher_id, capacity)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.academicYearId(), req.gradeLevelId(), req.name(), req.homeroomTeacherId(), req.capacity()
        );
        tenantLookupService.recordAudit("SECTION_CREATED", "section", id.toString(), "{\"name\":\"" + req.name() + "\"}");
        return listSections().stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }

    @GetMapping("/subjects")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<SubjectDto> listSubjects() {
        return jdbcTemplate.query(
                "SELECT id, code, name, is_elective FROM subjects ORDER BY name",
                (rs, rowNum) -> new SubjectDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getBoolean("is_elective")
                )
        );
    }

    @GetMapping("/allocations")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AllocationDto> listAllocations() {
        return jdbcTemplate.query(
                """
                SELECT ssa.id, ssa.section_id, sec.name AS section_name,
                       ssa.subject_id, sub.name AS subject_name,
                       ssa.teacher_id, u.full_name AS teacher_name
                FROM section_subject_allocations ssa
                JOIN sections sec ON sec.id = ssa.section_id
                JOIN subjects sub ON sub.id = ssa.subject_id
                JOIN users u ON u.id = ssa.teacher_id
                ORDER BY sec.name, sub.name
                """,
                (rs, rowNum) -> new AllocationDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("section_id")),
                        rs.getString("section_name"),
                        UUID.fromString(rs.getString("subject_id")),
                        rs.getString("subject_name"),
                        UUID.fromString(rs.getString("teacher_id")),
                        rs.getString("teacher_name")
                )
        );
    }

    public record AcademicYearDto(UUID id, UUID campusId, String name, LocalDate startDate, LocalDate endDate, String status) {}
    public record TermDto(UUID id, UUID academicYearId, String name, int sequenceOrder, LocalDate startDate, LocalDate endDate, boolean isLocked) {}
    public record GradeLevelDto(UUID id, UUID campusId, String code, String name, int sortOrder) {}
    public record SectionDto(UUID id, UUID academicYearId, UUID gradeLevelId, String gradeName, String name, int capacity, String homeroomTeacher) {}
    public record CreateSectionRequest(@NotNull UUID academicYearId, @NotNull UUID gradeLevelId,
                                       @NotBlank String name, UUID homeroomTeacherId, int capacity) {}
    public record SubjectDto(UUID id, String code, String name, boolean isElective) {}
    public record AllocationDto(UUID id, UUID sectionId, String sectionName, UUID subjectId,
                                String subjectName, UUID teacherId, String teacherName) {}
}
