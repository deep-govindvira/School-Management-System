package com.sms.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/catalog")
public class CatalogController {

    private final CatalogService catalogService;

    public CatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public CatalogOverview overview() {
        return catalogService.getOverview();
    }

    @PostMapping("/subjects")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public SubjectSummary createSubject(@Valid @RequestBody CreateSubjectRequest req) {
        return catalogService.createSubject(req);
    }

    @DeleteMapping("/subjects/{subjectId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void deleteSubject(@PathVariable UUID subjectId) {
        catalogService.deleteSubject(subjectId);
    }

    @PostMapping("/fee-templates")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public FeeTemplateSummary createFeeTemplate(@Valid @RequestBody CreateFeeTemplateRequest req) {
        return catalogService.createFeeTemplate(req);
    }

    @DeleteMapping("/fee-templates/{templateId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'SCHOOL_ADMIN', 'PRINCIPAL')")
    public void deleteFeeTemplate(@PathVariable UUID templateId) {
        catalogService.deleteFeeTemplate(templateId);
    }

    public record CreateSubjectRequest(@NotBlank String code, @NotBlank String name) {}

    public record CreateFeeTemplateRequest(@NotBlank String title, @Min(1) long amountInr) {}

    public record SubjectSummary(UUID id, String code, String name) {}

    public record FeeTemplateSummary(UUID id, String title, long amountMinor) {}

    public record CatalogOverview(
            List<SubjectSummary> subjects,
            List<FeeTemplateSummary> feeTemplates
    ) {}
}
