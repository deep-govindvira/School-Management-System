package com.sms.enrollments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, UUID> {
    List<StudentEnrollment> findAllByOrderByRollNumberAsc();

    List<StudentEnrollment> findByClassIdOrderByRollNumberAsc(UUID classId);

    Optional<StudentEnrollment> findByStudentUserId(UUID studentUserId);

    List<StudentEnrollment> findByParentUserId(UUID parentUserId);

    boolean existsByStudentUserId(UUID studentUserId);

    boolean existsByClassIdAndRollNumberIgnoreCase(UUID classId, String rollNumber);
}
