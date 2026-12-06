package com.sms.remarks;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/remarks")
public class RemarkController {

    private final RemarkService remarkService;

    public RemarkController(RemarkService remarkService) {
        this.remarkService = remarkService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT')")
    public RemarkOverview list() {
        return remarkService.listOverview();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public RemarkSummary create(@Valid @RequestBody CreateRemarkRequest req) {
        return remarkService.create(req);
    }

    @PutMapping("/{remarkId}/acknowledge")
    @PreAuthorize("hasRole('PARENT')")
    public RemarkSummary acknowledge(@PathVariable UUID remarkId) {
        return remarkService.acknowledge(remarkId);
    }

    @DeleteMapping("/{remarkId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER')")
    public void delete(@PathVariable UUID remarkId) {
        remarkService.delete(remarkId);
    }

    public record CreateRemarkRequest(
            @NotNull UUID enrollmentId,
            @NotBlank String category,
            @NotBlank String note
    ) {}

    public record EnrollmentOption(UUID id, String label) {}

    public record RemarkSummary(
            UUID id,
            UUID enrollmentId,
            String studentName,
            String rollNumber,
            String className,
            String authorName,
            String category,
            String note,
            OffsetDateTime acknowledgedAt,
            OffsetDateTime createdAt
    ) {}

    public record RemarkOverview(
            List<RemarkSummary> remarks,
            List<EnrollmentOption> enrollments
    ) {}
}
