package com.sms.papers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QuestionPaperItemRepository extends JpaRepository<QuestionPaperItem, UUID> {
    List<QuestionPaperItem> findByPaperIdOrderBySortOrderAscCreatedAtAsc(UUID paperId);
    List<QuestionPaperItem> findByPaperIdAndApprovedTrueOrderBySortOrderAscCreatedAtAsc(UUID paperId);
    List<QuestionPaperItem> findByPaperIdIn(Collection<UUID> paperIds);
}
