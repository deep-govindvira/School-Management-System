package com.sms.worker;

import com.sms.academic.Section;
import com.sms.academic.SectionRepository;
import com.sms.academic.SectionSubjectAllocation;
import com.sms.academic.SectionSubjectAllocationRepository;
import com.sms.academic.Subject;
import com.sms.academic.SubjectRepository;
import com.sms.academic.Term;
import com.sms.academic.TermRepository;
import com.sms.comms.NotificationDelivery;
import com.sms.comms.NotificationDeliveryRepository;
import com.sms.directory.Enrollment;
import com.sms.directory.EnrollmentRepository;
import com.sms.directory.Student;
import com.sms.directory.StudentRepository;
import com.sms.gradebook.Assessment;
import com.sms.gradebook.AssessmentRepository;
import com.sms.gradebook.AssessmentScore;
import com.sms.gradebook.AssessmentScoreRepository;
import com.sms.gradebook.ReportCard;
import com.sms.gradebook.ReportCardRepository;
import com.sms.platform.Tenant;
import com.sms.platform.TenantRepository;
import com.sms.shared.tenant.TenantContext;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.ses.model.Body;
import software.amazon.awssdk.services.ses.model.Content;
import software.amazon.awssdk.services.ses.model.Destination;
import software.amazon.awssdk.services.ses.model.Message;
import software.amazon.awssdk.services.ses.model.SendEmailRequest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class WorkerService {

    private static final Logger log = LoggerFactory.getLogger(WorkerService.class);

    private final ObjectMapper objectMapper;
    private final SesClient sesClient;
    private final S3Client s3Client;
    private final NotificationDeliveryRepository deliveryRepository;
    private final TenantRepository tenantRepository;
    private final TermRepository termRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final SectionRepository sectionRepository;
    private final AssessmentRepository assessmentRepository;
    private final AssessmentScoreRepository scoreRepository;
    private final SectionSubjectAllocationRepository allocationRepository;
    private final SubjectRepository subjectRepository;
    private final ReportCardRepository reportCardRepository;
    private final TransactionTemplate transactionTemplate;

    @Value("${sms.aws.ses.from-address}")
    private String fromAddress;

    @Value("${sms.aws.s3.report-cards-bucket}")
    private String reportCardsBucket;

    public WorkerService(
            ObjectMapper objectMapper,
            SesClient sesClient,
            S3Client s3Client,
            NotificationDeliveryRepository deliveryRepository,
            TenantRepository tenantRepository,
            TermRepository termRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            SectionRepository sectionRepository,
            AssessmentRepository assessmentRepository,
            AssessmentScoreRepository scoreRepository,
            SectionSubjectAllocationRepository allocationRepository,
            SubjectRepository subjectRepository,
            ReportCardRepository reportCardRepository,
            TransactionTemplate transactionTemplate) {
        this.objectMapper = objectMapper;
        this.sesClient = sesClient;
        this.s3Client = s3Client;
        this.deliveryRepository = deliveryRepository;
        this.tenantRepository = tenantRepository;
        this.termRepository = termRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.sectionRepository = sectionRepository;
        this.assessmentRepository = assessmentRepository;
        this.scoreRepository = scoreRepository;
        this.allocationRepository = allocationRepository;
        this.subjectRepository = subjectRepository;
        this.reportCardRepository = reportCardRepository;
        this.transactionTemplate = transactionTemplate;
    }

    public void processNotification(String rawMessage) {
        JsonNode envelope = objectMapper.readTree(rawMessage);
        JsonNode payload = envelope.has("Message")
                ? objectMapper.readTree(envelope.path("Message").asString("{}"))
                : envelope;

        UUID tenantId = UUID.fromString(payload.path("tenantId").asString(""));
        String recipientEmail = payload.path("recipientEmail").asString("");
        String subject = payload.path("subject").asString("School Notification");
        String body = payload.path("body").asString("");

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                transactionTemplate.executeWithoutResult(tx -> {
                    String providerMsgId = null;
                    String status = "SENT";
                    String error = null;

                    try {
                        var resp = sesClient.sendEmail(SendEmailRequest.builder()
                                .source(fromAddress)
                                .destination(Destination.builder().toAddresses(recipientEmail).build())
                                .message(Message.builder()
                                        .subject(Content.builder().data(subject).build())
                                        .body(Body.builder().text(Content.builder().data(body).build()).build())
                                        .build())
                                .build());
                        providerMsgId = resp.messageId();
                    } catch (Exception ex) {
                        status = "FAILED";
                        error = ex.getMessage();
                        log.warn("SES send failed for {}: {}", recipientEmail, ex.getMessage());
                    }

                    NotificationDelivery delivery = new NotificationDelivery();
                    delivery.setId(UUID.randomUUID());
                    delivery.setTenantId(tenantId);
                    delivery.setRecipientEmail(recipientEmail);
                    delivery.setChannel("EMAIL");
                    delivery.setSubject(subject);
                    delivery.setStatus(status);
                    delivery.setProviderMsgId(providerMsgId);
                    delivery.setErrorMessage(error);
                    deliveryRepository.save(delivery);
                });
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed processing notification message", t);
        }
    }

    public void processReportCard(String rawMessage) {
        JsonNode payload = objectMapper.readTree(rawMessage);
        UUID tenantId = UUID.fromString(payload.path("tenantId").asString(""));
        UUID enrollmentId = UUID.fromString(payload.path("enrollmentId").asString(""));
        UUID termId = UUID.fromString(payload.path("termId").asString(""));

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                transactionTemplate.executeWithoutResult(tx -> {
                    Tenant tenant = tenantRepository.findById(tenantId).orElseThrow();
                    Term term = termRepository.findById(termId).orElseThrow();
                    Enrollment enr = enrollmentRepository.findById(enrollmentId).orElseThrow();
                    Student student = studentRepository.findById(enr.getStudentId()).orElseThrow();
                    Section section = sectionRepository.findById(enr.getSectionId()).orElseThrow();

                    Map<UUID, SectionSubjectAllocation> allocs = allocationRepository.findAll().stream()
                            .collect(Collectors.toMap(SectionSubjectAllocation::getId, a -> a));
                    Map<UUID, String> subjectNames = subjectRepository.findAll().stream()
                            .collect(Collectors.toMap(Subject::getId, Subject::getName));
                    Map<UUID, AssessmentScore> scoreByAssessment = scoreRepository.findByEnrollmentId(enrollmentId).stream()
                            .collect(Collectors.toMap(AssessmentScore::getAssessmentId, s -> s));

                    List<ScoreLine> lines = new ArrayList<>();
                    BigDecimal totalMax = BigDecimal.ZERO;
                    BigDecimal totalObtained = BigDecimal.ZERO;

                    for (Assessment a : assessmentRepository.findByTermId(termId)) {
                        SectionSubjectAllocation alloc = allocs.get(a.getSectionSubjectId());
                        String subName = alloc != null ? subjectNames.getOrDefault(alloc.getSubjectId(), "") : "";
                        AssessmentScore sc = scoreByAssessment.get(a.getId());
                        BigDecimal obtained = (sc != null && !sc.isAbsent() && sc.getMarksObtained() != null)
                                ? sc.getMarksObtained() : BigDecimal.ZERO;
                        boolean absent = sc != null && sc.isAbsent();
                        totalMax = totalMax.add(a.getMaxMarks());
                        totalObtained = totalObtained.add(obtained);
                        lines.add(new ScoreLine(subName, a.getTitle(), obtained, a.getMaxMarks(), absent));
                    }

                    BigDecimal pct = totalMax.compareTo(BigDecimal.ZERO) > 0
                            ? totalObtained.multiply(BigDecimal.valueOf(100)).divide(totalMax, 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    BigDecimal gpa = pct.divide(BigDecimal.valueOf(25), 2, RoundingMode.HALF_UP);
                    String letter = pct.doubleValue() >= 90 ? "A+" : pct.doubleValue() >= 80 ? "A"
                            : pct.doubleValue() >= 70 ? "B" : pct.doubleValue() >= 60 ? "C" : "D";

                    byte[] pdfBytes;
                    try {
                        pdfBytes = renderReportCardPdf(
                                tenant.getName(), term.getName(),
                                student.getFirstName() + " " + student.getLastName(),
                                student.getAdmissionNo(), section.getName(),
                                lines, pct, gpa, letter);
                    } catch (Exception ex) {
                        throw new IllegalStateException("PDF rendering failed", ex);
                    }

                    String s3Key = "tenants/" + tenantId + "/report-cards/" + termId + "/" + enrollmentId + ".pdf";
                    s3Client.putObject(
                            PutObjectRequest.builder()
                                    .bucket(reportCardsBucket)
                                    .key(s3Key)
                                    .contentType("application/pdf")
                                    .build(),
                            RequestBody.fromBytes(pdfBytes)
                    );

                    ReportCard rc = reportCardRepository.findByEnrollmentIdAndTermId(enrollmentId, termId)
                            .orElseThrow();
                    rc.setPercentage(pct);
                    rc.setGpa(gpa);
                    rc.setLetterGrade(letter);
                    rc.setStatus("READY");
                    rc.setS3ObjectKey(s3Key);
                    rc.setPublishedAt(OffsetDateTime.now());
                    reportCardRepository.save(rc);

                    log.info("Generated report card PDF {} for enrollment {}", s3Key, enrollmentId);
                });
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Report card generation failed", t);
        }
    }

    private byte[] renderReportCardPdf(
            String tenantName,
            String termName,
            String studentName,
            String admissionNo,
            String sectionName,
            List<ScoreLine> lines,
            BigDecimal pct,
            BigDecimal gpa,
            String letter) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                var bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
                var regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

                cs.beginText();
                cs.setFont(bold, 18);
                cs.newLineAtOffset(50, 730);
                cs.showText(tenantName);
                cs.setFont(regular, 12);
                cs.newLineAtOffset(0, -24);
                cs.showText("Official Term Report Card - " + termName);
                cs.newLineAtOffset(0, -24);
                cs.showText("Student: " + studentName + " (" + admissionNo + ")");
                cs.newLineAtOffset(0, -18);
                cs.showText("Section: " + sectionName);
                cs.newLineAtOffset(0, -28);

                cs.setFont(bold, 11);
                cs.showText("Subject / Assessment                         Score");
                cs.setFont(regular, 11);

                for (ScoreLine row : lines) {
                    cs.newLineAtOffset(0, -18);
                    String line = String.format("%-24s %-22s %s / %s",
                            row.subjectName(), row.title(),
                            row.absent() ? "ABS" : row.obtained(),
                            row.maxMarks());
                    cs.showText(line);
                }

                cs.newLineAtOffset(0, -32);
                cs.setFont(bold, 12);
                cs.showText(String.format("Overall: %s%%   |   GPA: %s   |   Grade: %s", pct, gpa, letter));
                cs.endText();
            }

            doc.save(out);
            return out.toByteArray();
        }
    }

    private record ScoreLine(String subjectName, String title, BigDecimal obtained, BigDecimal maxMarks, boolean absent) {}
}
