package com.sms.gradebook;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "assessments")
public class Assessment {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "section_subject_id", nullable = false)
    private UUID sectionSubjectId;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(name = "assessment_type", nullable = false, length = 32)
    private String assessmentType;

    @Column(name = "max_marks", nullable = false, precision = 6, scale = 2)
    private BigDecimal maxMarks;

    @Column(name = "weight_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal weightPct = new BigDecimal("100.00");

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Version
    private long version;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getTermId() { return termId; }
    public void setTermId(UUID termId) { this.termId = termId; }
    public UUID getSectionSubjectId() { return sectionSubjectId; }
    public void setSectionSubjectId(UUID sectionSubjectId) { this.sectionSubjectId = sectionSubjectId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getAssessmentType() { return assessmentType; }
    public void setAssessmentType(String assessmentType) { this.assessmentType = assessmentType; }
    public BigDecimal getMaxMarks() { return maxMarks; }
    public void setMaxMarks(BigDecimal maxMarks) { this.maxMarks = maxMarks; }
    public BigDecimal getWeightPct() { return weightPct; }
    public void setWeightPct(BigDecimal weightPct) { this.weightPct = weightPct; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
}
