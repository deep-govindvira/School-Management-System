package com.sms.assignments;

import com.sms.ai.KnowledgeChunkService;
import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AssignmentService {

    private final ClassAssignmentRepository assignmentRepository;
    private final SchoolClassRepository classRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final KnowledgeChunkService knowledgeChunkService;

    public AssignmentService(
            ClassAssignmentRepository assignmentRepository,
            SchoolClassRepository classRepository,
            StudentEnrollmentRepository enrollmentRepository,
            UserRepository userRepository,
            AuditService auditService,
            KnowledgeChunkService knowledgeChunkService) {
        this.assignmentRepository = assignmentRepository;
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.knowledgeChunkService = knowledgeChunkService;
    }

    public AssignmentController.AssignmentsOverview listAssignments(UUID requestedClassId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL") || actor.hasRole("TEACHER"));
        boolean isParent = actor != null && actor.hasRole("PARENT");

        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        Map<UUID, SchoolClass> classesById = allClasses.stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<SchoolClass> visibleClasses;
        if (isStaff) {
            visibleClasses = allClasses;
        } else if (isParent) {
            Set<UUID> childClassIds = enrollmentRepository.findByParentUserId(actor.userId()).stream()
                    .map(StudentEnrollment::getClassId)
                    .collect(Collectors.toSet());
            visibleClasses = allClasses.stream().filter(c -> childClassIds.contains(c.getId())).toList();
        } else {
            Set<UUID> myClassIds = actor == null ? Set.of() :
                    enrollmentRepository.findByStudentUserId(actor.userId())
                            .map(StudentEnrollment::getClassId)
                            .map(Set::of)
                            .orElse(Set.of());
            visibleClasses = allClasses.stream().filter(c -> myClassIds.contains(c.getId())).toList();
        }

        List<UUID> visibleClassIds = visibleClasses.stream().map(SchoolClass::getId).toList();
        List<ClassAssignment> items;
        if (requestedClassId != null && visibleClassIds.contains(requestedClassId)) {
            items = assignmentRepository.findByClassIdInOrderByDueDateAsc(List.of(requestedClassId));
        } else if (isStaff) {
            items = assignmentRepository.findAllByOrderByDueDateAsc();
        } else {
            items = visibleClassIds.isEmpty()
                    ? List.of()
                    : assignmentRepository.findByClassIdInOrderByDueDateAsc(visibleClassIds);
        }

        List<AssignmentController.AssignmentSummary> summaries = items.stream()
                .map(a -> {
                    SchoolClass sc = classesById.get(a.getClassId());
                    User creator = a.getAssignedByUserId() != null ? usersById.get(a.getAssignedByUserId()) : null;
                    boolean mine = actor != null && actor.userId().equals(a.getAssignedByUserId());
                    return new AssignmentController.AssignmentSummary(
                            a.getId(),
                            a.getClassId(),
                            sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                            a.getSubjectName(),
                            a.getTitle(),
                            a.getDescription(),
                            a.getDueDate(),
                            creator != null ? creator.getFullName() : "Teacher",
                            mine
                    );
                })
                .toList();

        List<AssignmentController.ClassOption> classOptions = visibleClasses.stream()
                .map(c -> new AssignmentController.ClassOption(c.getId(), c.getGradeName() + " - " + c.getSectionName()))
                .toList();

        return new AssignmentController.AssignmentsOverview(summaries, classOptions);
    }

    @Transactional
    public AssignmentController.AssignmentSummary createAssignment(AssignmentController.CreateAssignmentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();

        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));

        ClassAssignment item = new ClassAssignment();
        item.setId(UUID.randomUUID());
        item.setTenantId(tenantId);
        item.setClassId(sc.getId());
        item.setSubjectName(req.subjectName().trim());
        item.setTitle(req.title().trim());
        item.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        item.setDueDate(req.dueDate());
        item.setAssignedByUserId(actor != null ? actor.userId() : null);
        ClassAssignment saved = assignmentRepository.save(item);

        auditService.record("ASSIGNMENT_POSTED", "ASSIGNMENT", saved.getId().toString(),
                "Posted '" + saved.getTitle() + "' for " + sc.getGradeName() + "-" + sc.getSectionName()
                        + " (" + saved.getSubjectName() + ", due " + saved.getDueDate() + ")");
        knowledgeChunkService.upsertSourceChunk(
                tenantId, "ASSIGNMENT", saved.getId(), sc.getId(), saved.getTitle(),
                "Homework (" + sc.getGradeName() + " - " + sc.getSectionName() + ", " + saved.getSubjectName()
                        + ", due " + saved.getDueDate() + "): " + saved.getTitle()
                        + (saved.getDescription() != null ? " - " + saved.getDescription() : ""));

        return new AssignmentController.AssignmentSummary(
                saved.getId(),
                sc.getId(),
                sc.getGradeName() + " - " + sc.getSectionName(),
                saved.getSubjectName(),
                saved.getTitle(),
                saved.getDescription(),
                saved.getDueDate(),
                actor != null ? actor.fullName() : "Teacher",
                true
        );
    }

    @Transactional
    public void deleteAssignment(UUID id) {
        ClassAssignment item = assignmentRepository.findById(id)
                .orElseThrow(() -> new DomainNotFoundException("Assignment not found"));
        assignmentRepository.delete(item);
        knowledgeChunkService.deleteSourceChunk(item.getTenantId(), "ASSIGNMENT", id);
        auditService.record("ASSIGNMENT_DELETED", "ASSIGNMENT", id.toString(),
                "Deleted assignment '" + item.getTitle() + "'");
    }
}
