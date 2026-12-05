package com.sms.billing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class BillingController {

    private final BillingService billingService;

    public BillingController(BillingService billingService) {
        this.billingService = billingService;
    }

    @GetMapping("/billing/fee-structures")
    @PreAuthorize("hasAuthority('BILLING_MANAGE') or hasAuthority('BILLING_PAY')")
    public List<FeeStructureDto> listFeeStructures() {
        return billingService.listFeeStructures();
    }

    @PostMapping("/billing/fee-structures")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    public FeeStructureDto createFeeStructure(@Valid @RequestBody CreateFeeStructureRequest req) {
        return billingService.createFeeStructure(req);
    }

    @GetMapping("/billing/invoices")
    @PreAuthorize("hasAuthority('BILLING_MANAGE') or hasAuthority('BILLING_PAY')")
    public List<InvoiceDto> listInvoices() {
        return billingService.listInvoices();
    }

    @PostMapping("/billing/invoices/batch-generate")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    public Map<String, Object> batchGenerateInvoices(@Valid @RequestBody BatchInvoiceRequest req) {
        return billingService.batchGenerateInvoices(req);
    }

    @PostMapping("/billing/payments/checkout")
    @PreAuthorize("hasAuthority('BILLING_PAY')")
    public PaymentResultDto initiatePayment(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CheckoutRequest req) {
        return billingService.initiatePayment(idempotencyKey, req);
    }

    @PostMapping("/webhooks/payments/stripe")
    public Map<String, String> handleStripeWebhook(
            @RequestHeader("X-Webhook-Signature") String signature,
            @RequestBody String rawPayload) {
        return billingService.handleStripeWebhook(signature, rawPayload);
    }

    @GetMapping("/billing/ledger")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    public List<LedgerEntryDto> listLedger() {
        return billingService.listLedger();
    }

    @GetMapping("/billing/expenses")
    @PreAuthorize("hasAuthority('FINANCIAL_REPORTS_READ') or hasAuthority('EXPENSES_MANAGE')")
    public List<ExpenseDto> listExpenses() {
        return billingService.listExpenses();
    }

    @PostMapping("/billing/expenses")
    @PreAuthorize("hasAuthority('EXPENSES_MANAGE')")
    public ExpenseDto createExpense(@Valid @RequestBody CreateExpenseRequest req) {
        return billingService.createExpense(req);
    }

    @GetMapping("/billing/financial-report")
    @PreAuthorize("hasAuthority('FINANCIAL_REPORTS_READ')")
    public FinancialReportDto getFinancialReport() {
        return billingService.getFinancialReport();
    }

    public record FeeStructureDto(UUID id, UUID academicYearId, UUID gradeLevelId, String gradeName,
                                  String name, long amountMinor, String currency, String frequency) {}
    public record CreateFeeStructureRequest(@NotNull UUID academicYearId, @NotNull UUID gradeLevelId,
                                            @NotBlank String name, @Min(1) long amountMinor,
                                            @NotBlank String currency, @NotBlank String frequency) {}
    public record InvoiceDto(UUID id, String invoiceNo, UUID enrollmentId, String studentName,
                             long totalMinor, long paidMinor, long balanceMinor, String currency,
                             LocalDate dueDate, String status) {}
    public record BatchInvoiceRequest(@NotNull UUID feeStructureId, @NotNull UUID termId, @NotNull LocalDate dueDate) {}
    public record CheckoutRequest(@NotNull UUID invoiceId, @Min(1) long amountMinor) {}
    public record PaymentResultDto(UUID paymentId, UUID invoiceId, long amountMinor, String status, String gatewayTxId) {}
    public record LedgerEntryDto(UUID id, String invoiceNo, String entryType, long amountMinor,
                                 String reference, OffsetDateTime postedAt) {}
    public record ExpenseDto(UUID id, String category, String description, long amountMinor,
                             String currency, LocalDate expenseDate, String recordedByName) {}
    public record CreateExpenseRequest(@NotBlank String category, @NotBlank String description,
                                       @Min(1) long amountMinor, @NotBlank String currency, @NotNull LocalDate expenseDate) {}
    public record FinancialReportDto(long totalInvoicedMinor, long totalCollectedMinor, long totalPendingMinor,
                                     long totalExpensesMinor, long netCashFlowMinor) {}
}
