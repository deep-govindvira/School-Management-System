package com.sms.attendance;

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

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private static final Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LATE", "EXCUSED");

    private final AttendanceRecordRepository attendanceRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final SchoolClassRepository classRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public AttendanceService(
            AttendanceRecordRepository attendanceRepository,
            StudentEnrollmentRepository enrollmentRepository,
            SchoolClassRepository classRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.attendanceRepository = attendanceRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classRepository = classRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public AttendanceController.ClassAttendanceOverview getClassSession(UUID requestedClassId, LocalDate requestedDate) {
        LocalDate date = requestedDate != null ? requestedDate : LocalDate.now();
        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        UUID classId = requestedClassId != null
                && allClasses.stream().anyMatch(c -> c.getId().equals(requestedClassId))
                ? requestedClassId
                : (allClasses.isEmpty() ? null : allClasses.getFirst().getId());

        List<AttendanceController.ClassOption> classOptions = allClasses.stream()
                .map(c -> new AttendanceController.ClassOption(
                        c.getId(), c.getGradeName() + " - " + c.getSectionName() + " (" + c.getAcademicYear() + ")"))
                .toList();

        if (classId == null) {
            return new AttendanceController.ClassAttendanceOverview(null, date, List.of(), classOptions);
        }

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        Map<UUID, AttendanceRecord> existingByEnrollment = attendanceRepository
                .findByClassIdAndAttendanceDate(classId, date).stream()
                .collect(Collectors.toMap(AttendanceRecord::getEnrollmentId, r -> r, (a, b) -> a));

        List<AttendanceController.StudentAttendanceRow> rows = enrollmentRepository
                .findByClassIdOrderByRollNumberAsc(classId).stream()
                .map(en -> {
                    User student = usersById.get(en.getStudentUserId());
                    AttendanceRecord rec = existingByEnrollment.get(en.getId());
                    return new AttendanceController.StudentAttendanceRow(
                            en.getId(),
                            en.getRollNumber(),
                            student != null ? student.getFullName() : "Unknown",
                            student != null ? student.getEmail() : "",
                            rec != null ? rec.getStatus() : "UNMARKED",
                            rec != null ? rec.getRemarks() : null
                    );
                })
                .toList();

        return new AttendanceController.ClassAttendanceOverview(classId, date, rows, classOptions);
    }

    @Transactional
    public AttendanceController.SaveAttendanceResult markAttendance(AttendanceController.SaveAttendanceRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));

        Map<UUID, StudentEnrollment> enrollmentsById = enrollmentRepository
                .findByClassIdOrderByRollNumberAsc(sc.getId()).stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));

        int present = 0;
        int absent = 0;
        for (AttendanceController.AttendanceEntryInput entry : req.entries()) {
            if (!enrollmentsById.containsKey(entry.enrollmentId())) {
                throw new IllegalArgumentException("Student is not enrolled in selected class");
            }
            String st = entry.status().trim().toUpperCase();
            if (!VALID_STATUSES.contains(st)) {
                throw new IllegalArgumentException("Invalid attendance status: " + st);
            }
            if ("PRESENT".equals(st) || "LATE".equals(st)) present++;
            if ("ABSENT".equals(st)) absent++;

            AttendanceRecord rec = attendanceRepository
                    .findByEnrollmentIdAndAttendanceDate(entry.enrollmentId(), req.date())
                    .orElseGet(() -> {
                        AttendanceRecord r = new AttendanceRecord();
                        r.setId(UUID.randomUUID());
                        r.setTenantId(tenantId);
                        r.setClassId(sc.getId());
                        r.setEnrollmentId(entry.enrollmentId());
                        r.setAttendanceDate(req.date());
                        return r;
                    });
            rec.setStatus(st);
            rec.setRemarks(entry.remarks() != null && !entry.remarks().isBlank() ? entry.remarks().trim() : null);
            rec.setMarkedByUserId(actor != null ? actor.userId() : null);
            rec.setUpdatedAt(OffsetDateTime.now());
            attendanceRepository.save(rec);
        }

        auditService.record("ATTENDANCE_SAVED", "ATTENDANCE", sc.getId().toString(),
                sc.getGradeName() + "-" + sc.getSectionName() + " on " + req.date() + ": " + present + " present, " + absent + " absent");
        return new AttendanceController.SaveAttendanceResult(present, absent, req.entries().size());
    }

    public AttendanceController.MyAttendanceOverview getMyAttendance() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            return new AttendanceController.MyAttendanceOverview(0, 0, 100, List.of());
        }

        List<StudentEnrollment> myEnrollments = actor.hasRole("PARENT")
                ? enrollmentRepository.findByParentUserId(actor.userId())
                : enrollmentRepository.findByStudentUserId(actor.userId()).map(List::of).orElse(List.of());
        if (myEnrollments.isEmpty()) {
            return new AttendanceController.MyAttendanceOverview(0, 0, 100, List.of());
        }

        Map<UUID, StudentEnrollment> enById = myEnrollments.stream()
                .collect(Collectors.toMap(StudentEnrollment::getId, e -> e));
        Map<UUID, SchoolClass> classesById = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc().stream()
                .collect(Collectors.toMap(SchoolClass::getId, c -> c));
        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        List<AttendanceRecord> records = attendanceRepository.findByEnrollmentIdInOrderByAttendanceDateDesc(
                myEnrollments.stream().map(StudentEnrollment::getId).toList()
        );

        int total = records.size();
        int attended = (int) records.stream()
                .filter(r -> "PRESENT".equals(r.getStatus()) || "LATE".equals(r.getStatus()))
                .count();
        int pct = total == 0 ? 100 : (int) Math.round((attended * 100.0) / total);

        List<AttendanceController.MyAttendanceRow> items = records.stream()
                .map(r -> {
                    StudentEnrollment en = enById.get(r.getEnrollmentId());
                    User student = en != null ? usersById.get(en.getStudentUserId()) : null;
                    SchoolClass sc = classesById.get(r.getClassId());
                    return new AttendanceController.MyAttendanceRow(
                            r.getId(),
                            r.getAttendanceDate(),
                            student != null ? student.getFullName() : "Student",
                            sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                            r.getStatus(),
                            r.getRemarks()
                    );
                })
                .toList();

        return new AttendanceController.MyAttendanceOverview(total, attended, pct, items);
    }
}
