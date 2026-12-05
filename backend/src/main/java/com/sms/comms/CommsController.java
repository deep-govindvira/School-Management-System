package com.sms.comms;

import com.sms.platform.TenantLookupService;
import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;
import tools.jackson.databind.ObjectMapper;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class CommsController {

    private final JdbcTemplate jdbcTemplate;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public CommsController(
            JdbcTemplate jdbcTemplate,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.jdbcTemplate = jdbcTemplate;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    @GetMapping("/announcements")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AnnouncementDto> listAnnouncements() {
        return jdbcTemplate.query(
                """
                SELECT a.id, a.title, a.body, a.audience_scope, u.full_name AS author_name, a.published_at
                FROM announcements a
                JOIN users u ON u.id = a.author_user_id
                ORDER BY a.published_at DESC
                LIMIT 50
                """,
                (rs, rowNum) -> new AnnouncementDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("title"),
                        rs.getString("body"),
                        rs.getString("audience_scope"),
                        rs.getString("author_name"),
                        rs.getObject("published_at", OffsetDateTime.class)
                )
        );
    }

    @PostMapping("/announcements")
    @PreAuthorize("hasAuthority('ANNOUNCEMENT_WRITE')")
    @Transactional
    public AnnouncementDto publishAnnouncement(@Valid @RequestBody CreateAnnouncementRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();
        UUID id = UUID.randomUUID();

        jdbcTemplate.update(
                """
                INSERT INTO announcements (id, tenant_id, section_id, author_user_id, title, body, audience_scope)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                id, tenantId, req.sectionId(), actor.userId(), req.title(), req.body(), req.audienceScope()
        );

        List<String> recipientEmails = jdbcTemplate.queryForList(
                "SELECT DISTINCT email FROM guardians", String.class);
        for (String email : recipientEmails) {
            try {
                String msg = objectMapper.writeValueAsString(Map.of(
                        "eventType", "ANNOUNCEMENT",
                        "tenantId", tenantId.toString(),
                        "recipientEmail", email,
                        "subject", "[School Notice] " + req.title(),
                        "body", req.body()
                ));
                snsClient.publish(PublishRequest.builder()
                        .topicArn(domainEventsTopicArn)
                        .message(msg)
                        .build());
            } catch (Exception ignored) {}
        }

        tenantLookupService.recordAudit("ANNOUNCEMENT_PUBLISHED", "announcement", id.toString(),
                "{\"title\":\"" + req.title() + "\"}");

        return listAnnouncements().stream().filter(a -> a.id().equals(id)).findFirst().orElseThrow();
    }

    @GetMapping("/notifications")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<NotificationDeliveryDto> listDeliveries() {
        return jdbcTemplate.query(
                """
                SELECT id, recipient_email, channel, subject, status, provider_msg_id, created_at
                FROM notification_deliveries
                ORDER BY created_at DESC
                LIMIT 50
                """,
                (rs, rowNum) -> new NotificationDeliveryDto(
                        UUID.fromString(rs.getString("id")),
                        rs.getString("recipient_email"),
                        rs.getString("channel"),
                        rs.getString("subject"),
                        rs.getString("status"),
                        rs.getString("provider_msg_id"),
                        rs.getObject("created_at", OffsetDateTime.class)
                )
        );
    }

    public record AnnouncementDto(UUID id, String title, String body, String audienceScope,
                                  String authorName, OffsetDateTime publishedAt) {}
    public record CreateAnnouncementRequest(@NotBlank String title, @NotBlank String body,
                                            @NotBlank String audienceScope, UUID sectionId) {}
    public record NotificationDeliveryDto(UUID id, String recipientEmail, String channel, String subject,
                                          String status, String providerMsgId, OffsetDateTime createdAt) {}
}
