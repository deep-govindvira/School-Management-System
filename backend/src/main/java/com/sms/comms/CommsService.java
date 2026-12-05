package com.sms.comms;

import com.sms.directory.Guardian;
import com.sms.directory.GuardianRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.platform.TenantLookupService;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CommsService {

    private static final Logger log = LoggerFactory.getLogger(CommsService.class);

    private final AnnouncementRepository announcementRepository;
    private final NotificationDeliveryRepository deliveryRepository;
    private final UserRepository userRepository;
    private final GuardianRepository guardianRepository;
    private final SnsClient snsClient;
    private final ObjectMapper objectMapper;
    private final TenantLookupService tenantLookupService;

    @Value("${sms.aws.sns.domain-events-topic}")
    private String domainEventsTopicArn;

    public CommsService(
            AnnouncementRepository announcementRepository,
            NotificationDeliveryRepository deliveryRepository,
            UserRepository userRepository,
            GuardianRepository guardianRepository,
            SnsClient snsClient,
            ObjectMapper objectMapper,
            TenantLookupService tenantLookupService) {
        this.announcementRepository = announcementRepository;
        this.deliveryRepository = deliveryRepository;
        this.userRepository = userRepository;
        this.guardianRepository = guardianRepository;
        this.snsClient = snsClient;
        this.objectMapper = objectMapper;
        this.tenantLookupService = tenantLookupService;
    }

    public List<CommsController.AnnouncementDto> listAnnouncements() {
        Map<UUID, String> userNames = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        return announcementRepository.findAllByOrderByPublishedAtDesc(PageRequest.of(0, 50)).stream()
                .map(a -> new CommsController.AnnouncementDto(
                        a.getId(), a.getTitle(), a.getBody(), a.getAudienceScope(),
                        userNames.getOrDefault(a.getAuthorUserId(), ""), a.getPublishedAt()
                ))
                .toList();
    }

    @Transactional
    public CommsController.AnnouncementDto publishAnnouncement(CommsController.CreateAnnouncementRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        var actor = TenantContext.currentActorOrNull();

        Announcement ann = new Announcement();
        ann.setId(UUID.randomUUID());
        ann.setTenantId(tenantId);
        ann.setSectionId(req.sectionId());
        ann.setAuthorUserId(actor.userId());
        ann.setTitle(req.title());
        ann.setBody(req.body());
        ann.setAudienceScope(req.audienceScope());
        announcementRepository.save(ann);

        List<String> recipientEmails = guardianRepository.findAllByOrderByFullNameAsc().stream()
                .map(Guardian::getEmail)
                .distinct()
                .toList();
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
            } catch (Exception ex) {
                log.warn("Failed to publish announcement email event for {}: {}", email, ex.getMessage());
            }
        }

        tenantLookupService.recordAudit("ANNOUNCEMENT_PUBLISHED", "announcement", ann.getId().toString(),
                "{\"title\":\"" + req.title() + "\"}");
        log.info("Published announcement title={} recipients={}", req.title(), recipientEmails.size());
        return listAnnouncements().stream().filter(a -> a.id().equals(ann.getId())).findFirst().orElseThrow();
    }

    public List<CommsController.NotificationDeliveryDto> listDeliveries() {
        return deliveryRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 50)).stream()
                .map(d -> new CommsController.NotificationDeliveryDto(
                        d.getId(), d.getRecipientEmail(), d.getChannel(), d.getSubject(),
                        d.getStatus(), d.getProviderMsgId(), d.getCreatedAt()
                ))
                .toList();
    }
}
