package com.sms.audit;

import com.sms.shared.tenant.TenantContext;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(String action, String entityType, String entityId, String details) {
        UUID tenantId = TenantContext.currentTenantIdOrNull();
        if (tenantId == null) {
            return;
        }
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        AuditLog entry = new AuditLog();
        entry.setId(UUID.randomUUID());
        entry.setTenantId(tenantId);
        entry.setActorEmail(actor != null ? actor.email() : "system");
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setDetails(details);
        auditLogRepository.save(entry);
    }

    public List<AuditController.AuditLogSummary> listRecent(int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, safeLimit)).stream()
                .map(a -> new AuditController.AuditLogSummary(
                        a.getId(), a.getActorEmail(), a.getAction(), a.getEntityType(),
                        a.getEntityId(), a.getDetails(), a.getCreatedAt()
                ))
                .toList();
    }
}
