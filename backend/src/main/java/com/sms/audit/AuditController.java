package com.sms.audit;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/audit-logs")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public List<AuditLogSummary> listAuditLogs(@RequestParam(defaultValue = "100") int limit) {
        return auditService.listRecent(limit);
    }

    public record AuditLogSummary(
            UUID id,
            String actorEmail,
            String action,
            String entityType,
            String entityId,
            String details,
            OffsetDateTime createdAt
    ) {}
}
