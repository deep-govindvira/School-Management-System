package com.sms.identity;

import com.sms.platform.TenantLookupService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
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

    @PostMapping("/auth/refresh")
    public LoginResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return identityService.refresh(req);
    }

    @GetMapping("/me")
    public MeResponse me() {
        return identityService.getMe();
    }

    @PutMapping("/me")
    public MeResponse updateProfile(@Valid @RequestBody UpdateProfileRequest req) {
        return identityService.updateOwnProfile(req.fullName(), req.phone());
    }

    @PutMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeOwnPassword(@Valid @RequestBody ChangePasswordRequest req) {
        identityService.changeOwnPassword(req.currentPassword(), req.newPassword());
    }

    @GetMapping("/roles")
    public List<RoleSummary> listRoles() {
        return identityService.listSystemRoles();
    }

    public record LoginRequest(@NotBlank String tenantSlug, @NotBlank @Email String email, @NotBlank String password) {}
    public record RefreshRequest(@NotBlank String tenantSlug, @NotBlank String refreshToken) {}
    public record LoginResponse(String idToken, String accessToken, String refreshToken, Integer expiresIn,
                                TenantLookupService.TenantSummary tenant) {}
    public record RoleSummary(String code, String name, String scope) {}
    public record MeResponse(UUID userId, String email, String fullName, String phone, Set<String> roles,
                             TenantLookupService.TenantSummary tenant, List<RoleSummary> systemRoles) {}
    public record UpdateProfileRequest(@NotBlank String fullName, String phone) {}
    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, message = "New password must be at least 8 characters") String newPassword
    ) {}
}
