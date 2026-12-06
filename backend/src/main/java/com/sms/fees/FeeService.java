package com.sms.fees;

import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FeeService {

    private final FeeBillRepository feeBillRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public FeeService(
            FeeBillRepository feeBillRepository,
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.feeBillRepository = feeBillRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public FeeController.FeeLedgerOverview listOverview() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaffFinance = actor != null && (actor.hasRole("ACCOUNTANT") || actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN"));

        List<StudentEnrollment> allEnrollments = enrollmentRepository.findAllByOrderByRollNumberAsc();
        Map<UUID, StudentEnrollment> enrollmentsById = allEnrollments.stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<FeeBill> bills;
        if (isStaffFinance) {
            bills = feeBillRepository.findAllByOrderByCreatedAtDesc();
        } else {
            List<UUID> visibleEnrollmentIds = actor == null ? List.of() :
                    (actor.hasRole("PARENT")
                            ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                            : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of()));
            bills = visibleEnrollmentIds.isEmpty() ? List.of() :
                    feeBillRepository.findByEnrollmentIdInOrderByCreatedAtDesc(visibleEnrollmentIds);
        }

        long totalMinor = bills.stream().mapToLong(FeeBill::getAmountMinor).sum();
        long collectedMinor = bills.stream().filter(b -> "PAID".equals(b.getStatus())).mapToLong(FeeBill::getAmountMinor).sum();
        long pendingMinor = totalMinor - collectedMinor;

        List<FeeController.FeeBillSummary> billDtos = bills.stream()
                .map(b -> toSummary(b, enrollmentsById, classesById, usersById))
                .toList();

        List<FeeController.EnrollmentOption> enrollmentOptions = isStaffFinance ? allEnrollments.stream()
                .map(e -> {
                    User st = usersById.get(e.getStudentUserId());
                    SchoolClass sc = classesById.get(e.getClassId());
                    return new FeeController.EnrollmentOption(
                            e.getId(),
                            (st != null ? st.getFullName() : "Student") + " (" + e.getRollNumber() + " · "
                                    + (sc != null ? sc.getGradeName() + "-" + sc.getSectionName() : "") + ")"
                    );
                })
                .toList() : List.of();

        List<FeeController.ClassOption> classOptions = isStaffFinance ? classesById.values().stream()
                .sorted((a, b) -> (b.getAcademicYear() + a.getGradeName() + a.getSectionName())
                        .compareToIgnoreCase(a.getAcademicYear() + b.getGradeName() + b.getSectionName()))
                .map(c -> new FeeController.ClassOption(
                        c.getId(), c.getGradeName() + " - " + c.getSectionName() + " (" + c.getAcademicYear() + ")"))
                .toList() : List.of();

        return new FeeController.FeeLedgerOverview(totalMinor, collectedMinor, pendingMinor, billDtos, enrollmentOptions, classOptions);
    }

    @Transactional
    public FeeController.FeeBillSummary createBill(FeeController.CreateFeeBillRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        StudentEnrollment en = enrollmentRepository.findById(req.enrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Student enrollment not found"));

        long amountMinor = req.amountInr() * 100L;
        String billNo = "FEE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        FeeBill bill = new FeeBill();
        bill.setId(UUID.randomUUID());
        bill.setTenantId(tenantId);
        bill.setEnrollmentId(en.getId());
        bill.setBillNo(billNo);
        bill.setTitle(req.title().trim());
        bill.setAmountMinor(amountMinor);
        bill.setDueDate(req.dueDate());
        bill.setStatus("PENDING");
        bill.setCreatedByUserId(actor != null ? actor.userId() : null);
        FeeBill saved = feeBillRepository.saveAndFlush(bill);

        auditService.record("FEE_BILL_ISSUED", "FEE_BILL", saved.getId().toString(),
                billNo + ": " + saved.getTitle() + " (INR " + req.amountInr() + ")");
        return toSummary(saved,
                Map.of(en.getId(), en),
                classRepository.findById(en.getClassId()).map(c -> Map.of(c.getId(), c)).orElse(Map.of()),
                userRepository.findById(en.getStudentUserId()).map(u -> Map.of(u.getId(), u)).orElse(Map.of()));
    }

    @Transactional
    public FeeController.BulkClassIssueResult issueToClass(FeeController.BulkClassFeeRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));
        List<StudentEnrollment> roster = enrollmentRepository.findByClassIdOrderByRollNumberAsc(sc.getId());
        if (roster.isEmpty()) {
            throw new DomainConflictException("No enrolled students found in " + sc.getGradeName() + " - " + sc.getSectionName());
        }

        long amountMinor = req.amountInr() * 100L;
        String title = req.title().trim();
        int issuedCount = 0;
        for (StudentEnrollment en : roster) {
            FeeBill bill = new FeeBill();
            bill.setId(UUID.randomUUID());
            bill.setTenantId(tenantId);
            bill.setEnrollmentId(en.getId());
            bill.setBillNo("FEE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            bill.setTitle(title);
            bill.setAmountMinor(amountMinor);
            bill.setDueDate(req.dueDate());
            bill.setStatus("PENDING");
            bill.setCreatedByUserId(actor != null ? actor.userId() : null);
            feeBillRepository.save(bill);
            issuedCount++;
        }

        auditService.record("FEE_BULK_CLASS_ISSUED", "FEE_BILL", sc.getId().toString(),
                "Issued '" + title + "' (INR " + req.amountInr() + ") to " + issuedCount
                        + " student(s) in " + sc.getGradeName() + "-" + sc.getSectionName());
        return new FeeController.BulkClassIssueResult(issuedCount);
    }

    @Transactional
    public FeeController.FeeBillSummary payBill(UUID billId, String paymentRef) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        FeeBill bill = feeBillRepository.findById(billId)
                .orElseThrow(() -> new DomainNotFoundException("Fee bill not found"));
        StudentEnrollment en = enrollmentRepository.findById(bill.getEnrollmentId())
                .orElseThrow(() -> new DomainNotFoundException("Enrollment not found"));

        boolean isStaffFinance = actor != null && (actor.hasRole("ACCOUNTANT") || actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN"));
        if (!isStaffFinance) {
            boolean ownsBill = actor != null && (actor.userId().equals(en.getStudentUserId()) || actor.userId().equals(en.getParentUserId()));
            if (!ownsBill) {
                throw new AccessDeniedException("You are not authorized to pay this fee bill");
            }
        }
        if ("PAID".equals(bill.getStatus())) {
            throw new DomainConflictException("Fee bill is already paid");
        }

        String ref = paymentRef != null && !paymentRef.isBlank()
                ? paymentRef.trim()
                : "UPI-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        bill.setStatus("PAID");
        bill.setPaidAt(OffsetDateTime.now());
        bill.setPaymentRef(ref);
        FeeBill saved = feeBillRepository.saveAndFlush(bill);

        auditService.record("FEE_BILL_PAID", "FEE_BILL", saved.getId().toString(),
                saved.getBillNo() + " paid (" + ref + ")");
        return toSummary(saved,
                Map.of(en.getId(), en),
                classRepository.findById(en.getClassId()).map(c -> Map.of(c.getId(), c)).orElse(Map.of()),
                userRepository.findById(en.getStudentUserId()).map(u -> Map.of(u.getId(), u)).orElse(Map.of()));
    }

    @Transactional
    public void deleteBill(UUID billId) {
        FeeBill bill = feeBillRepository.findById(billId)
                .orElseThrow(() -> new DomainNotFoundException("Fee bill not found"));
        if ("PAID".equals(bill.getStatus())) {
            throw new DomainConflictException("Paid fee bills cannot be deleted");
        }
        feeBillRepository.delete(bill);
        auditService.record("FEE_BILL_DELETED", "FEE_BILL", billId.toString(), "Deleted " + bill.getBillNo());
    }

    private static FeeController.FeeBillSummary toSummary(
            FeeBill b,
            Map<UUID, StudentEnrollment> enrollmentsById,
            Map<UUID, SchoolClass> classesById,
            Map<UUID, User> usersById) {
        StudentEnrollment en = enrollmentsById.get(b.getEnrollmentId());
        SchoolClass sc = en != null ? classesById.get(en.getClassId()) : null;
        User st = en != null ? usersById.get(en.getStudentUserId()) : null;
        return new FeeController.FeeBillSummary(
                b.getId(),
                b.getBillNo(),
                b.getTitle(),
                st != null ? st.getFullName() : "Student",
                en != null ? en.getRollNumber() : "",
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                b.getAmountMinor(),
                b.getDueDate(),
                b.getStatus(),
                b.getPaidAt(),
                b.getPaymentRef()
        );
    }
}
