package com.sms.papers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QuestionPaperSubmissionAnswerRepository extends JpaRepository<QuestionPaperSubmissionAnswer, UUID> {
    List<QuestionPaperSubmissionAnswer> findBySubmissionId(UUID submissionId);
    List<QuestionPaperSubmissionAnswer> findBySubmissionIdIn(Collection<UUID> submissionIds);
}
