package com.sms.documents;

import com.sms.shared.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
public class DocumentController {

    private final S3Presigner s3Presigner;

    @Value("${sms.aws.s3.documents-bucket}")
    private String documentsBucket;

    public DocumentController(S3Presigner s3Presigner) {
        this.s3Presigner = s3Presigner;
    }

    @PostMapping("/presign-upload")
    @PreAuthorize("hasAuthority('STUDENT_WRITE') or hasAuthority('ATTENDANCE_READ')")
    public PresignedUrlResponse presignUpload(@Valid @RequestBody PresignUploadRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String safeFileName = req.fileName().replaceAll("[^a-zA-Z0-9._-]", "_");
        String objectKey = "tenants/" + tenantId + "/" + req.module() + "/" + UUID.randomUUID() + "-" + safeFileName;

        PutObjectRequest putObjectRequest = PutObjectRequest.builder()
                .bucket(documentsBucket)
                .key(objectKey)
                .contentType(req.contentType())
                .build();

        var presigned = s3Presigner.presignPutObject(PutObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(10))
                .putObjectRequest(putObjectRequest)
                .build());

        return new PresignedUrlResponse(presigned.url().toString(), objectKey, 600);
    }

    @GetMapping("/presign-download")
    @PreAuthorize("isAuthenticated()")
    public PresignedUrlResponse presignDownload(@RequestParam String objectKey) {
        UUID tenantId = TenantContext.requireTenantId();
        String expectedPrefix = "tenants/" + tenantId + "/";
        if (!objectKey.startsWith(expectedPrefix)) {
            throw new AccessDeniedException("Cross-tenant S3 object access denied");
        }

        var presigned = s3Presigner.presignGetObject(GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(10))
                .getObjectRequest(GetObjectRequest.builder()
                        .bucket(documentsBucket)
                        .key(objectKey)
                        .build())
                .build());

        return new PresignedUrlResponse(presigned.url().toString(), objectKey, 600);
    }

    public record PresignUploadRequest(
            @NotBlank @Pattern(regexp = "students|leave-requests|assignments") String module,
            @NotBlank String fileName,
            @NotBlank String contentType
    ) {}

    public record PresignedUrlResponse(String url, String objectKey, int expiresInSeconds) {}
}
