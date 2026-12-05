package com.sms.worker;

import com.sms.shared.tenant.TenantContext;
import io.awspring.cloud.sqs.annotation.SqsListener;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.ses.model.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@ConditionalOnProperty(name = "sms.worker.enabled", havingValue = "true")
public class WorkerListeners {

    private static final Logger log = LoggerFactory.getLogger(WorkerListeners.class);

    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;
    private final SesClient sesClient;
    private final S3Client s3Client;

    @Value("${sms.aws.ses.from-address}")
    private String fromAddress;

    @Value("${sms.aws.s3.report-cards-bucket}")
    private String reportCardsBucket;

    public WorkerListeners(
            ObjectMapper objectMapper,
            JdbcTemplate jdbcTemplate,
            SesClient sesClient,
            S3Client s3Client) {
        this.objectMapper = objectMapper;
        this.jdbcTemplate = jdbcTemplate;
        this.sesClient = sesClient;
        this.s3Client = s3Client;
    }

    @SqsListener("${sms.aws.sqs.notifications-queue}")
    public void handleNotification(String rawMessage) {
        JsonNode envelope = objectMapper.readTree(rawMessage);
        // Unwrap SNS-to-SQS envelope if present
        JsonNode payload = envelope.has("Message")
                ? objectMapper.readTree(envelope.path("Message").asString("{}"))
                : envelope;

        UUID tenantId = UUID.fromString(payload.path("tenantId").asString(""));
        String recipientEmail = payload.path("recipientEmail").asString("");
        String subject = payload.path("subject").asString("School Notification");
        String body = payload.path("body").asString("");

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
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

                jdbcTemplate.update(
                        """
                        INSERT INTO notification_deliveries
                            (id, tenant_id, recipient_email, channel, subject, status, provider_msg_id, error_message)
                        VALUES (?, ?, ?, 'EMAIL', ?, ?, ?, ?)
                        """,
                        UUID.randomUUID(), tenantId, recipientEmail, subject, status, providerMsgId, error
                );
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Failed processing notification message", t);
        }
    }

    @SqsListener("${sms.aws.sqs.report-cards-queue}")
    public void handleReportCardGeneration(String rawMessage) {
        JsonNode payload = objectMapper.readTree(rawMessage);
        UUID tenantId = UUID.fromString(payload.path("tenantId").asString(""));
        UUID enrollmentId = UUID.fromString(payload.path("enrollmentId").asString(""));
        UUID termId = UUID.fromString(payload.path("termId").asString(""));

        try {
            ScopedValue.where(TenantContext.TENANT_ID, tenantId).call(() -> {
                var studentInfo = jdbcTemplate.queryForMap(
                        """
                        SELECT t.name AS tenant_name, s.admission_no,
                               s.first_name || ' ' || s.last_name AS student_name,
                               sec.name AS section_name, tm.name AS term_name
                        FROM enrollments e
                        JOIN students s ON s.id = e.student_id
                        JOIN sections sec ON sec.id = e.section_id
                        JOIN tenants t ON t.id = e.tenant_id
                        JOIN terms tm ON tm.id = ?
                        WHERE e.id = ?
                        """,
                        termId, enrollmentId
                );

                List<Map<String, Object>> scores = jdbcTemplate.queryForList(
                        """
                        SELECT sub.name AS subject_name, a.title, a.max_marks,
                               COALESCE(sc.marks_obtained, 0) AS marks_obtained,
                               COALESCE(sc.is_absent, FALSE) AS is_absent
                        FROM assessments a
                        JOIN section_subject_allocations ssa ON ssa.id = a.section_subject_id
                        JOIN subjects sub ON sub.id = ssa.subject_id
                        LEFT JOIN assessment_scores sc ON sc.assessment_id = a.id AND sc.enrollment_id = ?
                        WHERE a.term_id = ?
                        ORDER BY sub.name, a.title
                        """,
                        enrollmentId, termId
                );

                BigDecimal totalMax = BigDecimal.ZERO;
                BigDecimal totalObtained = BigDecimal.ZERO;
                for (var row : scores) {
                    totalMax = totalMax.add((BigDecimal) row.get("max_marks"));
                    totalObtained = totalObtained.add((BigDecimal) row.get("marks_obtained"));
                }

                BigDecimal pct = totalMax.compareTo(BigDecimal.ZERO) > 0
                        ? totalObtained.multiply(BigDecimal.valueOf(100)).divide(totalMax, 2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;
                BigDecimal gpa = pct.divide(BigDecimal.valueOf(25), 2, RoundingMode.HALF_UP);
                String letter = pct.doubleValue() >= 90 ? "A+" : pct.doubleValue() >= 80 ? "A"
                        : pct.doubleValue() >= 70 ? "B" : pct.doubleValue() >= 60 ? "C" : "D";

                byte[] pdfBytes = renderReportCardPdf(studentInfo, scores, pct, gpa, letter);
                String s3Key = "tenants/" + tenantId + "/report-cards/" + termId + "/" + enrollmentId + ".pdf";

                s3Client.putObject(
                        PutObjectRequest.builder()
                                .bucket(reportCardsBucket)
                                .key(s3Key)
                                .contentType("application/pdf")
                                .build(),
                        RequestBody.fromBytes(pdfBytes)
                );

                jdbcTemplate.update(
                        """
                        UPDATE report_cards
                        SET percentage = ?, gpa = ?, letter_grade = ?, status = 'READY',
                            s3_object_key = ?, published_at = NOW()
                        WHERE enrollment_id = ? AND term_id = ?
                        """,
                        pct, gpa, letter, s3Key, enrollmentId, termId
                );
                log.info("Generated report card PDF {} for enrollment {}", s3Key, enrollmentId);
                return null;
            });
        } catch (Throwable t) {
            throw new IllegalStateException("Report card generation failed", t);
        }
    }

    private byte[] renderReportCardPdf(
            Map<String, Object> info,
            List<Map<String, Object>> scores,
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
                cs.showText(String.valueOf(info.get("tenant_name")));
                cs.setFont(regular, 12);
                cs.newLineAtOffset(0, -24);
                cs.showText("Official Term Report Card - " + info.get("term_name"));
                cs.newLineAtOffset(0, -24);
                cs.showText("Student: " + info.get("student_name") + " (" + info.get("admission_no") + ")");
                cs.newLineAtOffset(0, -18);
                cs.showText("Section: " + info.get("section_name"));
                cs.newLineAtOffset(0, -28);

                cs.setFont(bold, 11);
                cs.showText("Subject / Assessment                         Score");
                cs.setFont(regular, 11);

                for (var row : scores) {
                    cs.newLineAtOffset(0, -18);
                    String line = String.format("%-24s %-22s %s / %s",
                            row.get("subject_name"), row.get("title"),
                            Boolean.TRUE.equals(row.get("is_absent")) ? "ABS" : row.get("marks_obtained"),
                            row.get("max_marks"));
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
}
