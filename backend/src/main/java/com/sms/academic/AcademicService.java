package com.sms.academic;

import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentGuardianLinkRepository;
import com.sms.directory.StudentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AcademicService {

    private static final Logger log = LoggerFactory.getLogger(AcademicService.class);

    private final AcademicYearRepository academicYearRepository;
    private final TermRepository termRepository;
    private final GradeLevelRepository gradeLevelRepository;
    private final SectionRepository sectionRepository;
    private final SubjectRepository subjectRepository;
    private final SectionSubjectAllocationRepository allocationRepository;
    private final TimetableSlotRepository timetableSlotRepository;
    private final HomeworkRepository homeworkRepository;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final TenantLookupService tenantLookupService;

    public AcademicService(
            AcademicYearRepository academicYearRepository,
            TermRepository termRepository,
            GradeLevelRepository gradeLevelRepository,
            SectionRepository sectionRepository,
            SubjectRepository subjectRepository,
            SectionSubjectAllocationRepository allocationRepository,
            TimetableSlotRepository timetableSlotRepository,
            HomeworkRepository homeworkRepository,
            UserRepository userRepository,
            StudentRepository studentRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            EnrollmentRepository enrollmentRepository,
            TenantLookupService tenantLookupService) {
        this.academicYearRepository = academicYearRepository;
        this.termRepository = termRepository;
        this.gradeLevelRepository = gradeLevelRepository;
        this.sectionRepository = sectionRepository;
        this.subjectRepository = subjectRepository;
        this.allocationRepository = allocationRepository;
        this.timetableSlotRepository = timetableSlotRepository;
        this.homeworkRepository = homeworkRepository;
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.tenantLookupService = tenantLookupService;
    }

    public List<AcademicController.AcademicYearDto> listAcademicYears() {
        return academicYearRepository.findAllByOrderByStartDateDesc().stream()
                .map(y -> new AcademicController.AcademicYearDto(
                        y.getId(), y.getCampusId(), y.getName(), y.getStartDate(), y.getEndDate(), y.getStatus()))
                .toList();
    }

    @Transactional
    public AcademicController.AcademicYearDto createAcademicYear(AcademicController.CreateAcademicYearRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        AcademicYear y = new AcademicYear();
        y.setId(UUID.randomUUID());
        y.setTenantId(tenantId);
        y.setCampusId(req.campusId());
        y.setName(req.name());
        y.setStartDate(req.startDate());
        y.setEndDate(req.endDate());
        y.setStatus("PLANNING");
        academicYearRepository.save(y);

        tenantLookupService.recordAudit("ACADEMIC_YEAR_CREATED", "academic_year", y.getId().toString(),
                "{\"name\":\"" + req.name() + "\"}");
        return new AcademicController.AcademicYearDto(
                y.getId(), y.getCampusId(), y.getName(), y.getStartDate(), y.getEndDate(), y.getStatus());
    }

    @Transactional
    public AcademicController.AcademicYearDto activateAcademicYear(UUID yearId) {
        academicYearRepository.findByStatus("ACTIVE").forEach(active -> {
            active.setStatus("ARCHIVED");
            academicYearRepository.save(active);
        });
        AcademicYear target = academicYearRepository.findById(yearId)
                .orElseThrow(() -> new DomainNotFoundException("Academic year not found"));
        target.setStatus("ACTIVE");
        academicYearRepository.save(target);

        tenantLookupService.recordAudit("ACADEMIC_YEAR_ACTIVATED", "academic_year", yearId.toString(), "{}");
        return new AcademicController.AcademicYearDto(
                target.getId(), target.getCampusId(), target.getName(), target.getStartDate(), target.getEndDate(), target.getStatus());
    }

    public List<AcademicController.TermDto> listTerms() {
        return termRepository.findAllByOrderBySequenceOrderAsc().stream()
                .map(t -> new AcademicController.TermDto(
                        t.getId(), t.getAcademicYearId(), t.getName(), t.getSequenceOrder(),
                        t.getStartDate(), t.getEndDate(), t.isLocked()))
                .toList();
    }

    @Transactional
    public AcademicController.TermDto toggleTermLock(UUID termId, boolean locked) {
        Term term = termRepository.findById(termId)
                .orElseThrow(() -> new DomainNotFoundException("Term not found"));
        term.setLocked(locked);
        termRepository.save(term);
        tenantLookupService.recordAudit("TERM_LOCK_UPDATED", "term", termId.toString(), "{\"locked\":" + locked + "}");
        return new AcademicController.TermDto(
                term.getId(), term.getAcademicYearId(), term.getName(), term.getSequenceOrder(),
                term.getStartDate(), term.getEndDate(), term.isLocked());
    }

    public List<AcademicController.GradeLevelDto> listGrades() {
        return gradeLevelRepository.findAllByOrderBySortOrderAsc().stream()
                .map(g -> new AcademicController.GradeLevelDto(g.getId(), g.getCampusId(), g.getCode(), g.getName(), g.getSortOrder()))
                .toList();
    }

    @Transactional
    public AcademicController.GradeLevelDto createGrade(AcademicController.CreateGradeRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        GradeLevel g = new GradeLevel();
        g.setId(UUID.randomUUID());
        g.setTenantId(tenantId);
        g.setCampusId(req.campusId());
        g.setCode(req.code());
        g.setName(req.name());
        g.setSortOrder(req.sortOrder());
        gradeLevelRepository.save(g);
        return new AcademicController.GradeLevelDto(g.getId(), g.getCampusId(), g.getCode(), g.getName(), g.getSortOrder());
    }

    public List<AcademicController.SectionDto> listSections() {
        Map<UUID, GradeLevel> grades = gradeLevelRepository.findAll().stream()
                .collect(Collectors.toMap(GradeLevel::getId, g -> g));
        Map<UUID, String> userNames = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));

        return sectionRepository.findAll().stream()
                .sorted(Comparator.comparing((Section s) -> {
                    GradeLevel g = grades.get(s.getGradeLevelId());
                    return g != null ? g.getSortOrder() : 0;
                }).thenComparing(Section::getName))
                .map(s -> {
                    GradeLevel g = grades.get(s.getGradeLevelId());
                    return new AcademicController.SectionDto(
                            s.getId(), s.getAcademicYearId(), s.getGradeLevelId(),
                            g != null ? g.getName() : "", s.getName(), s.getCapacity(),
                            s.getHomeroomTeacherId() != null ? userNames.get(s.getHomeroomTeacherId()) : null
                    );
                })
                .toList();
    }

    @Transactional
    public AcademicController.SectionDto createSection(AcademicController.CreateSectionRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        Section s = new Section();
        s.setId(UUID.randomUUID());
        s.setTenantId(tenantId);
        s.setAcademicYearId(req.academicYearId());
        s.setGradeLevelId(req.gradeLevelId());
        s.setName(req.name());
        s.setHomeroomTeacherId(req.homeroomTeacherId());
        s.setCapacity(req.capacity());
        sectionRepository.save(s);

        tenantLookupService.recordAudit("SECTION_CREATED", "section", s.getId().toString(), "{\"name\":\"" + req.name() + "\"}");
        return listSections().stream().filter(sec -> sec.id().equals(s.getId())).findFirst().orElseThrow();
    }

    public List<AcademicController.SubjectDto> listSubjects() {
        return subjectRepository.findAllByOrderByNameAsc().stream()
                .map(s -> new AcademicController.SubjectDto(s.getId(), s.getCode(), s.getName(), s.isElective()))
                .toList();
    }

    @Transactional
    public AcademicController.SubjectDto createSubject(AcademicController.CreateSubjectRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        Subject s = new Subject();
        s.setId(UUID.randomUUID());
        s.setTenantId(tenantId);
        s.setCode(req.code());
        s.setName(req.name());
        s.setElective(req.isElective());
        subjectRepository.save(s);

        tenantLookupService.recordAudit("SUBJECT_CREATED", "subject", s.getId().toString(), "{\"code\":\"" + req.code() + "\"}");
        return new AcademicController.SubjectDto(s.getId(), s.getCode(), s.getName(), s.isElective());
    }

    public List<AcademicController.AllocationDto> listAllocations() {
        Map<UUID, String> sectionNames = sectionRepository.findAll().stream()
                .collect(Collectors.toMap(Section::getId, Section::getName));
        Map<UUID, String> subjectNames = subjectRepository.findAll().stream()
                .collect(Collectors.toMap(Subject::getId, Subject::getName));
        Map<UUID, String> userNames = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));

        return allocationRepository.findAll().stream()
                .map(a -> new AcademicController.AllocationDto(
                        a.getId(), a.getSectionId(), sectionNames.getOrDefault(a.getSectionId(), ""),
                        a.getSubjectId(), subjectNames.getOrDefault(a.getSubjectId(), ""),
                        a.getTeacherId(), userNames.getOrDefault(a.getTeacherId(), "")
                ))
                .sorted(Comparator.comparing(AcademicController.AllocationDto::sectionName)
                        .thenComparing(AcademicController.AllocationDto::subjectName))
                .toList();
    }

    @Transactional
    public AcademicController.AllocationDto assignTeacher(AcademicController.CreateAllocationRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        SectionSubjectAllocation alloc = allocationRepository
                .findByAcademicYearIdAndSectionIdAndSubjectId(req.academicYearId(), req.sectionId(), req.subjectId())
                .orElseGet(() -> {
                    SectionSubjectAllocation a = new SectionSubjectAllocation();
                    a.setId(UUID.randomUUID());
                    a.setTenantId(tenantId);
                    a.setAcademicYearId(req.academicYearId());
                    a.setSectionId(req.sectionId());
                    a.setSubjectId(req.subjectId());
                    return a;
                });
        alloc.setTeacherId(req.teacherId());
        allocationRepository.save(alloc);

        tenantLookupService.recordAudit("TEACHER_ALLOCATED", "section_subject", req.sectionId().toString(),
                "{\"teacherId\":\"" + req.teacherId() + "\"}");
        return listAllocations().stream().filter(a -> a.id().equals(alloc.getId())).findFirst().orElseThrow();
    }

    public List<AcademicController.TimetableSlotDto> listTimetable(UUID sectionId) {
        var actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));

        List<TimetableSlot> slots;
        if (actor != null && actor.hasRole("STUDENT") && !isStaff) {
            List<UUID> secIds = studentRepository.findByUserId(actor.userId())
                    .map(s -> enrollmentRepository.findByStudentIdAndStatus(s.getId(), "ENROLLED")
                            .stream().map(Enrollment::getSectionId).toList())
                    .orElse(List.of());
            slots = secIds.isEmpty() ? List.of() : timetableSlotRepository.findBySectionIdInOrderByDayOfWeekAscPeriodNoAsc(secIds);
        } else if (actor != null && actor.hasRole("PARENT") && !isStaff) {
            List<UUID> childIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
            List<UUID> secIds = childIds.isEmpty() ? List.of() :
                    enrollmentRepository.findByStudentIdInAndStatus(childIds, "ENROLLED")
                            .stream().map(Enrollment::getSectionId).distinct().toList();
            slots = secIds.isEmpty() ? List.of() : timetableSlotRepository.findBySectionIdInOrderByDayOfWeekAscPeriodNoAsc(secIds);
        } else if (sectionId != null) {
            slots = timetableSlotRepository.findBySectionIdOrderByDayOfWeekAscPeriodNoAsc(sectionId);
        } else {
            slots = timetableSlotRepository.findAllByOrderBySectionIdAscDayOfWeekAscPeriodNoAsc();
        }

        Map<UUID, String> sectionNames = sectionRepository.findAll().stream().collect(Collectors.toMap(Section::getId, Section::getName));
        Map<UUID, String> subjectNames = subjectRepository.findAll().stream().collect(Collectors.toMap(Subject::getId, Subject::getName));
        Map<UUID, String> userNames = userRepository.findAll().stream().collect(Collectors.toMap(User::getId, User::getFullName));

        return slots.stream()
                .map(ts -> new AcademicController.TimetableSlotDto(
                        ts.getId(), ts.getSectionId(), sectionNames.getOrDefault(ts.getSectionId(), ""),
                        subjectNames.getOrDefault(ts.getSubjectId(), ""), userNames.getOrDefault(ts.getTeacherId(), ""),
                        ts.getDayOfWeek(), ts.getPeriodNo(), ts.getStartTime(), ts.getEndTime(), ts.getRoom()
                ))
                .toList();
    }

    @Transactional
    public AcademicController.TimetableSlotDto upsertTimetableSlot(AcademicController.CreateTimetableSlotRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TimetableSlot slot = timetableSlotRepository
                .findBySectionIdAndDayOfWeekAndPeriodNo(req.sectionId(), req.dayOfWeek(), req.periodNo())
                .orElseGet(() -> {
                    TimetableSlot ts = new TimetableSlot();
                    ts.setId(UUID.randomUUID());
                    ts.setTenantId(tenantId);
                    ts.setSectionId(req.sectionId());
                    ts.setDayOfWeek(req.dayOfWeek());
                    ts.setPeriodNo(req.periodNo());
                    return ts;
                });
        slot.setSubjectId(req.subjectId());
        slot.setTeacherId(req.teacherId());
        slot.setStartTime(req.startTime());
        slot.setEndTime(req.endTime());
        slot.setRoom(req.room());
        timetableSlotRepository.save(slot);

        return listTimetable(req.sectionId()).stream().filter(s -> s.id().equals(slot.getId())).findFirst().orElseThrow();
    }

    public List<AcademicController.HomeworkDto> listHomework() {
        var actor = TenantContext.currentActorOrNull();
        boolean isAdminOrTeacher = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("TEACHER"));

        List<Homework> list;
        if (!isAdminOrTeacher && actor != null && actor.hasRole("STUDENT")) {
            List<UUID> secIds = studentRepository.findByUserId(actor.userId())
                    .map(s -> enrollmentRepository.findByStudentIdAndStatus(s.getId(), "ENROLLED")
                            .stream().map(Enrollment::getSectionId).toList())
                    .orElse(List.of());
            List<UUID> allocIds = allocationRepository.findAll().stream()
                    .filter(a -> secIds.contains(a.getSectionId()))
                    .map(SectionSubjectAllocation::getId).toList();
            list = allocIds.isEmpty() ? List.of() : homeworkRepository.findBySectionSubjectIdInOrderByDueDateAsc(allocIds);
        } else if (!isAdminOrTeacher && actor != null && actor.hasRole("PARENT")) {
            List<UUID> childIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
            List<UUID> secIds = childIds.isEmpty() ? List.of() :
                    enrollmentRepository.findByStudentIdInAndStatus(childIds, "ENROLLED")
                            .stream().map(Enrollment::getSectionId).toList();
            List<UUID> allocIds = allocationRepository.findAll().stream()
                    .filter(a -> secIds.contains(a.getSectionId()))
                    .map(SectionSubjectAllocation::getId).toList();
            list = allocIds.isEmpty() ? List.of() : homeworkRepository.findBySectionSubjectIdInOrderByDueDateAsc(allocIds);
        } else {
            list = homeworkRepository.findAllByOrderByDueDateAsc();
        }

        Map<UUID, SectionSubjectAllocation> allocs = allocationRepository.findAll().stream()
                .collect(Collectors.toMap(SectionSubjectAllocation::getId, a -> a));
        Map<UUID, String> sectionNames = sectionRepository.findAll().stream().collect(Collectors.toMap(Section::getId, Section::getName));
        Map<UUID, String> subjectNames = subjectRepository.findAll().stream().collect(Collectors.toMap(Subject::getId, Subject::getName));
        Map<UUID, String> userNames = userRepository.findAll().stream().collect(Collectors.toMap(User::getId, User::getFullName));

        return list.stream().map(h -> {
            SectionSubjectAllocation a = allocs.get(h.getSectionSubjectId());
            return new AcademicController.HomeworkDto(
                    h.getId(), h.getSectionSubjectId(),
                    a != null ? sectionNames.getOrDefault(a.getSectionId(), "") : "",
                    a != null ? subjectNames.getOrDefault(a.getSubjectId(), "") : "",
                    h.getTitle(), h.getDescription(), h.getDueDate(),
                    userNames.getOrDefault(h.getCreatedBy(), "")
            );
        }).toList();
    }

    @Transactional
    public AcademicController.HomeworkDto createHomework(AcademicController.CreateHomeworkRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        Homework hw = new Homework();
        hw.setId(UUID.randomUUID());
        hw.setTenantId(tenantId);
        hw.setSectionSubjectId(req.sectionSubjectId());
        hw.setTitle(req.title());
        hw.setDescription(req.description());
        hw.setDueDate(req.dueDate());
        hw.setCreatedBy(actor.userId());
        homeworkRepository.save(hw);

        tenantLookupService.recordAudit("HOMEWORK_ASSIGNED", "homework", hw.getId().toString(), "{\"title\":\"" + req.title() + "\"}");
        log.info("Homework assigned title={} by={}", req.title(), actor.email());
        return listHomework().stream().filter(h -> h.id().equals(hw.getId())).findFirst().orElseThrow();
    }
}
