package com.sms.notices;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/notices")
public class NoticeController {

    private final NoticeService noticeService;

    public NoticeController(NoticeService noticeService) {
        this.noticeService = noticeService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public List<NoticeSummary> listNotices() {
        return noticeService.listNotices();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('PRINCIPAL', 'SCHOOL_ADMIN')")
    public NoticeSummary createNotice(@Valid @RequestBody NoticeRequest req) {
        return noticeService.createNotice(req);
    }

    @PutMapping("/{noticeId}")
    @PreAuthorize("hasAnyRole('PRINCIPAL', 'SCHOOL_ADMIN')")
    public NoticeSummary updateNotice(
            @PathVariable UUID noticeId,
            @Valid @RequestBody NoticeRequest req) {
        return noticeService.updateNotice(noticeId, req);
    }

    @DeleteMapping("/{noticeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('PRINCIPAL', 'SCHOOL_ADMIN')")
    public void deleteNotice(@PathVariable UUID noticeId) {
        noticeService.deleteNotice(noticeId);
    }

    public record NoticeRequest(
            @NotBlank String title,
            @NotBlank String body,
            @NotBlank String audience
    ) {}

    public record NoticeSummary(
            UUID id,
            String title,
            String body,
            String audience,
            String authorName,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {}
}
