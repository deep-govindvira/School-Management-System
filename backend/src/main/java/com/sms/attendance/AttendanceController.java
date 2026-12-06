package com.sms.attendance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @GetMapping("/session")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public ClassAttendanceOverview getSession(
            @RequestParam(required = false) UUID classId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return attendanceService.getClassSession(classId, date);
    }

    @PutMapping("/session")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public SaveAttendanceResult markSession(@Valid @RequestBody SaveAttendanceRequest req) {
        return attendanceService.markAttendance(req);
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('STUDENT', 'PARENT')")
    public MyAttendanceOverview myAttendance() {
        return attendanceService.getMyAttendance();
    }

    public record ClassOption(UUID id, String label) {}

    public record StudentAttendanceRow(
            UUID enrollmentId,
            String rollNumber,
            String studentName,
            String studentEmail,
            String status,
            String remarks
    ) {}

    public record ClassAttendanceOverview(
            UUID selectedClassId,
            LocalDate date,
            List<StudentAttendanceRow> students,
            List<ClassOption> classes
    ) {}

    public record AttendanceEntryInput(@NotNull UUID enrollmentId, @NotBlank String status, String remarks) {}

    public record SaveAttendanceRequest(
            @NotNull UUID classId,
            @NotNull LocalDate date,
            @NotEmpty List<@Valid AttendanceEntryInput> entries
    ) {}

    public record SaveAttendanceResult(int presentCount, int absentCount, int totalMarked) {}

    public record MyAttendanceRow(
            UUID id,
            LocalDate date,
            String studentName,
            String className,
            String status,
            String remarks
    ) {}

    public record MyAttendanceOverview(
            int totalDays,
            int attendedDays,
            int attendancePct,
            List<MyAttendanceRow> records
    ) {}
}
