package com.sms.billing;

import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;
import software.amazon.awssdk.services.secretsmanager.model.GetSecretValueRequest;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class BillingController {

    private final JdbcTemplate jdbcTemplate;
    private final SecretsManagerClient secretsManagerClient;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.secrets.app-secret-name}")
    private String appSecretName;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public BillingController(
            JdbcTemplate jdbcTemplate,
            SecretsManagerClient secretsManagerClient,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.secretsManagerClient = secretsManagerClient;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/billing/fee-structures")
    @PreAuthorize("hasAuthority('BILLING_MANAGE') or hasAuthority('BILLING_PAY')")
    public List<FeeStructureDto> listFeeStructures() {
        return jdbcTemplate.query(
                """
                SELECT fs.id, fs.academic_year_id, fs.grade_level_id, g.name AS grade_name,
                       fs.name, fs.amount_minor, fs.currency, fs.frequency
                FROM fee_structures fs
                JOIN grade_levels g ON g.id = fs.grade_level_id
                ORDER BY fs.created_at DESC
                """,
                (rs, rowNum) -> new FeeStructureDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("academic_year_id")),
                        UUID.fromString(rs.getString("grade_level_id")),
                        rs.getString("grade_name"),
                        rs.getString("name"),
                        rs.getLong("amount_minor"),
                        rs.getString("currency"),
                        rs.getString("frequency")
                )
        );
    }

    @PostMapping("/billing/fee-structures")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    @Transactional
    public FeeStructureDto createFeeStructure(@Valid @RequestBody CreateFeeStructureRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO fee_structures (id, tenant_id, academic_year_id, grade_level_id, name, amount_minor, currency, frequency)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.academicYearId(), req.gradeLevelId(), req.name(),
                req.amountMinor(), req.currency(), req.frequency()
        );
        return listFeeStructures().stream().filter(f -> f.id().equals(id)).findFirst().orElseThrow();
    }

    @GetMapping("/billing/invoices")
    @PreAuthorize("hasAuthority('BILLING_MANAGE') or hasAuthority('BILLING_PAY')")
    public List<InvoiceDto> listInvoices() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("ACCOUNTANT"));
        boolean studentOnly = actor != null && actor.hasRole("STUDENT") && !isStaff;
        boolean parentOnly = actor != null && actor.hasRole("PARENT") && !isStaff && !studentOnly;

        if (studentOnly) {
            return jdbcTemplate.query(
                    """
                    SELECT i.id, i.invoice_no, i.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                           i.total_minor, i.paid_minor, i.balance_minor, i.currency, i.due_date, i.status
                    FROM invoices i
                    JOIN enrollments e ON e.id = i.enrollment_id
                    JOIN students s ON s.id = e.student_id
                    WHERE s.user_id = ?
                    ORDER BY i.created_at DESC
                    """,
                    this::mapInvoice, actor.userId());
        }

        String sql = parentOnly
                ? """
                  SELECT i.id, i.invoice_no, i.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                         i.total_minor, i.paid_minor, i.balance_minor, i.currency, i.due_date, i.status
                  FROM invoices i
                  JOIN enrollments e ON e.id = i.enrollment_id
                  JOIN students s ON s.id = e.student_id
                  JOIN student_guardian_links sgl ON sgl.student_id = s.id
                  JOIN guardians g ON g.id = sgl.guardian_id
                  WHERE g.user_id = ?
                  ORDER BY i.created_at DESC
                  """
                : """
                  SELECT i.id, i.invoice_no, i.enrollment_id, s.first_name || ' ' || s.last_name AS student_name,
                         i.total_minor, i.paid_minor, i.balance_minor, i.currency, i.due_date, i.status
                  FROM invoices i
                  JOIN enrollments e ON e.id = i.enrollment_id
                  JOIN students s ON s.id = e.student_id
                  ORDER BY i.created_at DESC
                  """;

        return parentOnly
                ? jdbcTemplate.query(sql, this::mapInvoice, actor.userId())
                : jdbcTemplate.query(sql, this::mapInvoice);
    }

    @PostMapping("/billing/invoices/batch-generate")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    @Transactional
    public Map<String, Object> batchGenerateInvoices(@Valid @RequestBody BatchInvoiceRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var fee = jdbcTemplate.queryForMap(
                "SELECT id, grade_level_id, name, amount_minor, currency FROM fee_structures WHERE id = ?",
                req.feeStructureId()
        );
        long amount = ((Number) fee.get("amount_minor")).longValue();
        String currency = String.valueOf(fee.get("currency"));
        String feeName = String.valueOf(fee.get("name"));
        UUID gradeLevelId = UUID.fromString(String.valueOf(fee.get("grade_level_id")));

        List<UUID> enrollmentIds = jdbcTemplate.queryForList(
                """
                SELECT e.id
                FROM enrollments e
                JOIN sections sec ON sec.id = e.section_id
                WHERE sec.grade_level_id = ? AND e.status = 'ENROLLED'
                  AND NOT EXISTS (
                    SELECT 1 FROM invoices i
                    JOIN invoice_line_items ili ON ili.invoice_id = i.id
                    WHERE i.enrollment_id = e.id AND ili.fee_structure_id = ? AND i.term_id = ?
                  )
                """,
                UUID.class, gradeLevelId, req.feeStructureId(), req.termId()
        );

        for (UUID enrollmentId : enrollmentIds) {
            UUID invoiceId = UUID.randomUUID();
            String invoiceNo = "INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            jdbcTemplate.update(
                    """
                    INSERT INTO invoices (id, tenant_id, enrollment_id, term_id, invoice_no, total_minor, paid_minor, balance_minor, currency, due_date, status)
                    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'ISSUED')
                    """,
                    invoiceId, tenantId, enrollmentId, req.termId(), invoiceNo, amount, amount, currency, req.dueDate()
            );
            jdbcTemplate.update(
                    """
                    INSERT INTO invoice_line_items (id, tenant_id, invoice_id, fee_structure_id, description, amount_minor)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    UUID.randomUUID(), tenantId, invoiceId, req.feeStructureId(), feeName, amount
            );
            jdbcTemplate.update(
                    """
                    INSERT INTO ledger_entries (id, tenant_id, invoice_id, entry_type, amount_minor, reference)
                    VALUES (?, ?, ?, 'INVOICE_DEBIT', ?, ?)
                    """,
                    UUID.randomUUID(), tenantId, invoiceId, amount, invoiceNo
            );
        }

        tenantLookupService.recordAudit("INVOICES_GENERATED", "fee_structure", req.feeStructureId().toString(),
                "{\"count\":" + enrollmentIds.size() + "}");
        return Map.of("generatedCount", enrollmentIds.size());
    }

    @PostMapping("/billing/payments/checkout")
    @PreAuthorize("hasAuthority('BILLING_PAY')")
    @Transactional
    public PaymentResultDto initiatePayment(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CheckoutRequest req) {
        UUID tenantId = TenantContext.requireTenantId();

        // Idempotent replay check
        List<PaymentResultDto> existing = jdbcTemplate.query(
                "SELECT id, invoice_id, amount_minor, status, gateway_tx_id FROM payments WHERE idempotency_key = ?",
                (rs, rowNum) -> new PaymentResultDto(
                        UUID.fromString(rs.getString("id")),
                        UUID.fromString(rs.getString("invoice_id")),
                        rs.getLong("amount_minor"),
                        rs.getString("status"),
                        rs.getString("gateway_tx_id")
                ),
                idempotencyKey
        );
        if (!existing.isEmpty()) {
            return existing.getFirst();
        }

        var inv = jdbcTemplate.queryForList(
                "SELECT id, balance_minor, invoice_no FROM invoices WHERE id = ?", req.invoiceId());
        if (inv.isEmpty()) {
            throw new DomainNotFoundException("Invoice not found");
        }
        long balance = ((Number) inv.getFirst().get("balance_minor")).longValue();
        if (req.amountMinor() > balance) {
            throw new DomainConflictException("Payment amount exceeds remaining invoice balance");
        }

        UUID paymentId = UUID.randomUUID();
        String gatewayTxId = "gw_sim_" + UUID.randomUUID().toString().substring(0, 12);

        jdbcTemplate.update(
                """
                INSERT INTO payments (id, tenant_id, invoice_id, idempotency_key, gateway, gateway_tx_id, amount_minor, status, paid_at)
                VALUES (?, ?, ?, ?, 'STRIPE_LOCAL', ?, ?, 'SUCCEEDED', NOW())
                """,
                paymentId, tenantId, req.invoiceId(), idempotencyKey, gatewayTxId, req.amountMinor()
        );

        applyPaymentToInvoiceAndLedger(tenantId, req.invoiceId(), paymentId, req.amountMinor(), gatewayTxId);
        return new PaymentResultDto(paymentId, req.invoiceId(), req.amountMinor(), "SUCCEEDED", gatewayTxId);
    }

    @PostMapping("/webhooks/payments/stripe")
    @Transactional
    public Map<String, String> handleStripeWebhook(
            @RequestHeader("X-Webhook-Signature") String signature,
            @RequestBody String rawPayload) {
        String expectedSecret = fetchWebhookSecret();
        if (!verifyHmacSha256(rawPayload, expectedSecret, signature)) {
            throw new AccessDeniedException("Invalid webhook HMAC signature");
        }

        JsonNode root = objectMapper.readTree(rawPayload);
        UUID tenantId = UUID.fromString(root.path("tenantId").asString(""));
        UUID invoiceId = UUID.fromString(root.path("invoiceId").asString(""));
        String idempotencyKey = root.path("idempotencyKey").asString("");
        String gatewayTxId = root.path("gatewayTxId").asString("");
        long amountMinor = root.path("amountMinor").asLong(0);

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                Integer exists = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM payments WHERE idempotency_key = ?", Integer.class, idempotencyKey);
                if (exists != null && exists > 0) {
                    return null;
                }
                UUID paymentId = UUID.randomUUID();
                jdbcTemplate.update(
                        """
                        INSERT INTO payments (id, tenant_id, invoice_id, idempotency_key, gateway, gateway_tx_id, amount_minor, status, paid_at)
                        VALUES (?, ?, ?, ?, 'STRIPE_WEBHOOK', ?, ?, 'SUCCEEDED', NOW())
                        """,
                        paymentId, tenantId, invoiceId, idempotencyKey, gatewayTxId, amountMinor
                );
                applyPaymentToInvoiceAndLedger(tenantId, invoiceId, paymentId, amountMinor, gatewayTxId);
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Webhook processing failed", t);
        }

        return Map.of("status", "processed");
    }

    @GetMapping("/billing/ledger")
    @PreAuthorize("hasAuthority('BILLING_MANAGE')")
    public List<LedgerEntryDto> listLedger() {
        return jdbcTemplate.query(
                """
                SELECT le.id, i.invoice_no, le.entry_type, le.amount_minor, le.reference, le.posted_at
                FROM ledger_entries le
                JOIN invoices i ON i.id = le.invoice_id
                ORDER BY le.posted_at DESC
                LIMIT 100
                """,
                (rs, rowNum) -> new LedgerEntryDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("invoice_no"),
                        rs.getString("entry_type"),
                        rs.getLong("amount_minor"),
                        rs.getString("reference"),
                        rs.getObject("posted_at", OffsetDateTime.class)
                )
        );
    }

    @GetMapping("/billing/expenses")
    @PreAuthorize("hasAuthority('FINANCIAL_REPORTS_READ') or hasAuthority('EXPENSES_MANAGE')")
    public List<ExpenseDto> listExpenses() {
        return jdbcTemplate.query(
                """
                SELECT e.id, e.category, e.description, e.amount_minor, e.currency, e.expense_date, u.full_name AS recorded_by_name
                FROM expenses e
                JOIN users u ON u.id = e.recorded_by
                ORDER BY e.expense_date DESC
                LIMIT 100
                """,
                (rs, rowNum) -> new ExpenseDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("category"),
                        rs.getString("description"),
                        rs.getLong("amount_minor"),
                        rs.getString("currency"),
                        rs.getObject("expense_date", LocalDate.class),
                        rs.getString("recorded_by_name")
                )
        );
    }

    @PostMapping("/billing/expenses")
    @PreAuthorize("hasAuthority('EXPENSES_MANAGE')")
    @Transactional
    public ExpenseDto createExpense(@Valid @RequestBody CreateExpenseRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO expenses (id, tenant_id, category, description, amount_minor, currency, expense_date, recorded_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.category(), req.description(), req.amountMinor(), req.currency(), req.expenseDate(), actor.userId()
        );
        tenantLookupService.recordAudit("EXPENSE_RECORDED", "expense", id.toString(),
                "{\"category\":\"" + req.category() + "\",\"amountMinor\":" + req.amountMinor() + "}");
        return listExpenses().stream().filter(e -> e.id().equals(id)).findFirst().orElseThrow();
    }

    @GetMapping("/billing/financial-report")
    @PreAuthorize("hasAuthority('FINANCIAL_REPORTS_READ')")
    public FinancialReportDto getFinancialReport() {
        Long totalInvoiced = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(total_minor), 0) FROM invoices", Long.class);
        Long totalCollected = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(paid_minor), 0) FROM invoices", Long.class);
        Long totalPending = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(balance_minor), 0) FROM invoices", Long.class);
        Long totalExpenses = jdbcTemplate.queryForObject("SELECT COALESCE(SUM(amount_minor), 0) FROM expenses", Long.class);
        long invoiced = totalInvoiced != null ? totalInvoiced : 0L;
        long collected = totalCollected != null ? totalCollected : 0L;
        long pending = totalPending != null ? totalPending : 0L;
        long expenses = totalExpenses != null ? totalExpenses : 0L;
        return new FinancialReportDto(invoiced, collected, pending, expenses, collected - expenses);
    }

    private void applyPaymentToInvoiceAndLedger(
            UUID tenantId, UUID invoiceId, UUID paymentId, long amountMinor, String reference) {
        jdbcTemplate.update(
                """
                UPDATE invoices
                SET paid_minor = paid_minor + ?,
                    balance_minor = GREATEST(0, balance_minor - ?),
                    status = CASE WHEN balance_minor - ? <= 0 THEN 'PAID' ELSE 'PARTIAL' END,
                    version = version + 1
                WHERE id = ?
                """,
                amountMinor, amountMinor, amountMinor, invoiceId
        );

        jdbcTemplate.update(
                """
                INSERT INTO ledger_entries (id, tenant_id, invoice_id, payment_id, entry_type, amount_minor, reference)
                VALUES (?, ?, ?, ?, 'PAYMENT_CREDIT', ?, ?)
                """,
                UUID.randomUUID(), tenantId, invoiceId, paymentId, -amountMinor, reference
        );

        List<String> emails = jdbcTemplate.queryForList(
                """
                SELECT g.email
                FROM invoices i
                JOIN enrollments e ON e.id = i.enrollment_id
                JOIN student_guardian_links sgl ON sgl.student_id = e.student_id
                JOIN guardians g ON g.id = sgl.guardian_id
                WHERE i.id = ?
                """,
                String.class, invoiceId
        );
        for (String email : emails) {
            try {
                String msg = objectMapper.writeValueAsString(Map.of(
                        "eventType", "PAYMENT_RECEIPT",
                        "tenantId", tenantId.toString(),
                        "recipientEmail", email,
                        "subject", "Fee Payment Receipt (" + reference + ")",
                        "body", "Thank you. Payment of " + (amountMinor / 100.0) + " has been recorded."
                ));
                snsClient.publish(PublishRequest.builder()
                        .topicArn(domainEventsTopicArn)
                        .message(msg)
                        .build());
            } catch (Exception ignored) {}
        }
    }

    private String fetchWebhookSecret() {
        try {
            String raw = secretsManagerClient.getSecretValue(GetSecretValueRequest.builder()
                    .secretId(appSecretName)
                    .build()).secretString();
            return objectMapper.readTree(raw).path("paymentWebhookSecret").asString("whsec_local_demo_secret");
        } catch (Exception e) {
            return "whsec_local_demo_secret";
        }
    }

    private static boolean verifyHmacSha256(String payload, String secret, String signature) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
            return MessageDigest.isEqual(
                    expected.getBytes(StandardCharsets.UTF_8),
                    signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    private InvoiceDto mapInvoice(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new InvoiceDto(
                UUID.fromString(rs.getString("id")),
                rs.getString("invoice_no"),
                UUID.fromString(rs.getString("enrollment_id")),
                rs.getString("student_name"),
                rs.getLong("total_minor"),
                rs.getLong("paid_minor"),
                rs.getLong("balance_minor"),
                rs.getString("currency"),
                rs.getObject("due_date", LocalDate.class),
                rs.getString("status")
        );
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
