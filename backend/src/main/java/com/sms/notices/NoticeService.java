package com.sms.notices;

import com.sms.ai.KnowledgeChunkService;
import com.sms.audit.AuditService;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class NoticeService {

    private static final Logger log = LoggerFactory.getLogger(NoticeService.class);

    private static final Set<String> VALID_AUDIENCES = Set.of("ALL", "STAFF", "PARENTS_STUDENTS");

    private final SchoolNoticeRepository noticeRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final KnowledgeChunkService knowledgeChunkService;

    public NoticeService(
            SchoolNoticeRepository noticeRepository,
            UserRepository userRepository,
            AuditService auditService,
            KnowledgeChunkService knowledgeChunkService) {
        this.noticeRepository = noticeRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.knowledgeChunkService = knowledgeChunkService;
    }

    public List<NoticeController.NoticeSummary> listNotices() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isManager = actor != null && (actor.hasRole("PRINCIPAL") || actor.hasRole("SCHOOL_ADMIN"));
        boolean isStaff = actor != null && (actor.hasRole("TEACHER") || actor.hasRole("ACCOUNTANT") || actor.hasRole("LIBRARIAN"));

        Map<UUID, String> userNames = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        return noticeRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(n -> isVisibleToActor(n.getAudience(), isManager, isStaff))
                .map(n -> toSummary(n, userNames.getOrDefault(n.getAuthorUserId(), "School Administration")))
                .toList();
    }

    @Transactional
    public NoticeController.NoticeSummary createNotice(NoticeController.NoticeRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        String audience = normalizeAudience(req.audience());

        SchoolNotice notice = new SchoolNotice();
        notice.setId(UUID.randomUUID());
        notice.setTenantId(tenantId);
        notice.setAuthorUserId(actor.userId());
        notice.setTitle(req.title().trim());
        notice.setBody(req.body().trim());
        notice.setAudience(audience);
        notice.setUpdatedAt(OffsetDateTime.now());
        SchoolNotice saved = noticeRepository.saveAndFlush(notice);

        auditService.record("NOTICE_PUBLISHED", "NOTICE", saved.getId().toString(),
                saved.getTitle() + " (" + audience + ")");
        knowledgeChunkService.upsertSourceChunk(
                tenantId, "NOTICE", saved.getId(), null, saved.getTitle(),
                "School Notice (" + audience + "): " + saved.getTitle() + " - " + saved.getBody());
        log.info("Posted school notice title='{}' audience={} tenant={}", saved.getTitle(), audience, tenantId);
        return toSummary(saved, actor.fullName());
    }

    @Transactional
    public NoticeController.NoticeSummary updateNotice(UUID noticeId, NoticeController.NoticeRequest req) {
        String audience = normalizeAudience(req.audience());
        SchoolNotice notice = noticeRepository.findById(noticeId)
                .orElseThrow(() -> new DomainNotFoundException("Notice not found: " + noticeId));

        notice.setTitle(req.title().trim());
        notice.setBody(req.body().trim());
        notice.setAudience(audience);
        notice.setUpdatedAt(OffsetDateTime.now());
        SchoolNotice saved = noticeRepository.saveAndFlush(notice);

        String authorName = userRepository.findById(saved.getAuthorUserId())
                .map(User::getFullName)
                .orElse("School Administration");
        auditService.record("NOTICE_UPDATED", "NOTICE", saved.getId().toString(),
                saved.getTitle() + " (" + audience + ")");
        knowledgeChunkService.upsertSourceChunk(
                TenantContext.requireTenantId(), "NOTICE", saved.getId(), null, saved.getTitle(),
                "School Notice (" + audience + "): " + saved.getTitle() + " - " + saved.getBody());
        log.info("Updated school notice id={} tenant={}", noticeId, TenantContext.requireTenantId());
        return toSummary(saved, authorName);
    }

    @Transactional
    public void deleteNotice(UUID noticeId) {
        SchoolNotice notice = noticeRepository.findById(noticeId)
                .orElseThrow(() -> new DomainNotFoundException("Notice not found: " + noticeId));
        noticeRepository.delete(notice);
        knowledgeChunkService.deleteSourceChunk(notice.getTenantId(), "NOTICE", noticeId);
        auditService.record("NOTICE_DELETED", "NOTICE", noticeId.toString(), notice.getTitle());
        log.info("Deleted school notice id={} tenant={}", noticeId, TenantContext.requireTenantId());
    }

    private static boolean isVisibleToActor(String audience, boolean isManager, boolean isStaff) {
        if (isManager || "ALL".equals(audience)) {
            return true;
        }
        if ("STAFF".equals(audience)) {
            return isStaff;
        }
        if ("PARENTS_STUDENTS".equals(audience)) {
            return !isStaff;
        }
        return false;
    }

    private static String normalizeAudience(String rawAudience) {
        String normalized = rawAudience.trim().toUpperCase();
        if (!VALID_AUDIENCES.contains(normalized)) {
            throw new IllegalArgumentException("Audience must be ALL, STAFF, or PARENTS_STUDENTS");
        }
        return normalized;
    }

    private static NoticeController.NoticeSummary toSummary(SchoolNotice n, String authorName) {
        return new NoticeController.NoticeSummary(
                n.getId(), n.getTitle(), n.getBody(), n.getAudience(), authorName, n.getCreatedAt(), n.getUpdatedAt()
        );
    }
}
