package com.sms.remarks;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface StudentRemarkRepository extends JpaRepository<StudentRemark, UUID> {
    List<StudentRemark> findAllByOrderByCreatedAtDesc();
    List<StudentRemark> findByEnrollmentIdInOrderByCreatedAtDesc(List<UUID> enrollmentIds);
}
