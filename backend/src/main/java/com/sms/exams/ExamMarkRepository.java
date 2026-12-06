package com.sms.exams;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamMarkRepository extends JpaRepository<ExamMark, UUID> {
    List<ExamMark> findAllByOrderByExamNameAscSubjectNameAsc();
    List<ExamMark> findByClassIdAndExamNameIgnoreCaseAndSubjectNameIgnoreCase(
            UUID classId, String examName, String subjectName);
    Optional<ExamMark> findByEnrollmentIdAndExamNameIgnoreCaseAndSubjectNameIgnoreCase(
            UUID enrollmentId, String examName, String subjectName);
    List<ExamMark> findByEnrollmentIdInOrderByExamNameAscSubjectNameAsc(List<UUID> enrollmentIds);
}
