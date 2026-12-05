package com.sms.academic;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface HomeworkRepository extends JpaRepository<Homework, UUID> {
    List<Homework> findAllByOrderByDueDateAsc();
    List<Homework> findBySectionSubjectIdInOrderByDueDateAsc(List<UUID> sectionSubjectIds);
}
