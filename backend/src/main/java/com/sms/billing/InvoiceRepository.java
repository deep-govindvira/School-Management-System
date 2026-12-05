package com.sms.billing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {
    List<Invoice> findAllByOrderByCreatedAtDesc();
    List<Invoice> findByEnrollmentIdInOrderByCreatedAtDesc(List<UUID> enrollmentIds);

    @Query("SELECT COALESCE(SUM(i.balanceMinor), 0) FROM Invoice i WHERE i.balanceMinor > 0")
    long sumPendingBalanceMinor();

    @Query("SELECT COALESCE(SUM(i.balanceMinor), 0) FROM Invoice i WHERE i.enrollmentId IN :enrollmentIds AND i.balanceMinor > 0")
    long sumPendingBalanceMinorByEnrollmentIds(List<UUID> enrollmentIds);
}
