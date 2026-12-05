package com.sms.directory;

import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.platform.TenantLookupService;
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
public class DirectoryService {

    private static final Logger log = LoggerFactory.getLogger(DirectoryService.class);

    private final StudentRepository studentRepository;
    private final GuardianRepository guardianRepository;
    private final StudentGuardianLinkRepository studentGuardianLinkRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final SectionRepository sectionRepository;
    private final TenantLookupService tenantLookupService;

    public DirectoryService(
            StudentRepository studentRepository,
            GuardianRepository guardianRepository,
            StudentGuardianLinkRepository studentGuardianLinkRepository,
            EnrollmentRepository enrollmentRepository,
            SectionRepository sectionRepository,
            TenantLookupService tenantLookupService) {
        this.studentRepository = studentRepository;
        this.guardianRepository = guardianRepository;
        this.studentGuardianLinkRepository = studentGuardianLinkRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.sectionRepository = sectionRepository;
        this.tenantLookupService = tenantLookupService;
    }

    public List<DirectoryController.StudentRowDto> listStudents(UUID sectionId) {
        var actor = TenantContext.currentActorOrNull();
        boolean parentOnly = actor != null && actor.hasRole("PARENT")
                && !actor.hasRole("PRINCIPAL") && !actor.hasRole("SCHOOL_ADMIN")
                && !actor.hasRole("TEACHER") && !actor.hasRole("ACCOUNTANT") && !actor.hasRole("LIBRARIAN");

        List<Student> students;
        if (parentOnly) {
            List<UUID> linkedIds = studentGuardianLinkRepository.findLinkedStudentIdsByGuardianUserId(actor.userId());
            students = linkedIds.isEmpty() ? List.of() : studentRepository.findAllById(linkedIds);
        } else {
            students = studentRepository.findAllByOrderByFirstNameAscLastNameAsc();
        }

        Map<UUID, Enrollment> activeEnrollments = enrollmentRepository.findByStatus("ENROLLED").stream()
                .collect(Collectors.toMap(Enrollment::getStudentId, e -> e, (a, b) -> a));
        Map<UUID, String> sectionNames = sectionRepository.findAll().stream()
                .collect(Collectors.toMap(Section::getId, Section::getName));

        return students.stream()
                .map(s -> {
                    Enrollment e = activeEnrollments.get(s.getId());
                    return new DirectoryController.StudentRowDto(
                            s.getId(), s.getAdmissionNo(), s.getFirstName(), s.getLastName(),
                            s.getDateOfBirth(), s.getGender(), s.getPhotoS3Key(), s.getStatus(),
                            e != null ? e.getId() : null,
                            e != null ? e.getSectionId() : null,
                            e != null ? sectionNames.get(e.getSectionId()) : null,
                            e != null ? e.getRollNumber() : null
                    );
                })
                .filter(row -> sectionId == null || sectionId.equals(row.sectionId()))
                .sorted(Comparator.comparing(DirectoryController.StudentRowDto::firstName)
                        .thenComparing(DirectoryController.StudentRowDto::lastName))
                .toList();
    }

    @Transactional
    public DirectoryController.StudentRowDto enrollStudent(DirectoryController.CreateStudentRequest req) {
        UUID tenantId = TenantContext.requireTenantId();

        Student student = new Student();
        student.setId(UUID.randomUUID());
        student.setTenantId(tenantId);
        student.setAdmissionNo(req.admissionNo());
        student.setFirstName(req.firstName());
        student.setLastName(req.lastName());
        student.setDateOfBirth(req.dateOfBirth());
        student.setGender(req.gender());
        student.setPhotoS3Key(req.photoS3Key());
        student.setStatus("ACTIVE");
        studentRepository.save(student);

        Enrollment enrollment = new Enrollment();
        enrollment.setId(UUID.randomUUID());
        enrollment.setTenantId(tenantId);
        enrollment.setStudentId(student.getId());
        enrollment.setAcademicYearId(req.academicYearId());
        enrollment.setSectionId(req.sectionId());
        enrollment.setRollNumber(req.rollNumber());
        enrollment.setStatus("ENROLLED");
        enrollmentRepository.save(enrollment);

        if (req.guardianEmail() != null && !req.guardianEmail().isBlank()) {
            Guardian guardian = guardianRepository.findByEmail(req.guardianEmail()).orElseGet(() -> {
                Guardian g = new Guardian();
                g.setId(UUID.randomUUID());
                g.setTenantId(tenantId);
                g.setFullName(req.guardianName() != null ? req.guardianName() : req.guardianEmail());
                g.setEmail(req.guardianEmail());
                g.setPhone(req.guardianPhone() != null ? req.guardianPhone() : "+1-555-0000");
                return guardianRepository.save(g);
            });

            StudentGuardianLink link = new StudentGuardianLink();
            link.setId(UUID.randomUUID());
            link.setTenantId(tenantId);
            link.setStudentId(student.getId());
            link.setGuardianId(guardian.getId());
            link.setRelationship("GUARDIAN");
            link.setPrimaryPayer(true);
            studentGuardianLinkRepository.save(link);
        }

        tenantLookupService.recordAudit("STUDENT_ENROLLED", "student", student.getId().toString(),
                "{\"admissionNo\":\"" + req.admissionNo() + "\"}");
        log.info("Enrolled student admissionNo={} tenant={}", req.admissionNo(), tenantId);
        return listStudents(null).stream().filter(s -> s.id().equals(student.getId())).findFirst().orElseThrow();
    }
}
