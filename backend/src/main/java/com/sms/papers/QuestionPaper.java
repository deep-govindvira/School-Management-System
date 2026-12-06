package com.sms.papers;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "question_papers")
public class QuestionPaper {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "class_id", nullable = false)
    private UUID classId;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "subject_name", nullable = false, length = 120)
    private String subjectName;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String instructions;

    @Column(name = "source_file_name", length = 255)
    private String sourceFileName;

    @Column(name = "source_mime_type", length = 120)
    private String sourceMimeType;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes = 30;

    @Column(name = "total_marks", nullable = false)
    private int totalMarks;

    @Column(nullable = false, length = 20)
    private String status = "DRAFT";

    @Column(name = "quiz_enabled", nullable = false)
    private boolean quizEnabled = true;

    @Column(name = "show_answers_to_students", nullable = false)
    private boolean showAnswersToStudents;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getClassId() { return classId; }
    public void setClassId(UUID classId) { this.classId = classId; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public String getSubjectName() { return subjectName; }
    public void setSubjectName(String subjectName) { this.subjectName = subjectName; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
    public String getSourceFileName() { return sourceFileName; }
    public void setSourceFileName(String sourceFileName) { this.sourceFileName = sourceFileName; }
    public String getSourceMimeType() { return sourceMimeType; }
    public void setSourceMimeType(String sourceMimeType) { this.sourceMimeType = sourceMimeType; }
    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    public int getTotalMarks() { return totalMarks; }
    public void setTotalMarks(int totalMarks) { this.totalMarks = totalMarks; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public boolean isQuizEnabled() { return quizEnabled; }
    public void setQuizEnabled(boolean quizEnabled) { this.quizEnabled = quizEnabled; }
    public boolean isShowAnswersToStudents() { return showAnswersToStudents; }
    public void setShowAnswersToStudents(boolean showAnswersToStudents) { this.showAnswersToStudents = showAnswersToStudents; }
    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
