package com.sms.billing;

import com.sms.academic.GradeLevel;
import com.sms.academic.GradeLevelRepository;
import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Guardian;
import com.sms.directory.GuardianRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentGuardianLink;
import com.sms.directory.StudentGuardianLinkRepository;
import com.sms.directory.StudentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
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
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class BillingService {

    private static final Logger log = LoggerFactory.getLogger(BillingService.class);

    private final FeeStructureRepository feeStructureRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceLineItemRepository lineItemRepository;
    private final PaymentRepository paymentRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final ExpenseRepository expenseRepository;
    private final GradeLevelRepository gradeLevelRepository;
    private final SectionRepository sectionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final GuardianRepository guardianRepository;
    private final UserRepository userRepository;
    private final SecretsManagerClient secretsManagerClient;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;
    private final TransactionTemplate transactionTemplate;

    @Value("${sms.aws.secrets.app-secret-name}")
    private String appSecretName;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public BillingService(
            FeeStructureRepository feeStructureRepository,
            InvoiceRepository invoiceRepository,
            InvoiceLineItemRepository lineItemRepository,
            PaymentRepository paymentRepository,
            LedgerEntryRepository ledgerEntryRepository,
            ExpenseRepository expenseRepository,
            GradeLevelRepository gradeLevelRepository,
            SectionRepository sectionRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            GuardianRepository guardianRepository,
            UserRepository userRepository,
            SecretsManagerClient secretsManagerClient,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService,
            TransactionTemplate transactionTemplate) {
        this.feeStructureRepository = feeStructureRepository;
        this.invoiceRepository = invoiceRepository;
        this.lineItemRepository = lineItemRepository;
        this.paymentRepository = paymentRepository;
        this.ledgerEntryRepository = ledgerEntryRepository;
        this.expenseRepository = expenseRepository;
        this.gradeLevelRepository = gradeLevelRepository;
        this.sectionRepository = sectionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.guardianRepository = guardianRepository;
        this.userRepository = userRepository;
        this.secretsManagerClient = secretsManagerClient;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
        this.transactionTemplate = transactionTemplate;
    }

    public List<BillingController.FeeStructureDto> listFeeStructures() {
        Map<UUID, String> gradeNames = gradeLevelRepository.findAll().stream()
                .collect(Collectors.toMap(GradeLevel::getId, GradeLevel::getName));
        return feeStructureRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(fs -> new BillingController.FeeStructureDto(
                        fs.getId(), fs.getAcademicYearId(), fs.getGradeLevelId(),
                        gradeNames.getOrDefault(fs.getGradeLevelId(), ""),
                        fs.getName(), fs.getAmountMinor(), fs.getCurrency(), fs.getFrequency()
                ))
                .toList();
    }

    @Transactional
    public BillingController.FeeStructureDto createFeeStructure(BillingController.CreateFeeStructureRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        FeeStructure fs = new FeeStructure();
        fs.setId(UUID.randomUUID());
        fs.setTenantId(tenantId);
        fs.setAcademicYearId(req.academicYearId());
        fs.setGradeLevelId(req.gradeLevelId());
        fs.setName(req.name());
        fs.setAmountMinor(req.amountMinor());
        fs.setCurrency(req.currency());
        fs.setFrequency(req.frequency());
        feeStructureRepository.save(fs);

        return listFeeStructures().stream().filter(f -> f.id().equals(fs.getId())).findFirst().orElseThrow();
    }

    public List<BillingController.InvoiceDto> listInvoices() {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("ACCOUNTANT"));
        boolean studentOnly = actor != null && actor.hasRole("STUDENT") && !isStaff;
        boolean parentOnly = actor != null && actor.hasRole("PARENT") && !isStaff && !studentOnly;

        List<Invoice> invoices;
        if (studentOnly) {
            List<UUID> enrIds = studentRepository.findByUserId(actor.userId())
                    .map(s -> enrollmentRepository.findByStudentIdAndStatus(s.getId(), "ENROLLED")
                            .stream().map(Enrollment::getId).toList())
                    .orElse(List.of());
            invoices = enrIds.isEmpty() ? List.of() : invoiceRepository.findByEnrollmentIdInOrderByCreatedAtDesc(enrIds);
        } else if (parentOnly) {
            List<UUID> childIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
            List<UUID> enrIds = childIds.isEmpty() ? List.of() :
                    enrollmentRepository.findByStudentIdInAndStatus(childIds, "ENROLLED")
                            .stream().map(Enrollment::getId).toList();
            invoices = enrIds.isEmpty() ? List.of() : invoiceRepository.findByEnrollmentIdInOrderByCreatedAtDesc(enrIds);
        } else {
            invoices = invoiceRepository.findAllByOrderByCreatedAtDesc();
        }

        Map<UUID, Enrollment> enrollments = enrollmentRepository.findAll().stream()
                .collect(Collectors.toMap(Enrollment::getId, e -> e));
        Map<UUID, Student> students = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getId, s -> s));

        return invoices.stream().map(i -> {
            Enrollment e = enrollments.get(i.getEnrollmentId());
            Student s = e != null ? students.get(e.getStudentId()) : null;
            String studentName = s != null ? s.getFirstName() + " " + s.getLastName() : "";
            return new BillingController.InvoiceDto(
                    i.getId(), i.getInvoiceNo(), i.getEnrollmentId(), studentName,
                    i.getTotalMinor(), i.getPaidMinor(), i.getBalanceMinor(),
                    i.getCurrency(), i.getDueDate(), i.getStatus()
            );
        }).toList();
    }

    @Transactional
    public Map<String, Object> batchGenerateInvoices(BillingController.BatchInvoiceRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        FeeStructure fee = feeStructureRepository.findById(req.feeStructureId())
                .orElseThrow(() -> new DomainNotFoundException("Fee structure not found"));

        SetHolder targetSections = new SetHolder(sectionRepository.findAll().stream()
                .filter(s -> fee.getGradeLevelId().equals(s.getGradeLevelId()))
                .map(Section::getId)
                .collect(Collectors.toSet()));

        List<Enrollment> candidates = enrollmentRepository.findByStatus("ENROLLED").stream()
                .filter(e -> targetSections.ids().contains(e.getSectionId()))
                .filter(e -> !lineItemRepository.existsForEnrollmentFeeAndTerm(e.getId(), fee.getId(), req.termId()))
                .toList();

        for (Enrollment enr : candidates) {
            UUID invoiceId = UUID.randomUUID();
            String invoiceNo = "INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

            Invoice inv = new Invoice();
            inv.setId(invoiceId);
            inv.setTenantId(tenantId);
            inv.setEnrollmentId(enr.getId());
            inv.setTermId(req.termId());
            inv.setInvoiceNo(invoiceNo);
            inv.setTotalMinor(fee.getAmountMinor());
            inv.setPaidMinor(0);
            inv.setBalanceMinor(fee.getAmountMinor());
            inv.setCurrency(fee.getCurrency());
            inv.setDueDate(req.dueDate());
            inv.setStatus("ISSUED");
            invoiceRepository.save(inv);

            InvoiceLineItem item = new InvoiceLineItem();
            item.setId(UUID.randomUUID());
            item.setTenantId(tenantId);
            item.setInvoiceId(invoiceId);
            item.setFeeStructureId(fee.getId());
            item.setDescription(fee.getName());
            item.setAmountMinor(fee.getAmountMinor());
            lineItemRepository.save(item);

            LedgerEntry debit = new LedgerEntry();
            debit.setId(UUID.randomUUID());
            debit.setTenantId(tenantId);
            debit.setInvoiceId(invoiceId);
            debit.setEntryType("INVOICE_DEBIT");
            debit.setAmountMinor(fee.getAmountMinor());
            debit.setReference(invoiceNo);
            ledgerEntryRepository.save(debit);
        }

        tenantLookupService.recordAudit("INVOICES_GENERATED", "fee_structure", req.feeStructureId().toString(),
                "{\"count\":" + candidates.size() + "}");
        log.info("Generated {} invoices for feeStructure={}", candidates.size(), fee.getId());
        return Map.of("generatedCount", candidates.size());
    }

    @Transactional
    public BillingController.PaymentResultDto initiatePayment(String idempotencyKey, BillingController.CheckoutRequest req) {
        UUID tenantId = TenantContext.requireTenantId();

        Optional<Payment> existing = paymentRepository.findByIdempotencyKey(idempotencyKey);
        if (existing.isPresent()) {
            Payment p = existing.get();
            return new BillingController.PaymentResultDto(
                    p.getId(), p.getInvoiceId(), p.getAmountMinor(), p.getStatus(), p.getGatewayTxId());
        }

        Invoice inv = invoiceRepository.findById(req.invoiceId())
                .orElseThrow(() -> new DomainNotFoundException("Invoice not found"));
        if (req.amountMinor() > inv.getBalanceMinor()) {
            throw new DomainConflictException("Payment amount exceeds remaining invoice balance");
        }

        UUID paymentId = UUID.randomUUID();
        String gatewayTxId = "gw_sim_" + UUID.randomUUID().toString().substring(0, 12);

        Payment payment = new Payment();
        payment.setId(paymentId);
        payment.setTenantId(tenantId);
        payment.setInvoiceId(inv.getId());
        payment.setIdempotencyKey(idempotencyKey);
        payment.setGateway("STRIPE_LOCAL");
        payment.setGatewayTxId(gatewayTxId);
        payment.setAmountMinor(req.amountMinor());
        payment.setStatus("SUCCEEDED");
        payment.setPaidAt(OffsetDateTime.now());
        paymentRepository.save(payment);

        applyPaymentToInvoiceAndLedger(tenantId, inv, paymentId, req.amountMinor(), gatewayTxId);
        return new BillingController.PaymentResultDto(paymentId, inv.getId(), req.amountMinor(), "SUCCEEDED", gatewayTxId);
    }

    public Map<String, String> handleStripeWebhook(String signature, String rawPayload) {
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
                transactionTemplate.executeWithoutResult(status -> {
                    if (paymentRepository.existsByIdempotencyKey(idempotencyKey)) {
                        return;
                    }
                    Invoice inv = invoiceRepository.findById(invoiceId)
                            .orElseThrow(() -> new DomainNotFoundException("Invoice not found"));
                    UUID paymentId = UUID.randomUUID();
                    Payment payment = new Payment();
                    payment.setId(paymentId);
                    payment.setTenantId(tenantId);
                    payment.setInvoiceId(invoiceId);
                    payment.setIdempotencyKey(idempotencyKey);
                    payment.setGateway("STRIPE_WEBHOOK");
                    payment.setGatewayTxId(gatewayTxId);
                    payment.setAmountMinor(amountMinor);
                    payment.setStatus("SUCCEEDED");
                    payment.setPaidAt(OffsetDateTime.now());
                    paymentRepository.save(payment);

                    applyPaymentToInvoiceAndLedger(tenantId, inv, paymentId, amountMinor, gatewayTxId);
                });
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Webhook processing failed", t);
        }

        return Map.of("status", "processed");
    }

    public List<BillingController.LedgerEntryDto> listLedger() {
        Map<UUID, String> invoiceNos = invoiceRepository.findAll().stream()
                .collect(Collectors.toMap(Invoice::getId, Invoice::getInvoiceNo));
        return ledgerEntryRepository.findAllByOrderByPostedAtDesc(PageRequest.of(0, 100)).stream()
                .map(le -> new BillingController.LedgerEntryDto(
                        le.getId(), invoiceNos.getOrDefault(le.getInvoiceId(), ""),
                        le.getEntryType(), le.getAmountMinor(), le.getReference(), le.getPostedAt()
                ))
                .toList();
    }

    public List<BillingController.ExpenseDto> listExpenses() {
        Map<UUID, String> userNames = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        return expenseRepository.findAllByOrderByExpenseDateDesc(PageRequest.of(0, 100)).stream()
                .map(e -> new BillingController.ExpenseDto(
                        e.getId(), e.getCategory(), e.getDescription(), e.getAmountMinor(),
                        e.getCurrency(), e.getExpenseDate(), userNames.getOrDefault(e.getRecordedBy(), "")
                ))
                .toList();
    }

    @Transactional
    public BillingController.ExpenseDto createExpense(BillingController.CreateExpenseRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();

        Expense exp = new Expense();
        exp.setId(UUID.randomUUID());
        exp.setTenantId(tenantId);
        exp.setCategory(req.category());
        exp.setDescription(req.description());
        exp.setAmountMinor(req.amountMinor());
        exp.setCurrency(req.currency());
        exp.setExpenseDate(req.expenseDate());
        exp.setRecordedBy(actor.userId());
        expenseRepository.save(exp);

        tenantLookupService.recordAudit("EXPENSE_RECORDED", "expense", exp.getId().toString(),
                "{\"category\":\"" + req.category() + "\",\"amountMinor\":" + req.amountMinor() + "}");
        log.info("Recorded expense category={} amountMinor={}", req.category(), req.amountMinor());
        return listExpenses().stream().filter(e -> e.id().equals(exp.getId())).findFirst().orElseThrow();
    }

    public BillingController.FinancialReportDto getFinancialReport() {
        List<Invoice> allInvoices = invoiceRepository.findAll();
        long invoiced = allInvoices.stream().mapToLong(Invoice::getTotalMinor).sum();
        long collected = allInvoices.stream().mapToLong(Invoice::getPaidMinor).sum();
        long pending = allInvoices.stream().mapToLong(Invoice::getBalanceMinor).sum();
        long expenses = expenseRepository.findAll().stream().mapToLong(Expense::getAmountMinor).sum();
        return new BillingController.FinancialReportDto(invoiced, collected, pending, expenses, collected - expenses);
    }

    private void applyPaymentToInvoiceAndLedger(
            UUID tenantId, Invoice inv, UUID paymentId, long amountMinor, String reference) {
        long newPaid = inv.getPaidMinor() + amountMinor;
        long newBalance = Math.max(0, inv.getBalanceMinor() - amountMinor);
        inv.setPaidMinor(newPaid);
        inv.setBalanceMinor(newBalance);
        inv.setStatus(newBalance <= 0 ? "PAID" : "PARTIAL");
        invoiceRepository.save(inv);

        LedgerEntry credit = new LedgerEntry();
        credit.setId(UUID.randomUUID());
        credit.setTenantId(tenantId);
        credit.setInvoiceId(inv.getId());
        credit.setPaymentId(paymentId);
        credit.setEntryType("PAYMENT_CREDIT");
        credit.setAmountMinor(-amountMinor);
        credit.setReference(reference);
        ledgerEntryRepository.save(credit);

        enrollmentRepository.findById(inv.getEnrollmentId()).ifPresent(enr -> {
            List<UUID> guardianIds = studentGuardianLinkRepository.findByStudentId(enr.getStudentId()).stream()
                    .map(StudentGuardianLink::getGuardianId)
                    .toList();
            if (guardianIds.isEmpty()) return;

            for (Guardian g : guardianRepository.findAllById(guardianIds)) {
                try {
                    String msg = objectMapper.writeValueAsString(Map.of(
                            "eventType", "PAYMENT_RECEIPT",
                            "tenantId", tenantId.toString(),
                            "recipientEmail", g.getEmail(),
                            "subject", "Fee Payment Receipt (" + reference + ")",
                            "body", "Thank you. Payment of " + (amountMinor / 100.0) + " has been recorded."
                    ));
                    snsClient.publish(PublishRequest.builder()
                            .topicArn(domainEventsTopicArn)
                            .message(msg)
                            .build());
                } catch (Exception ex) {
                    log.warn("Failed to publish payment receipt for {}: {}", g.getEmail(), ex.getMessage());
                }
            }
        });
    }

    private String fetchWebhookSecret() {
        try {
            String raw = secretsManagerClient.getSecretValue(GetSecretValueRequest.builder()
                    .secretId(appSecretName)
                    .build()).secretString();
            return objectMapper.readTree(raw).path("paymentWebhookSecret").asString("whsec_local_demo_secret");
        } catch (Exception ex) {
            log.warn("Falling back to default local webhook secret: {}", ex.getMessage());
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

    private record SetHolder(java.util.Set<UUID> ids) {}
}
