package com.sms.identity;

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
@RequestMapping("/api/v1/school/users")
@PreAuthorize("hasRole('SCHOOL_ADMIN')")
public class SchoolUserController {

    private final SchoolUserService schoolUserService;

    public SchoolUserController(SchoolUserService schoolUserService) {
        this.schoolUserService = schoolUserService;
    }

    @GetMapping
    public List<SchoolUserSummary> listUsers() {
        return schoolUserService.listUsers();
    }

    @PostMapping
    public SchoolUserSummary createUser(@Valid @RequestBody CreateSchoolUserRequest req) {
        return schoolUserService.createUser(req);
    }

    @PutMapping("/{userId}")
    public SchoolUserSummary updateUser(
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateSchoolUserRequest req) {
        return schoolUserService.updateUser(userId, req);
    }

    @PutMapping("/{userId}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(
            @PathVariable UUID userId,
            @Valid @RequestBody ResetUserPasswordRequest req) {
        schoolUserService.resetPassword(userId, req.password());
    }

    @PutMapping("/{userId}/status")
    public SchoolUserSummary updateStatus(
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserStatusRequest req) {
        return schoolUserService.updateStatus(userId, req.status());
    }

    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeUser(@PathVariable UUID userId) {
        schoolUserService.removeUser(userId);
    }

    public record CreateSchoolUserRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            String phone,
            @NotBlank String roleCode,
            @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") String password
    ) {}

    public record UpdateUserStatusRequest(@NotBlank String status) {}

    public record UpdateSchoolUserRequest(
            @NotBlank String fullName,
            String phone,
            @NotBlank String roleCode
    ) {}

    public record ResetUserPasswordRequest(
            @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") String password
    ) {}

    public record SchoolUserSummary(
            UUID id,
            String email,
            String fullName,
            String phone,
            String status,
            List<String> roles
    ) {}
}
