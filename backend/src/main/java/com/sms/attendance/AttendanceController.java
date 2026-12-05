package com.sms.attendance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<AttendanceRecordView> getSessionRecords(
            @RequestParam UUID sectionId,
            @RequestParam LocalDate date) {
        return attendanceService.getSessionRecords(sectionId, date);
    }

    @PostMapping("/sessions")
    @PreAuthorize("hasAuthority('ATTENDANCE_MARK')")
    public AttendanceSummaryResponse markAttendance(@Valid @RequestBody MarkAttendanceRequest req) {
        return attendanceService.markAttendance(req);
    }

    @GetMapping("/leave-requests")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<LeaveRequestDto> listLeaveRequests() {
        return attendanceService.listLeaveRequests();
    }

    @PostMapping("/leave-requests")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public LeaveRequestDto submitLeaveRequest(@Valid @RequestBody CreateLeaveRequest req) {
        return attendanceService.submitLeaveRequest(req);
    }

    @PostMapping("/leave-requests/{leaveId}/decision")
    @PreAuthorize("hasAuthority('APPROVALS_MANAGE')")
    public LeaveRequestDto decideLeaveRequest(
            @PathVariable UUID leaveId,
            @Valid @RequestBody LeaveDecisionRequest req) {
        return attendanceService.decideLeaveRequest(leaveId, req);
    }

    @GetMapping("/my-records")
    @PreAuthorize("hasAuthority('ATTENDANCE_READ')")
    public List<MyAttendanceDto> getMyAttendanceRecords() {
        return attendanceService.getMyAttendanceRecords();
    }

    public record AttendanceRecordView(UUID enrollmentId, UUID studentId, String admissionNo,
                                       String studentName, String rollNumber, String status, String remarks) {}
    public record MarkEntry(@NotNull UUID enrollmentId, @NotBlank String status, String remarks) {}
    public record MarkAttendanceRequest(@NotNull UUID sectionId, @NotNull LocalDate sessionDate,
                                        @NotEmpty List<@Valid MarkEntry> entries) {}
    public record AttendanceSummaryResponse(UUID sessionId, int totalMarked, int presentCount, int absentCount) {}
    public record LeaveRequestDto(UUID id, UUID enrollmentId, String studentName,
                                  LocalDate startDate, LocalDate endDate, String reason, String status) {}
    public record CreateLeaveRequest(@NotNull UUID enrollmentId, @NotNull LocalDate startDate,
                                     @NotNull LocalDate endDate, @NotBlank String reason, String attachmentKey) {}
    public record LeaveDecisionRequest(@NotBlank String status) {}
    public record MyAttendanceDto(LocalDate sessionDate, String sectionName, String studentName, String status, String remarks) {}
}
