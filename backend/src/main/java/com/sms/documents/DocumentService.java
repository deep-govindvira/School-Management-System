package com.sms.documents;

import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.UUID;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final S3Presigner s3Presigner;

    @Value("${sms.aws.s3.documents-bucket}")
    private String documentsBucket;

    public DocumentService(S3Presigner s3Presigner) {
        this.s3Presigner = s3Presigner;
    }

    public DocumentController.PresignedUrlResponse presignUpload(DocumentController.PresignUploadRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        String safeFileName = req.fileName().replaceAll("[^a-zA-Z0-9._-]", "_");
        String objectKey = "tenants/" + tenantId + "/" + req.module() + "/" + UUID.randomUUID() + "-" + safeFileName;

        var presigned = s3Presigner.presignPutObject(PutObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(10))
                .putObjectRequest(PutObjectRequest.builder()
                        .bucket(documentsBucket)
                        .key(objectKey)
                        .contentType(req.contentType())
                        .build())
                .build());

        log.debug("Issued S3 presigned upload key={}", objectKey);
        return new DocumentController.PresignedUrlResponse(presigned.url().toString(), objectKey, 600);
    }

    public DocumentController.PresignedUrlResponse presignDownload(String objectKey) {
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

        return new DocumentController.PresignedUrlResponse(presigned.url().toString(), objectKey, 600);
    }
}
