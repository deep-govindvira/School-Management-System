package com.sms.comms;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class CommsController {

    private final CommsService commsService;

    public CommsController(CommsService commsService) {
        this.commsService = commsService;
    }

    @GetMapping("/announcements")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<AnnouncementDto> listAnnouncements() {
        return commsService.listAnnouncements();
    }

    @PostMapping("/announcements")
    @PreAuthorize("hasAuthority('ANNOUNCEMENT_WRITE')")
    public AnnouncementDto publishAnnouncement(@Valid @RequestBody CreateAnnouncementRequest req) {
        return commsService.publishAnnouncement(req);
    }

    @GetMapping("/notifications")
    @PreAuthorize("hasAuthority('TENANT_READ')")
    public List<NotificationDeliveryDto> listDeliveries() {
        return commsService.listDeliveries();
    }

    public record AnnouncementDto(UUID id, String title, String body, String audienceScope,
                                  String authorName, OffsetDateTime publishedAt) {}
    public record CreateAnnouncementRequest(@NotBlank String title, @NotBlank String body,
                                            @NotBlank String audienceScope, UUID sectionId) {}
    public record NotificationDeliveryDto(UUID id, String recipientEmail, String channel, String subject,
                                          String status, String providerMsgId, OffsetDateTime createdAt) {}
}
