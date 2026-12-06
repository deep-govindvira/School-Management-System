package com.sms.platform;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PlatformController {

    private final PlatformService platformService;

    public PlatformController(PlatformService platformService) {
        this.platformService = platformService;
    }

    @GetMapping("/tenants/resolve")
    public TenantLookupService.TenantSummary resolveTenant(@RequestParam String slug) {
        return platformService.resolveTenant(slug);
    }

    @GetMapping("/tenants/public")
    public List<TenantLookupService.TenantSummary> listPublicTenants() {
        return platformService.listPublicTenants();
    }

    @GetMapping("/platform/schools")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<SchoolSummary> listSchools() {
        return platformService.listSchools();
    }

    @PostMapping("/platform/schools")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SchoolSummary registerSchool(@Valid @RequestBody RegisterSchoolRequest req) {
        return platformService.registerSchool(req);
    }

    @PutMapping("/platform/schools/{tenantId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SchoolSummary renameSchool(
            @PathVariable UUID tenantId,
            @Valid @RequestBody UpdateSchoolNameRequest req) {
        return platformService.renameSchool(tenantId, req.name());
    }

    @DeleteMapping("/platform/schools/{tenantId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public void deleteSchool(@PathVariable UUID tenantId) {
        platformService.deleteSchool(tenantId);
    }

    @PutMapping("/platform/schools/{tenantId}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SchoolSummary updateSchoolStatus(
            @PathVariable UUID tenantId,
            @Valid @RequestBody UpdateStatusRequest req) {
        return platformService.updateSchoolStatus(tenantId, req.status());
    }

    @PostMapping("/platform/schools/{tenantId}/admins")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SchoolAdminSummary addSchoolAdmin(
            @PathVariable UUID tenantId,
            @Valid @RequestBody AddSchoolAdminRequest req) {
        return platformService.addSchoolAdmin(tenantId, req);
    }

    @DeleteMapping("/platform/schools/{tenantId}/admins/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public void removeSchoolAdmin(
            @PathVariable UUID tenantId,
            @PathVariable UUID userId) {
        platformService.removeSchoolAdmin(tenantId, userId);
    }

    @PutMapping("/platform/schools/{tenantId}/admins/{userId}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SchoolAdminSummary updateSchoolAdminStatus(
            @PathVariable UUID tenantId,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateStatusRequest req) {
        return platformService.updateSchoolAdminStatus(tenantId, userId, req.status());
    }

    @PutMapping("/platform/schools/{tenantId}/admins/{userId}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public void resetSchoolAdminPassword(
            @PathVariable UUID tenantId,
            @PathVariable UUID userId,
            @Valid @RequestBody ResetPasswordRequest req) {
        platformService.resetSchoolAdminPassword(tenantId, userId, req.password());
    }

    public record RegisterSchoolRequest(
            @NotBlank String slug,
            @NotBlank String name,
            @NotBlank @Email String adminEmail,
            @NotBlank String adminFullName,
            @NotBlank String adminPassword
    ) {}

    public record AddSchoolAdminRequest(
            @NotBlank @Email String email,
            @NotBlank String fullName,
            @NotBlank String password
    ) {}

    public record UpdateStatusRequest(@NotBlank String status) {}

    public record UpdateSchoolNameRequest(@NotBlank String name) {}

    public record ResetPasswordRequest(
            @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") String password
    ) {}

    public record SchoolAdminSummary(UUID userId, String email, String fullName, String status) {}

    public record SchoolSummary(
            UUID id,
            String slug,
            String name,
            String status,
            List<SchoolAdminSummary> schoolAdmins
    ) {}
}
