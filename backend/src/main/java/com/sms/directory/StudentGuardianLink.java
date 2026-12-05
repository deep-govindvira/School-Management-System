package com.sms.directory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "student_guardian_links")
public class StudentGuardianLink {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "guardian_id", nullable = false)
    private UUID guardianId;

    @Column(nullable = false, length = 40)
    private String relationship = "GUARDIAN";

    @Column(name = "is_primary_payer", nullable = false)
    private boolean isPrimaryPayer;

    @Column(name = "can_pickup", nullable = false)
    private boolean canPickup = true;

    @Column(name = "receives_academic_alerts", nullable = false)
    private boolean receivesAcademicAlerts = true;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getStudentId() { return studentId; }
    public void setStudentId(UUID studentId) { this.studentId = studentId; }
    public UUID getGuardianId() { return guardianId; }
    public void setGuardianId(UUID guardianId) { this.guardianId = guardianId; }
    public String getRelationship() { return relationship; }
    public void setRelationship(String relationship) { this.relationship = relationship; }
    public boolean isPrimaryPayer() { return isPrimaryPayer; }
    public void setPrimaryPayer(boolean primaryPayer) { isPrimaryPayer = primaryPayer; }
    public boolean isReceivesAcademicAlerts() { return receivesAcademicAlerts; }
    public void setReceivesAcademicAlerts(boolean receivesAcademicAlerts) { this.receivesAcademicAlerts = receivesAcademicAlerts; }
}
