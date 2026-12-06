package com.sms.leaves;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/leaves")
public class LeaveController {

    private final LeaveService leaveService;

    public LeaveController(LeaveService leaveService) {
        this.leaveService = leaveService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public LeaveOverview list() {
        return leaveService.listLeaves();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('PARENT', 'STUDENT')")
    public LeaveSummary submit(@Valid @RequestBody CreateLeaveRequest req) {
        return leaveService.submitLeave(req);
    }

    @PutMapping("/{leaveId}/review")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public LeaveSummary review(
            @PathVariable UUID leaveId,
            @Valid @RequestBody ReviewLeaveRequest req) {
        return leaveService.reviewLeave(leaveId, req);
    }

    @DeleteMapping("/{leaveId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'PARENT', 'STUDENT')")
    public void delete(@PathVariable UUID leaveId) {
        leaveService.deleteLeave(leaveId);
    }

    public record CreateLeaveRequest(
            @NotNull UUID enrollmentId,
            @NotNull LocalDate fromDate,
            @NotNull LocalDate toDate,
            @NotBlank String reason
    ) {}

    public record ReviewLeaveRequest(@NotBlank String status, String reviewNote) {}

    public record EnrollmentOption(UUID id, String label) {}

    public record LeaveSummary(
            UUID id,
            UUID enrollmentId,
            String studentName,
            String rollNumber,
            String className,
            String submittedByName,
            LocalDate fromDate,
            LocalDate toDate,
            String reason,
            String status,
            String reviewNote,
            String reviewedByName,
            OffsetDateTime reviewedAt
    ) {}

    public record LeaveOverview(
            List<LeaveSummary> leaves,
            List<EnrollmentOption> enrollments
    ) {}
}
