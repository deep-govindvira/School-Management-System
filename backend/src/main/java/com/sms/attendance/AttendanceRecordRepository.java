package com.sms.attendance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, UUID> {
    List<AttendanceRecord> findByClassIdAndAttendanceDate(UUID classId, LocalDate attendanceDate);

    Optional<AttendanceRecord> findByEnrollmentIdAndAttendanceDate(UUID enrollmentId, LocalDate attendanceDate);

    List<AttendanceRecord> findByEnrollmentIdInOrderByAttendanceDateDesc(List<UUID> enrollmentIds);
}
