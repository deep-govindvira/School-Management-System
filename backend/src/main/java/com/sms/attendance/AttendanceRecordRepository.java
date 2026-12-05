package com.sms.attendance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, UUID> {
    List<AttendanceRecord> findBySessionId(UUID sessionId);
    Optional<AttendanceRecord> findBySessionIdAndEnrollmentId(UUID sessionId, UUID enrollmentId);
    List<AttendanceRecord> findByEnrollmentIdIn(List<UUID> enrollmentIds);
    List<AttendanceRecord> findByEnrollmentId(UUID enrollmentId);
}
