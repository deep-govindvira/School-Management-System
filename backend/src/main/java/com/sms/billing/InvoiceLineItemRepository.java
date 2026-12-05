package com.sms.billing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.UUID;

public interface InvoiceLineItemRepository extends JpaRepository<InvoiceLineItem, UUID> {
    @Query("SELECT COUNT(ili) > 0 FROM InvoiceLineItem ili JOIN Invoice i ON i.id = ili.invoiceId WHERE i.enrollmentId = :enrollmentId AND ili.feeStructureId = :feeStructureId AND i.termId = :termId")
    boolean existsForEnrollmentFeeAndTerm(UUID enrollmentId, UUID feeStructureId, UUID termId);
}
