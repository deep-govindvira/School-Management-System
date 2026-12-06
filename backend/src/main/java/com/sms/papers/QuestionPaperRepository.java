package com.sms.papers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QuestionPaperRepository extends JpaRepository<QuestionPaper, UUID> {
    List<QuestionPaper> findAllByOrderByCreatedAtDesc();
    List<QuestionPaper> findByClassIdInAndStatusOrderByCreatedAtDesc(Collection<UUID> classIds, String status);
    List<QuestionPaper> findByClassIdOrderByCreatedAtDesc(UUID classId);
}
