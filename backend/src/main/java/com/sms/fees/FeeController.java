package com.sms.fees;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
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
@RequestMapping("/api/v1/school/fees")
public class FeeController {

    private final FeeService feeService;

    public FeeController(FeeService feeService) {
        this.feeService = feeService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN', 'PARENT', 'STUDENT')")
    public FeeLedgerOverview listFees() {
        return feeService.listOverview();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN')")
    public FeeBillSummary createBill(@Valid @RequestBody CreateFeeBillRequest req) {
        return feeService.createBill(req);
    }

    @PostMapping("/bulk-class")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN')")
    public BulkClassIssueResult issueToClass(@Valid @RequestBody BulkClassFeeRequest req) {
        return feeService.issueToClass(req);
    }

    @PutMapping("/{billId}/pay")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN', 'PARENT', 'STUDENT')")
    public FeeBillSummary payBill(
            @PathVariable UUID billId,
            @RequestBody(required = false) PayFeeBillRequest req) {
        return feeService.payBill(billId, req != null ? req.paymentRef() : null);
    }

    @DeleteMapping("/{billId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN')")
    public void deleteBill(@PathVariable UUID billId) {
        feeService.deleteBill(billId);
    }

    public record CreateFeeBillRequest(
            @NotNull UUID enrollmentId,
            @NotBlank String title,
            @Min(1) long amountInr,
            @NotNull LocalDate dueDate
    ) {}

    public record BulkClassFeeRequest(
            @NotNull UUID classId,
            @NotBlank String title,
            @Min(1) long amountInr,
            @NotNull LocalDate dueDate
    ) {}

    public record BulkClassIssueResult(int issuedCount) {}

    public record PayFeeBillRequest(String paymentRef) {}

    public record EnrollmentOption(UUID id, String label) {}
    public record ClassOption(UUID id, String label) {}

    public record FeeBillSummary(
            UUID id,
            String billNo,
            String title,
            String studentName,
            String rollNumber,
            String className,
            long amountMinor,
            LocalDate dueDate,
            String status,
            OffsetDateTime paidAt,
            String paymentRef
    ) {}

    public record FeeLedgerOverview(
            long totalBilledMinor,
            long collectedMinor,
            long pendingMinor,
            List<FeeBillSummary> bills,
            List<EnrollmentOption> enrollments,
            List<ClassOption> classes
    ) {}
}
