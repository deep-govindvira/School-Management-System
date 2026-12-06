package com.sms.identity;

import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminDeleteUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

import java.util.Map;
import java.util.UUID;

@Service
public class CognitoDirectoryService {

    private final CognitoIdentityProviderClient cognitoClient;

    @Value("${sms.aws.cognito.user-pool-id}")
    private String userPoolId;

    @Value("${sms.aws.cognito.client-id}")
    private String clientId;

    public CognitoDirectoryService(CognitoIdentityProviderClient cognitoClient) {
        this.cognitoClient = cognitoClient;
    }

    public String createUser(UUID tenantId, String email, String password) {
        try {
            var created = cognitoClient.adminCreateUser(AdminCreateUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .userAttributes(
                            AttributeType.builder().name("email").value(email).build(),
                            AttributeType.builder().name("email_verified").value("true").build(),
                            AttributeType.builder().name("custom:tenant_id").value(tenantId.toString()).build()
                    )
                    .messageAction(MessageActionType.SUPPRESS)
                    .build());
            cognitoClient.adminSetUserPassword(AdminSetUserPasswordRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .password(password)
                    .permanent(true)
                    .build());
            if (created.user() != null) {
                return created.user().attributes().stream()
                        .filter(a -> "sub".equals(a.name()))
                        .map(AttributeType::value)
                        .findFirst()
                        .orElse(email);
            }
            return email;
        } catch (UsernameExistsException e) {
            throw new DomainConflictException("Email is already registered in authentication directory: " + email);
        } catch (CognitoIdentityProviderException e) {
            throw new IllegalArgumentException("Authentication provisioning rejected: " + e.awsErrorDetails().errorMessage());
        }
    }

    public void verifyPassword(String email, String password) {
        try {
            cognitoClient.initiateAuth(InitiateAuthRequest.builder()
                    .clientId(clientId)
                    .authFlow(AuthFlowType.USER_PASSWORD_AUTH)
                    .authParameters(Map.of(
                            "USERNAME", email,
                            "PASSWORD", password
                    ))
                    .build());
        } catch (CognitoIdentityProviderException e) {
            throw new AccessDeniedException("Current password is incorrect");
        }
    }

    public void setPermanentPassword(String email, String newPassword) {
        try {
            cognitoClient.adminSetUserPassword(AdminSetUserPasswordRequest.builder()
                    .userPoolId(userPoolId)
                    .username(email)
                    .password(newPassword)
                    .permanent(true)
                    .build());
        } catch (CognitoIdentityProviderException e) {
            throw new IllegalArgumentException("Password update rejected: " + e.awsErrorDetails().errorMessage());
        }
    }

    public void deleteUserQuietly(String username) {
        try {
            cognitoClient.adminDeleteUser(AdminDeleteUserRequest.builder()
                    .userPoolId(userPoolId)
                    .username(username)
                    .build());
        } catch (Exception ignored) {
            // best effort cleanup on rollback or delete
        }
    }

    public static String normalizeStatus(String rawStatus) {
        String normalized = rawStatus.trim().toUpperCase();
        if (!"ACTIVE".equals(normalized) && !"SUSPENDED".equals(normalized)) {
            throw new IllegalArgumentException("Status must be ACTIVE or SUSPENDED");
        }
        return normalized;
    }
}
