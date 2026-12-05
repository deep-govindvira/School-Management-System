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

    @PostMapping("/years")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public AcademicYearDto createAcademicYear(@Valid @RequestBody CreateAcademicYearRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO academic_years (id, tenant_id, campus_id, name, start_date, end_date, status)
                VALUES (?, ?, ?, ?, ?, ?, 'PLANNING')
                """,
                id, tenantId, req.campusId(), req.name(), req.startDate(), req.endDate()
        );
        tenantLookupService.recordAudit("ACADEMIC_YEAR_CREATED", "academic_year", id.toString(),
                "{\"name\":\"" + req.name() + "\"}");
        return listAcademicYears().stream().filter(y -> y.id().equals(id)).findFirst().orElseThrow();
    }

    @PostMapping("/years/{yearId}/activate")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public AcademicYearDto activateAcademicYear(@PathVariable UUID yearId) {
        jdbcTemplate.update("UPDATE academic_years SET status = 'ARCHIVED' WHERE status = 'ACTIVE'");
        jdbcTemplate.update("UPDATE academic_years SET status = 'ACTIVE' WHERE id = ?", yearId);
        tenantLookupService.recordAudit("ACADEMIC_YEAR_ACTIVATED", "academic_year", yearId.toString(), "{}");
        return listAcademicYears().stream().filter(y -> y.id().equals(yearId)).findFirst().orElseThrow();
    }

    @PostMapping("/terms/{termId}/lock")
    @PreAuthorize("hasAuthority('APPROVALS_MANAGE')")
    @Transactional
    public TermDto toggleTermLock(@PathVariable UUID termId, @RequestParam(defaultValue = "true") boolean locked) {
        jdbcTemplate.update("UPDATE terms SET is_locked = ? WHERE id = ?", locked, termId);
        tenantLookupService.recordAudit("TERM_LOCK_UPDATED", "term", termId.toString(), "{\"locked\":" + locked + "}");
        return listTerms().stream().filter(t -> t.id().equals(termId)).findFirst().orElseThrow();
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

    @PostMapping("/grades")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public GradeLevelDto createGrade(@Valid @RequestBody CreateGradeRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO grade_levels (id, tenant_id, campus_id, code, name, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
                id, tenantId, req.campusId(), req.code(), req.name(), req.sortOrder()
        );
        return listGrades().stream().filter(g -> g.id().equals(id)).findFirst().orElseThrow();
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

    @PostMapping("/subjects")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public SubjectDto createSubject(@Valid @RequestBody CreateSubjectRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO subjects (id, tenant_id, code, name, is_elective) VALUES (?, ?, ?, ?, ?)",
                id, tenantId, req.code(), req.name(), req.isElective()
        );
        tenantLookupService.recordAudit("SUBJECT_CREATED", "subject", id.toString(), "{\"code\":\"" + req.code() + "\"}");
        return new SubjectDto(id, req.code(), req.name(), req.isElective());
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

    @PostMapping("/allocations")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    @Transactional
    public AllocationDto assignTeacher(@Valid @RequestBody CreateAllocationRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO section_subject_allocations (id, tenant_id, academic_year_id, section_id, subject_id, teacher_id)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (tenant_id, academic_year_id, section_id, subject_id)
                DO UPDATE SET teacher_id = EXCLUDED.teacher_id
                """,
                id, tenantId, req.academicYearId(), req.sectionId(), req.subjectId(), req.teacherId()
        );
        tenantLookupService.recordAudit("TEACHER_ALLOCATED", "section_subject", req.sectionId().toString(),
                "{\"teacherId\":\"" + req.teacherId() + "\"}");
        return listAllocations().stream()
                .filter(a -> a.sectionId().equals(req.sectionId()) && a.subjectId().equals(req.subjectId()))
                .findFirst().orElseThrow();
    }

    @GetMapping("/timetable")
    @PreAuthorize("hasAuthority('TIMETABLE_READ')")
    public List<TimetableSlotDto> listTimetable(@RequestParam(required = false) UUID sectionId) {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));

        if (actor != null && actor.hasRole("STUDENT") && !isStaff) {
            return jdbcTemplate.query(
                    """
                    SELECT ts.id, ts.section_id, sec.name AS section_name, sub.name AS subject_name,
                           u.full_name AS teacher_name, ts.day_of_week, ts.period_no, ts.start_time, ts.end_time, ts.room
                    FROM timetable_slots ts
                    JOIN sections sec ON sec.id = ts.section_id
                    JOIN subjects sub ON sub.id = ts.subject_id
                    JOIN users u ON u.id = ts.teacher_id
                    JOIN enrollments e ON e.section_id = ts.section_id AND e.status = 'ENROLLED'
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ?
                    ORDER BY ts.day_of_week, ts.period_no
                    """,
                    this::mapTimetableSlot, actor.userId()
            );
        }

        if (actor != null && actor.hasRole("PARENT") && !isStaff) {
            return jdbcTemplate.query(
                    """
                    SELECT DISTINCT ts.id, ts.section_id, sec.name AS section_name, sub.name AS subject_name,
                           u.full_name AS teacher_name, ts.day_of_week, ts.period_no, ts.start_time, ts.end_time, ts.room
                    FROM timetable_slots ts
                    JOIN sections sec ON sec.id = ts.section_id
                    JOIN subjects sub ON sub.id = ts.subject_id
                    JOIN users u ON u.id = ts.teacher_id
                    JOIN enrollments e ON e.section_id = ts.section_id AND e.status = 'ENROLLED'
                    JOIN student_guardian_links sgl ON sgl.student_id = e.student_id
                    JOIN guardians g ON g.id = sgl.guardian_id
                    WHERE g.user_id = ?
                    ORDER BY ts.day_of_week, ts.period_no
                    """,
                    this::mapTimetableSlot, actor.userId()
            );
        }

        if (sectionId != null) {
            return jdbcTemplate.query(
                    """
                    SELECT ts.id, ts.section_id, sec.name AS section_name, sub.name AS subject_name,
                           u.full_name AS teacher_name, ts.day_of_week, ts.period_no, ts.start_time, ts.end_time, ts.room
                    FROM timetable_slots ts
                    JOIN sections sec ON sec.id = ts.section_id
                    JOIN subjects sub ON sub.id = ts.subject_id
                    JOIN users u ON u.id = ts.teacher_id
                    WHERE ts.section_id = ?
                    ORDER BY ts.day_of_week, ts.period_no
                    """,
                    this::mapTimetableSlot, sectionId
            );
        }

        return jdbcTemplate.query(
                """
                SELECT ts.id, ts.section_id, sec.name AS section_name, sub.name AS subject_name,
                       u.full_name AS teacher_name, ts.day_of_week, ts.period_no, ts.start_time, ts.end_time, ts.room
                FROM timetable_slots ts
                JOIN sections sec ON sec.id = ts.section_id
                JOIN subjects sub ON sub.id = ts.subject_id
                JOIN users u ON u.id = ts.teacher_id
                ORDER BY sec.name, ts.day_of_week, ts.period_no
                """,
                this::mapTimetableSlot
        );
    }

    @PostMapping("/timetable")
    @PreAuthorize("hasAuthority('TIMETABLE_MANAGE')")
    @Transactional
    public TimetableSlotDto upsertTimetableSlot(@Valid @RequestBody CreateTimetableSlotRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO timetable_slots (id, tenant_id, section_id, subject_id, teacher_id, day_of_week, period_no, start_time, end_time, room)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (tenant_id, section_id, day_of_week, period_no)
                DO UPDATE SET subject_id = EXCLUDED.subject_id, teacher_id = EXCLUDED.teacher_id,
                              start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time, room = EXCLUDED.room
                """,
                id, tenantId, req.sectionId(), req.subjectId(), req.teacherId(),
                req.dayOfWeek(), req.periodNo(), req.startTime(), req.endTime(), req.room()
        );
        return listTimetable(req.sectionId()).stream()
                .filter(s -> s.dayOfWeek().equals(req.dayOfWeek()) && s.periodNo() == req.periodNo())
                .findFirst().orElseThrow();
    }

    @GetMapping("/homework")
    @PreAuthorize("hasAuthority('HOMEWORK_READ')")
    public List<HomeworkDto> listHomework() {
        var actor = TenantContext.currentActorOrNull();
        boolean isAdmin = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN"));

        if (actor != null && actor.hasRole("STUDENT") && !isAdmin && !actor.hasRole("TEACHER")) {
            return jdbcTemplate.query(
                    """
                    SELECT h.id, h.section_subject_id, sec.name AS section_name, sub.name AS subject_name,
                           h.title, h.description, h.due_date, u.full_name AS assigned_by
                    FROM homeworks h
                    JOIN section_subject_allocations ssa ON ssa.id = h.section_subject_id
                    JOIN sections sec ON sec.id = ssa.section_id
                    JOIN subjects sub ON sub.id = ssa.subject_id
                    JOIN users u ON u.id = h.created_by
                    JOIN enrollments e ON e.section_id = ssa.section_id AND e.status = 'ENROLLED'
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ?
                    ORDER BY h.due_date ASC
                    """,
                    this::mapHomework, actor.userId()
            );
        }

        if (actor != null && actor.hasRole("PARENT") && !isAdmin && !actor.hasRole("TEACHER")) {
            return jdbcTemplate.query(
                    """
                    SELECT DISTINCT h.id, h.section_subject_id, sec.name AS section_name, sub.name AS subject_name,
                           h.title, h.description, h.due_date, u.full_name AS assigned_by
                    FROM homeworks h
                    JOIN section_subject_allocations ssa ON ssa.id = h.section_subject_id
                    JOIN sections sec ON sec.id = ssa.section_id
                    JOIN subjects sub ON sub.id = ssa.subject_id
                    JOIN users u ON u.id = h.created_by
                    JOIN enrollments e ON e.section_id = ssa.section_id AND e.status = 'ENROLLED'
                    JOIN student_guardian_links sgl ON sgl.student_id = e.student_id
                    JOIN guardians g ON g.id = sgl.guardian_id
                    WHERE g.user_id = ?
                    ORDER BY h.due_date ASC
                    """,
                    this::mapHomework, actor.userId()
            );
        }

        return jdbcTemplate.query(
                """
                SELECT h.id, h.section_subject_id, sec.name AS section_name, sub.name AS subject_name,
                       h.title, h.description, h.due_date, u.full_name AS assigned_by
                FROM homeworks h
                JOIN section_subject_allocations ssa ON ssa.id = h.section_subject_id
                JOIN sections sec ON sec.id = ssa.section_id
                JOIN subjects sub ON sub.id = ssa.subject_id
                JOIN users u ON u.id = h.created_by
                ORDER BY h.due_date ASC
                """,
                this::mapHomework
        );
    }

    @PostMapping("/homework")
    @PreAuthorize("hasAuthority('HOMEWORK_WRITE')")
    @Transactional
    public HomeworkDto createHomework(@Valid @RequestBody CreateHomeworkRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO homeworks (id, tenant_id, section_subject_id, title, description, due_date, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.sectionSubjectId(), req.title(), req.description(), req.dueDate(), actor.userId()
        );
        tenantLookupService.recordAudit("HOMEWORK_ASSIGNED", "homework", id.toString(), "{\"title\":\"" + req.title() + "\"}");
        return listHomework().stream().filter(h -> h.id().equals(id)).findFirst().orElseThrow();
    }

    private TimetableSlotDto mapTimetableSlot(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new TimetableSlotDto(
                UUID.fromString(rs.getString("id")),
                UUID.fromString(rs.getString("section_id")),
                rs.getString("section_name"),
                rs.getString("subject_name"),
                rs.getString("teacher_name"),
                rs.getString("day_of_week"),
                rs.getInt("period_no"),
                rs.getString("start_time"),
                rs.getString("end_time"),
                rs.getString("room")
        );
    }

    private HomeworkDto mapHomework(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new HomeworkDto(
                UUID.fromString(rs.getString("id")),
                UUID.fromString(rs.getString("section_subject_id")),
                rs.getString("section_name"),
                rs.getString("subject_name"),
                rs.getString("title"),
                rs.getString("description"),
                rs.getObject("due_date", LocalDate.class),
                rs.getString("assigned_by")
        );
    }

    public record AcademicYearDto(UUID id, UUID campusId, String name, LocalDate startDate, LocalDate endDate, String status) {}
    public record CreateAcademicYearRequest(@NotNull UUID campusId, @NotBlank String name, @NotNull LocalDate startDate, @NotNull LocalDate endDate) {}
    public record TermDto(UUID id, UUID academicYearId, String name, int sequenceOrder, LocalDate startDate, LocalDate endDate, boolean isLocked) {}
    public record GradeLevelDto(UUID id, UUID campusId, String code, String name, int sortOrder) {}
    public record CreateGradeRequest(@NotNull UUID campusId, @NotBlank String code, @NotBlank String name, int sortOrder) {}
    public record SectionDto(UUID id, UUID academicYearId, UUID gradeLevelId, String gradeName, String name, int capacity, String homeroomTeacher) {}
    public record CreateSectionRequest(@NotNull UUID academicYearId, @NotNull UUID gradeLevelId,
                                       @NotBlank String name, UUID homeroomTeacherId, int capacity) {}
    public record SubjectDto(UUID id, String code, String name, boolean isElective) {}
    public record CreateSubjectRequest(@NotBlank String code, @NotBlank String name, boolean isElective) {}
    public record AllocationDto(UUID id, UUID sectionId, String sectionName, UUID subjectId,
                                String subjectName, UUID teacherId, String teacherName) {}
    public record CreateAllocationRequest(@NotNull UUID academicYearId, @NotNull UUID sectionId, @NotNull UUID subjectId, @NotNull UUID teacherId) {}
    public record TimetableSlotDto(UUID id, UUID sectionId, String sectionName, String subjectName, String teacherName,
                                   String dayOfWeek, int periodNo, String startTime, String endTime, String room) {}
    public record CreateTimetableSlotRequest(@NotNull UUID sectionId, @NotNull UUID subjectId, @NotNull UUID teacherId,
                                             @NotBlank String dayOfWeek, int periodNo, @NotBlank String startTime,
                                             @NotBlank String endTime, String room) {}
    public record HomeworkDto(UUID id, UUID sectionSubjectId, String sectionName, String subjectName,
                              String title, String description, LocalDate dueDate, String assignedBy) {}
    public record CreateHomeworkRequest(@NotNull UUID sectionSubjectId, @NotBlank String title,
                                        @NotBlank String description, @NotNull LocalDate dueDate) {}
}
