package com.sms.timetable;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/timetable")
public class TimetableController {

    private final TimetableService timetableService;

    public TimetableController(TimetableService timetableService) {
        this.timetableService = timetableService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public TimetableOverview getTimetable(@RequestParam(required = false) UUID classId) {
        return timetableService.getTimetable(classId);
    }

    @GetMapping("/my-schedule")
    @PreAuthorize("hasRole('TEACHER')")
    public List<TimetableSlotSummary> getMySchedule() {
        return timetableService.getMyWeeklySchedule();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public TimetableSlotSummary createSlot(@Valid @RequestBody CreateSlotRequest req) {
        return timetableService.createSlot(req);
    }

    @DeleteMapping("/{slotId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void deleteSlot(@PathVariable UUID slotId) {
        timetableService.deleteSlot(slotId);
    }

    public record CreateSlotRequest(
            @NotNull UUID classId,
            @NotBlank String dayOfWeek,
            @Min(1) int periodNo,
            @NotBlank String startTime,
            @NotBlank String endTime,
            @NotBlank String subjectName,
            UUID teacherUserId,
            String room
    ) {}

    public record ClassOption(UUID id, String label) {}
    public record TeacherOption(UUID id, String fullName) {}

    public record TimetableSlotSummary(
            UUID id,
            UUID classId,
            String className,
            String dayOfWeek,
            int periodNo,
            String startTime,
            String endTime,
            String subjectName,
            String teacherName,
            String room,
            boolean isMySlot
    ) {}

    public record TimetableOverview(
            UUID selectedClassId,
            List<TimetableSlotSummary> slots,
            List<ClassOption> classes,
            List<TeacherOption> teachers
    ) {}
}
