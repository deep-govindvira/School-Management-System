package com.sms.gradebook;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReportCardRepository extends JpaRepository<ReportCard, UUID> {
    List<ReportCard> findAllByOrderByCreatedAtDesc();
    List<ReportCard> findByEnrollmentIdInOrderByCreatedAtDesc(List<UUID> enrollmentIds);
    Optional<ReportCard> findByEnrollmentIdAndTermId(UUID enrollmentId, UUID termId);
}
