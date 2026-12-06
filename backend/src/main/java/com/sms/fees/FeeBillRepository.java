package com.sms.fees;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface FeeBillRepository extends JpaRepository<FeeBill, UUID> {
    List<FeeBill> findAllByOrderByCreatedAtDesc();

    List<FeeBill> findByEnrollmentIdInOrderByCreatedAtDesc(List<UUID> enrollmentIds);
}
