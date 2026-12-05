package com.sms.directory;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface StudentGuardianLinkRepository extends JpaRepository<StudentGuardianLink, UUID> {
    List<StudentGuardianLink> findByStudentIdAndReceivesAcademicAlertsTrue(UUID studentId);
    List<StudentGuardianLink> findByStudentId(UUID studentId);

    @Query("SELECT DISTINCT sgl.studentId FROM StudentGuardianLink sgl JOIN Guardian g ON g.id = sgl.guardianId WHERE g.userId = :userId")
    List<UUID> findLinkedStudentIdsByGuardianUserId(UUID userId);
}
