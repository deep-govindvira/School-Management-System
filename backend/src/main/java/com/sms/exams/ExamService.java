package com.sms.exams;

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
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ExamService {

    private final ExamMarkRepository markRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public ExamService(
            ExamMarkRepository markRepository,
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.markRepository = markRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public ExamController.MarksSheetOverview getMarksSheet(
            UUID requestedClassId, String rawExamName, String rawSubjectName) {
        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        UUID selectedClassId = requestedClassId != null
                && allClasses.stream().anyMatch(c -> c.getId().equals(requestedClassId))
                ? requestedClassId
                : (allClasses.isEmpty() ? null : allClasses.getFirst().getId());

        String examName = StringUtils.hasText(rawExamName) ? rawExamName.trim() : "Term 1 Examination";
        String subjectName = StringUtils.hasText(rawSubjectName) ? rawSubjectName.trim() : "Mathematics (Standard)";

        List<ExamController.ClassOption> classOptions = allClasses.stream()
                .map(c -> new ExamController.ClassOption(c.getId(), c.getGradeName() + " - " + c.getSectionName()))
                .toList();

        List<String> knownExams = markRepository.findAllByOrderByExamNameAscSubjectNameAsc().stream()
                .map(ExamMark::getExamName)
                .distinct()
                .toList();

        if (selectedClassId == null) {
            return new ExamController.MarksSheetOverview(
                    null, examName, subjectName, BigDecimal.valueOf(100), List.of(), classOptions, knownExams);
        }

        List<StudentEnrollment> roster = enrollmentRepository.findByClassIdOrderByRollNumberAsc(selectedClassId);
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<ExamMark> existingMarks = markRepository.findByClassIdAndExamNameIgnoreCaseAndSubjectNameIgnoreCase(
                selectedClassId, examName, subjectName);
        Map<UUID, ExamMark> marksByEnrollment = existingMarks.stream()
                .collect(Collectors.toMap(ExamMark::getEnrollmentId, m -> m, (a, b) -> a));

        BigDecimal maxMarks = existingMarks.isEmpty()
                ? BigDecimal.valueOf(100)
                : existingMarks.getFirst().getMaxMarks();

        List<ExamController.StudentMarkRow> rows = roster.stream()
                .map(en -> {
                    User st = usersById.get(en.getStudentUserId());
                    ExamMark m = marksByEnrollment.get(en.getId());
                    return new ExamController.StudentMarkRow(
                            en.getId(),
                            en.getRollNumber(),
                            st != null ? st.getFullName() : "Student",
                            st != null ? st.getEmail() : "",
                            m != null ? m.getId() : null,
                            m != null ? m.getMarksObtained() : null,
                            m != null ? m.getRemarks() : null
                    );
                })
                .toList();

        return new ExamController.MarksSheetOverview(
                selectedClassId, examName, subjectName, maxMarks, rows, classOptions, knownExams);
    }

    @Transactional
    public ExamController.SaveMarksResult saveMarksSheet(ExamController.SaveMarksSheetRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();

        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));

        String examName = req.examName().trim();
        String subjectName = req.subjectName().trim();
        BigDecimal maxMarks = req.maxMarks();
        if (maxMarks.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Maximum marks must be positive");
        }

        Map<UUID, StudentEnrollment> rosterById = enrollmentRepository.findByClassIdOrderByRollNumberAsc(sc.getId()).stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));

        int savedCount = 0;
        for (ExamController.MarkEntryInput entry : req.entries()) {
            if (entry.marksObtained() == null) {
                continue;
            }
            if (!rosterById.containsKey(entry.enrollmentId())) {
                throw new IllegalArgumentException("Student enrollment does not belong to selected class");
            }
            if (entry.marksObtained().compareTo(BigDecimal.ZERO) < 0 || entry.marksObtained().compareTo(maxMarks) > 0) {
                throw new IllegalArgumentException("Marks obtained must be between 0 and " + maxMarks);
            }

            ExamMark record = markRepository
                    .findByEnrollmentIdAndExamNameIgnoreCaseAndSubjectNameIgnoreCase(
                            entry.enrollmentId(), examName, subjectName)
                    .orElseGet(() -> {
                        ExamMark fresh = new ExamMark();
                        fresh.setId(UUID.randomUUID());
                        fresh.setTenantId(tenantId);
                        fresh.setClassId(sc.getId());
                        fresh.setEnrollmentId(entry.enrollmentId());
                        fresh.setExamName(examName);
                        fresh.setSubjectName(subjectName);
                        return fresh;
                    });

            record.setMaxMarks(maxMarks);
            record.setMarksObtained(entry.marksObtained());
            record.setRemarks(entry.remarks() != null && !entry.remarks().isBlank() ? entry.remarks().trim() : null);
            record.setEnteredByUserId(actor != null ? actor.userId() : null);
            record.setUpdatedAt(OffsetDateTime.now());
            markRepository.save(record);
            savedCount++;
        }

        auditService.record("EXAM_MARKS_SAVED", "EXAM_MARKS", sc.getId().toString(),
                "Saved " + savedCount + " marks for " + sc.getGradeName() + "-" + sc.getSectionName()
                        + " (" + examName + " · " + subjectName + ")");

        return new ExamController.SaveMarksResult(savedCount);
    }

    public ExamController.ReportCardOverview getReportCards(UUID requestedClassId, String examFilter) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL") || actor.hasRole("TEACHER"));

        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        Map<UUID, SchoolClass> classesById = allClasses.stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        List<StudentEnrollment> allEnrollments = enrollmentRepository.findAllByOrderByRollNumberAsc();
        Map<UUID, StudentEnrollment> enrollmentsById = allEnrollments.stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<ExamMark> visibleMarks;
        if (isStaff) {
            visibleMarks = markRepository.findAllByOrderByExamNameAscSubjectNameAsc();
        } else {
            List<UUID> allowedEnrollments = actor == null ? List.of() :
                    (actor.hasRole("PARENT")
                            ? enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList()
                            : enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of()));
            visibleMarks = allowedEnrollments.isEmpty()
                    ? List.of()
                    : markRepository.findByEnrollmentIdInOrderByExamNameAscSubjectNameAsc(allowedEnrollments);
        }

        List<String> examNames = visibleMarks.stream().map(ExamMark::getExamName).distinct().toList();

        List<ExamMark> filtered = visibleMarks.stream()
                .filter(m -> requestedClassId == null || m.getClassId().equals(requestedClassId))
                .filter(m -> !StringUtils.hasText(examFilter) || m.getExamName().equalsIgnoreCase(examFilter.trim()))
                .toList();

        List<ExamController.MarkItemSummary> items = new ArrayList<>();
        Map<String, List<ExamMark>> groupedByStudentExam = new LinkedHashMap<>();

        for (ExamMark m : filtered) {
            SchoolClass sc = classesById.get(m.getClassId());
            StudentEnrollment en = enrollmentsById.get(m.getEnrollmentId());
            User st = en != null ? usersById.get(en.getStudentUserId()) : null;
            double pct = computePct(m.getMarksObtained(), m.getMaxMarks());
            items.add(new ExamController.MarkItemSummary(
                    m.getId(),
                    m.getClassId(),
                    sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                    m.getEnrollmentId(),
                    en != null ? en.getRollNumber() : "",
                    st != null ? st.getFullName() : "Student",
                    m.getExamName(),
                    m.getSubjectName(),
                    m.getMarksObtained(),
                    m.getMaxMarks(),
                    pct,
                    letterGrade(pct),
                    m.getRemarks()
            ));
            String key = m.getEnrollmentId() + "|" + m.getExamName();
            groupedByStudentExam.computeIfAbsent(key, _k -> new ArrayList<>()).add(m);
        }

        List<ExamController.StudentExamSummary> summaries = groupedByStudentExam.values().stream()
                .map(group -> {
                    ExamMark first = group.getFirst();
                    SchoolClass sc = classesById.get(first.getClassId());
                    StudentEnrollment en = enrollmentsById.get(first.getEnrollmentId());
                    User st = en != null ? usersById.get(en.getStudentUserId()) : null;
                    BigDecimal obtained = group.stream().map(ExamMark::getMarksObtained).reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal max = group.stream().map(ExamMark::getMaxMarks).reduce(BigDecimal.ZERO, BigDecimal::add);
                    double pct = computePct(obtained, max);
                    return new ExamController.StudentExamSummary(
                            first.getEnrollmentId(),
                            st != null ? st.getFullName() : "Student",
                            en != null ? en.getRollNumber() : "",
                            sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                            first.getExamName(),
                            group.size(),
                            obtained,
                            max,
                            pct,
                            letterGrade(pct)
                    );
                })
                .toList();

        List<ExamController.ClassOption> classOptions = allClasses.stream()
                .map(c -> new ExamController.ClassOption(c.getId(), c.getGradeName() + " - " + c.getSectionName()))
                .toList();

        return new ExamController.ReportCardOverview(items, summaries, classOptions, examNames);
    }

    @Transactional
    public void deleteMark(UUID markId) {
        ExamMark mark = markRepository.findById(markId)
                .orElseThrow(() -> new DomainNotFoundException("Exam mark record not found"));
        markRepository.delete(mark);
        auditService.record("EXAM_MARK_DELETED", "EXAM_MARKS", markId.toString(),
                "Deleted " + mark.getSubjectName() + " (" + mark.getExamName() + ") mark entry");
    }

    private static double computePct(BigDecimal obtained, BigDecimal max) {
        if (max == null || max.compareTo(BigDecimal.ZERO) <= 0) {
            return 0.0;
        }
        return obtained.multiply(BigDecimal.valueOf(100))
                .divide(max, 1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private static String letterGrade(double pct) {
        if (pct >= 91.0) return "A1";
        if (pct >= 81.0) return "A2";
        if (pct >= 71.0) return "B1";
        if (pct >= 61.0) return "B2";
        if (pct >= 51.0) return "C1";
        if (pct >= 41.0) return "C2";
        if (pct >= 33.0) return "D";
        return "E";
    }
}
