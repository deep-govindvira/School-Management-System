package com.sms.catalog;

import com.sms.ai.KnowledgeChunkService;
import com.sms.audit.AuditService;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class CatalogService {

    private final SchoolSubjectRepository subjectRepository;
    private final FeeTemplateRepository feeTemplateRepository;
    private final AuditService auditService;
    private final KnowledgeChunkService knowledgeChunkService;

    public CatalogService(
            SchoolSubjectRepository subjectRepository,
            FeeTemplateRepository feeTemplateRepository,
            AuditService auditService,
            KnowledgeChunkService knowledgeChunkService) {
        this.subjectRepository = subjectRepository;
        this.feeTemplateRepository = feeTemplateRepository;
        this.auditService = auditService;
        this.knowledgeChunkService = knowledgeChunkService;
    }

    public CatalogController.CatalogOverview getOverview() {
        List<CatalogController.SubjectSummary> subjects = subjectRepository.findAllByOrderByNameAsc().stream()
                .map(s -> new CatalogController.SubjectSummary(s.getId(), s.getCode(), s.getName()))
                .toList();
        List<CatalogController.FeeTemplateSummary> feeTemplates = feeTemplateRepository.findAllByOrderByTitleAsc().stream()
                .map(f -> new CatalogController.FeeTemplateSummary(f.getId(), f.getTitle(), f.getAmountMinor()))
                .toList();
        return new CatalogController.CatalogOverview(subjects, feeTemplates);
    }

    @Transactional
    public CatalogController.SubjectSummary createSubject(CatalogController.CreateSubjectRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String name = req.name().trim();
        if (subjectRepository.existsByNameIgnoreCase(name)) {
            throw new DomainConflictException("Subject '" + name + "' already exists");
        }
        SchoolSubject subject = new SchoolSubject();
        subject.setId(UUID.randomUUID());
        subject.setTenantId(tenantId);
        subject.setCode(req.code().trim().toUpperCase());
        subject.setName(name);
        SchoolSubject saved = subjectRepository.save(subject);
        auditService.record("SUBJECT_ADDED", "SUBJECT", saved.getId().toString(),
                saved.getCode() + " · " + saved.getName());
        return new CatalogController.SubjectSummary(saved.getId(), saved.getCode(), saved.getName());
    }

    @Transactional
    public void deleteSubject(UUID subjectId) {
        SchoolSubject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new DomainNotFoundException("Subject not found"));
        subjectRepository.delete(subject);
        auditService.record("SUBJECT_DELETED", "SUBJECT", subjectId.toString(),
                "Deleted subject '" + subject.getName() + "'");
    }

    @Transactional
    public CatalogController.FeeTemplateSummary createFeeTemplate(CatalogController.CreateFeeTemplateRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String title = req.title().trim();
        if (feeTemplateRepository.existsByTitleIgnoreCase(title)) {
            throw new DomainConflictException("Fee head '" + title + "' already exists");
        }
        FeeTemplate tpl = new FeeTemplate();
        tpl.setId(UUID.randomUUID());
        tpl.setTenantId(tenantId);
        tpl.setTitle(title);
        tpl.setAmountMinor(req.amountInr() * 100L);
        FeeTemplate saved = feeTemplateRepository.save(tpl);
        auditService.record("FEE_TEMPLATE_ADDED", "FEE_TEMPLATE", saved.getId().toString(),
                saved.getTitle() + " (INR " + req.amountInr() + ")");
        knowledgeChunkService.upsertSourceChunk(
                tenantId, "FEE_TEMPLATE", saved.getId(), null, saved.getTitle(),
                "Standard Fee Head: " + saved.getTitle() + " - INR " + req.amountInr());
        return new CatalogController.FeeTemplateSummary(saved.getId(), saved.getTitle(), saved.getAmountMinor());
    }

    @Transactional
    public void deleteFeeTemplate(UUID templateId) {
        FeeTemplate tpl = feeTemplateRepository.findById(templateId)
                .orElseThrow(() -> new DomainNotFoundException("Fee head not found"));
        feeTemplateRepository.delete(tpl);
        knowledgeChunkService.deleteSourceChunk(tpl.getTenantId(), "FEE_TEMPLATE", templateId);
        auditService.record("FEE_TEMPLATE_DELETED", "FEE_TEMPLATE", templateId.toString(),
                "Deleted fee head '" + tpl.getTitle() + "'");
    }
}
