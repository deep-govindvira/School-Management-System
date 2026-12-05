package com.sms.attendance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, UUID> {
    Optional<AttendanceSession> findBySectionIdAndSessionDateAndSubjectAllocationIdIsNull(UUID sectionId, LocalDate sessionDate);
    long countBySessionDate(LocalDate sessionDate);
}
