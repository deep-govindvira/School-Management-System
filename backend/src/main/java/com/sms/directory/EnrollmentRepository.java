package com.sms.directory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EnrollmentRepository extends JpaRepository<Enrollment, UUID> {
    List<Enrollment> findByStatus(String status);
    List<Enrollment> findBySectionIdAndStatus(UUID sectionId, String status);
    List<Enrollment> findByStudentIdAndStatus(UUID studentId, String status);
    List<Enrollment> findByStudentIdInAndStatus(List<UUID> studentIds, String status);
}
