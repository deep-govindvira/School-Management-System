package com.sms.attendance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "attendance_sessions")
public class AttendanceSession {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "section_id", nullable = false)
    private UUID sectionId;

    @Column(name = "subject_allocation_id")
    private UUID subjectAllocationId;

    @Column(name = "session_date", nullable = false)
    private LocalDate sessionDate;

    @Column(name = "marked_by_user_id", nullable = false)
    private UUID markedByUserId;

    @Column(name = "lock_status", nullable = false, length = 20)
    private String lockStatus = "OPEN";

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getSectionId() { return sectionId; }
    public void setSectionId(UUID sectionId) { this.sectionId = sectionId; }
    public UUID getSubjectAllocationId() { return subjectAllocationId; }
    public void setSubjectAllocationId(UUID subjectAllocationId) { this.subjectAllocationId = subjectAllocationId; }
    public LocalDate getSessionDate() { return sessionDate; }
    public void setSessionDate(LocalDate sessionDate) { this.sessionDate = sessionDate; }
    public UUID getMarkedByUserId() { return markedByUserId; }
    public void setMarkedByUserId(UUID markedByUserId) { this.markedByUserId = markedByUserId; }
}
