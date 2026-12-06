package com.sms.timetable;

import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.identity.RoleRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.identity.UserRoleAssignmentRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class TimetableService {

    private static final List<String> DAY_ORDER = List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY");
    private static final Set<String> VALID_DAYS = Set.copyOf(DAY_ORDER);

    private final ClassTimetableSlotRepository slotRepository;
    private final SchoolClassRepository classRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final AuditService auditService;

    public TimetableService(
            ClassTimetableSlotRepository slotRepository,
            SchoolClassRepository classRepository,
            StudentEnrollmentRepository enrollmentRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            AuditService auditService) {
        this.slotRepository = slotRepository;
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.auditService = auditService;
    }

    public TimetableController.TimetableOverview getTimetable(UUID requestedClassId) {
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

        UUID selectedClassId = requestedClassId != null
                && visibleClasses.stream().anyMatch(c -> c.getId().equals(requestedClassId))
                ? requestedClassId
                : (visibleClasses.isEmpty() ? null : visibleClasses.getFirst().getId());

        List<ClassTimetableSlot> slots = selectedClassId == null ? List.of() :
                slotRepository.findByClassIdOrderByPeriodNoAsc(selectedClassId).stream()
                        .sorted(Comparator.comparingInt((ClassTimetableSlot s) -> DAY_ORDER.indexOf(s.getDayOfWeek()))
                                .thenComparingInt(ClassTimetableSlot::getPeriodNo))
                        .toList();

        UUID currentUserId = actor != null ? actor.userId() : null;
        List<TimetableController.TimetableSlotSummary> slotDtos = slots.stream()
                .map(s -> toSummary(s, classesById, usersById, currentUserId))
                .toList();

        List<TimetableController.ClassOption> classOptions = visibleClasses.stream()
                .map(c -> new TimetableController.ClassOption(
                        c.getId(), c.getGradeName() + " - " + c.getSectionName() + " (" + c.getAcademicYear() + ")"))
                .toList();

        List<TimetableController.TeacherOption> teacherOptions = (actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL")))
                ? userRoleAssignmentRepository.findUsersByRoleCode("TEACHER").stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .map(u -> new TimetableController.TeacherOption(u.getId(), u.getFullName()))
                .toList()
                : List.of();

        return new TimetableController.TimetableOverview(selectedClassId, slotDtos, classOptions, teacherOptions);
    }

    @Transactional
    public TimetableController.TimetableSlotSummary createSlot(TimetableController.CreateSlotRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String day = req.dayOfWeek().trim().toUpperCase();
        if (!VALID_DAYS.contains(day)) {
            throw new IllegalArgumentException("Day must be MONDAY through SATURDAY");
        }

        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));
        if (slotRepository.existsByClassIdAndDayOfWeekAndPeriodNo(sc.getId(), day, req.periodNo())) {
            throw new DomainConflictException(day + " Period " + req.periodNo() + " already exists for this class");
        }

        User teacher = null;
        if (req.teacherUserId() != null) {
            teacher = userRepository.findById(req.teacherUserId())
                    .orElseThrow(() -> new DomainNotFoundException("Teacher not found"));
            if (!"ACTIVE".equals(teacher.getStatus())
                    || !roleRepository.findRoleCodesByUserId(teacher.getId()).contains("TEACHER")) {
                throw new IllegalArgumentException("Selected user must be an active TEACHER");
            }
            if (slotRepository.existsByTeacherUserIdAndDayOfWeekAndPeriodNo(teacher.getId(), day, req.periodNo())) {
                throw new DomainConflictException(
                        teacher.getFullName() + " is already scheduled in another class on " + day + " Period " + req.periodNo());
            }
        }

        ClassTimetableSlot slot = new ClassTimetableSlot();
        slot.setId(UUID.randomUUID());
        slot.setTenantId(tenantId);
        slot.setClassId(sc.getId());
        slot.setDayOfWeek(day);
        slot.setPeriodNo(req.periodNo());
        slot.setStartTime(req.startTime().trim());
        slot.setEndTime(req.endTime().trim());
        slot.setSubjectName(req.subjectName().trim());
        slot.setTeacherUserId(teacher != null ? teacher.getId() : null);
        slot.setRoom(req.room() != null && !req.room().isBlank() ? req.room().trim() : null);
        ClassTimetableSlot saved = slotRepository.saveAndFlush(slot);

        auditService.record("TIMETABLE_SLOT_ADDED", "TIMETABLE", saved.getId().toString(),
                sc.getGradeName() + "-" + sc.getSectionName() + " " + day + " P" + req.periodNo() + " " + saved.getSubjectName());
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        return toSummary(saved, Map.of(sc.getId(), sc),
                teacher != null ? Map.of(teacher.getId(), teacher) : Map.of(),
                actor != null ? actor.userId() : null);
    }

    @Transactional
    public void deleteSlot(UUID slotId) {
        ClassTimetableSlot slot = slotRepository.findById(slotId)
                .orElseThrow(() -> new DomainNotFoundException("Timetable slot not found"));
        slotRepository.delete(slot);
        auditService.record("TIMETABLE_SLOT_DELETED", "TIMETABLE", slotId.toString(),
                slot.getDayOfWeek() + " Period " + slot.getPeriodNo() + " (" + slot.getSubjectName() + ")");
    }

    public List<TimetableController.TimetableSlotSummary> getMyWeeklySchedule() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            return List.of();
        }
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        return slotRepository.findByTeacherUserIdOrderByPeriodNoAsc(actor.userId()).stream()
                .sorted(Comparator.comparingInt((ClassTimetableSlot s) -> DAY_ORDER.indexOf(s.getDayOfWeek()))
                        .thenComparingInt(ClassTimetableSlot::getPeriodNo))
                .map(s -> toSummary(s, classesById, usersById, actor.userId()))
                .toList();
    }

    private static TimetableController.TimetableSlotSummary toSummary(
            ClassTimetableSlot s, Map<UUID, SchoolClass> classesById, Map<UUID, User> usersById, UUID currentUserId) {
        SchoolClass sc = classesById.get(s.getClassId());
        User teacher = s.getTeacherUserId() != null ? usersById.get(s.getTeacherUserId()) : null;
        return new TimetableController.TimetableSlotSummary(
                s.getId(),
                s.getClassId(),
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                s.getDayOfWeek(),
                s.getPeriodNo(),
                s.getStartTime(),
                s.getEndTime(),
                s.getSubjectName(),
                teacher != null ? teacher.getFullName() : null,
                s.getRoom(),
                currentUserId != null && currentUserId.equals(s.getTeacherUserId())
        );
    }
}
