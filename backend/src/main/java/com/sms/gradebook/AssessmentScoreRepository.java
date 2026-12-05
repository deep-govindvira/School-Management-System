package com.sms.gradebook;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssessmentScoreRepository extends JpaRepository<AssessmentScore, UUID> {
    List<AssessmentScore> findByAssessmentId(UUID assessmentId);
    Optional<AssessmentScore> findByAssessmentIdAndEnrollmentId(UUID assessmentId, UUID enrollmentId);
    List<AssessmentScore> findByEnrollmentIdIn(List<UUID> enrollmentIds);
    List<AssessmentScore> findByEnrollmentId(UUID enrollmentId);
}
