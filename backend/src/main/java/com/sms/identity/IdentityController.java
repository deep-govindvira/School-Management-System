package com.sms.identity;

import com.sms.platform.TenantLookupService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class IdentityController {

    private final IdentityService identityService;

    public IdentityController(IdentityService identityService) {
        this.identityService = identityService;
    }

    @PostMapping("/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return identityService.login(req);
    }

    @GetMapping("/me")
    public MeResponse me() {
        return identityService.getMe();
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    public List<UserSummary> listUsers() {
        return identityService.listUsers();
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    public UserSummary createUser(@Valid @RequestBody CreateUserRequest req) {
        return identityService.createUser(req);
    }

    public record LoginRequest(@NotBlank String tenantSlug, @NotBlank @Email String email, @NotBlank String password) {}
    public record LoginResponse(String idToken, String accessToken, String refreshToken, Integer expiresIn,
                                TenantLookupService.TenantSummary tenant) {}
    public record DashboardStats(int activeStudents, int sections, long pendingFeesMinor, int todayAttendanceSessions) {}
    public record MeResponse(UUID userId, String email, String fullName, Set<String> roles,
                             Set<String> permissions, TenantLookupService.TenantSummary tenant,
                             List<String> enabledFeatures, List<UUID> assignedSectionIds,
                             List<UUID> linkedStudentIds, DashboardStats stats) {}
    public record UserSummary(UUID id, String email, String fullName, String phone, String status, String roles) {}
    public record CreateUserRequest(@NotBlank @Email String email, @NotBlank String fullName,
                                    String phone, @NotBlank String roleCode,
                                    @NotNull UUID campusId, @NotBlank String temporaryPassword) {}
}
