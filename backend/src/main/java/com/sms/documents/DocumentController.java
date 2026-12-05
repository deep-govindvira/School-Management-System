package com.sms.documents;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping("/presign-upload")
    @PreAuthorize("hasAuthority('STUDENT_WRITE') or hasAuthority('ATTENDANCE_READ')")
    public PresignedUrlResponse presignUpload(@Valid @RequestBody PresignUploadRequest req) {
        return documentService.presignUpload(req);
    }

    @GetMapping("/presign-download")
    @PreAuthorize("isAuthenticated()")
    public PresignedUrlResponse presignDownload(@RequestParam String objectKey) {
        return documentService.presignDownload(objectKey);
    }

    public record PresignUploadRequest(
            @NotBlank @Pattern(regexp = "students|leave-requests|assignments") String module,
            @NotBlank String fileName,
            @NotBlank String contentType
    ) {}

    public record PresignedUrlResponse(String url, String objectKey, int expiresInSeconds) {}
}
