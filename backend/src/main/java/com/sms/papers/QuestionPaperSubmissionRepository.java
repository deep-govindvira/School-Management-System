package com.sms.papers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuestionPaperSubmissionRepository extends JpaRepository<QuestionPaperSubmission, UUID> {
    Optional<QuestionPaperSubmission> findByPaperIdAndEnrollmentId(UUID paperId, UUID enrollmentId);
    List<QuestionPaperSubmission> findByPaperIdOrderBySubmittedAtDesc(UUID paperId);
    List<QuestionPaperSubmission> findByPaperIdInAndEnrollmentIdIn(Collection<UUID> paperIds, Collection<UUID> enrollmentIds);
}
