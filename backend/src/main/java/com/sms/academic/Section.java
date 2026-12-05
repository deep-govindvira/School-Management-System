package com.sms.academic;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "sections")
public class Section {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "academic_year_id", nullable = false)
    private UUID academicYearId;

    @Column(name = "grade_level_id", nullable = false)
    private UUID gradeLevelId;

    @Column(nullable = false, length = 32)
    private String name;

    @Column(name = "homeroom_teacher_id")
    private UUID homeroomTeacherId;

    @Column(nullable = false)
    private int capacity = 40;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getAcademicYearId() { return academicYearId; }
    public void setAcademicYearId(UUID academicYearId) { this.academicYearId = academicYearId; }
    public UUID getGradeLevelId() { return gradeLevelId; }
    public void setGradeLevelId(UUID gradeLevelId) { this.gradeLevelId = gradeLevelId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public UUID getHomeroomTeacherId() { return homeroomTeacherId; }
    public void setHomeroomTeacherId(UUID homeroomTeacherId) { this.homeroomTeacherId = homeroomTeacherId; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
}
