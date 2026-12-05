package com.sms.academic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/academic")
public class AcademicController {

    private final AcademicService academicService;

    public AcademicController(AcademicService academicService) {
        this.academicService = academicService;
    }

    @GetMapping("/years")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AcademicYearDto> listAcademicYears() {
        return academicService.listAcademicYears();
    }

    @PostMapping("/years")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    public AcademicYearDto createAcademicYear(@Valid @RequestBody CreateAcademicYearRequest req) {
        return academicService.createAcademicYear(req);
    }

    @PostMapping("/years/{yearId}/activate")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    public AcademicYearDto activateAcademicYear(@PathVariable UUID yearId) {
        return academicService.activateAcademicYear(yearId);
    }

    @GetMapping("/terms")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<TermDto> listTerms() {
        return academicService.listTerms();
    }

    @PostMapping("/terms/{termId}/lock")
    @PreAuthorize("hasAuthority('APPROVALS_MANAGE')")
    public TermDto toggleTermLock(@PathVariable UUID termId, @RequestParam(defaultValue = "true") boolean locked) {
        return academicService.toggleTermLock(termId, locked);
    }

    @GetMapping("/grades")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<GradeLevelDto> listGrades() {
        return academicService.listGrades();
    }

    @PostMapping("/grades")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    public GradeLevelDto createGrade(@Valid @RequestBody CreateGradeRequest req) {
        return academicService.createGrade(req);
    }

    @GetMapping("/sections")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<SectionDto> listSections() {
        return academicService.listSections();
    }

    @PostMapping("/sections")
    @PreAuthorize("hasAuthority('ACADEMIC_MANAGE')")
    public SectionDto createSection(@Valid @RequestBody CreateSectionRequest req) {
        return academicService.createSection(req);
    }

    @GetMapping("/subjects")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<SubjectDto> listSubjects() {
        return academicService.listSubjects();
    }

    @PostMapping("/subjects")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    public SubjectDto createSubject(@Valid @RequestBody CreateSubjectRequest req) {
        return academicService.createSubject(req);
    }

    @GetMapping("/allocations")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AllocationDto> listAllocations() {
        return academicService.listAllocations();
    }

    @PostMapping("/allocations")
    @PreAuthorize("hasAuthority('SCHOOL_SETUP_MANAGE') or hasAuthority('ACADEMIC_MANAGE')")
    public AllocationDto assignTeacher(@Valid @RequestBody CreateAllocationRequest req) {
        return academicService.assignTeacher(req);
    }

    @GetMapping("/timetable")
    @PreAuthorize("hasAuthority('TIMETABLE_READ')")
    public List<TimetableSlotDto> listTimetable(@RequestParam(required = false) UUID sectionId) {
        return academicService.listTimetable(sectionId);
    }

    @PostMapping("/timetable")
    @PreAuthorize("hasAuthority('TIMETABLE_MANAGE')")
    public TimetableSlotDto upsertTimetableSlot(@Valid @RequestBody CreateTimetableSlotRequest req) {
        return academicService.upsertTimetableSlot(req);
    }

    @GetMapping("/homework")
    @PreAuthorize("hasAuthority('HOMEWORK_READ')")
    public List<HomeworkDto> listHomework() {
        return academicService.listHomework();
    }

    @PostMapping("/homework")
    @PreAuthorize("hasAuthority('HOMEWORK_WRITE')")
    public HomeworkDto createHomework(@Valid @RequestBody CreateHomeworkRequest req) {
        return academicService.createHomework(req);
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
