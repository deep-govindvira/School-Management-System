package com.sms.shared.aws;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.awscore.client.builder.AwsClientBuilder;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.kms.KmsClient;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.ssm.SsmClient;

import java.net.URI;

@Configuration
public class AwsConfig {

    @Value("${sms.aws.endpoint:}")
    private String awsEndpoint;

    @Value("${sms.aws.region:us-east-1}")
    private String awsRegion;

    @Value("${sms.aws.s3.path-style-access:false}")
    private boolean pathStyleAccess;

    private <B extends AwsClientBuilder<B, C>, C> B configure(B builder) {
        builder.region(Region.of(awsRegion));
        if (StringUtils.hasText(awsEndpoint)) {
            builder.endpointOverride(URI.create(awsEndpoint));
            builder.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create("test", "test")));
        } else {
            builder.credentialsProvider(DefaultCredentialsProvider.create());
        }
        return builder;
    }

    @Bean
    public S3Presigner s3Presigner() {
        S3Presigner.Builder builder = S3Presigner.builder()
                .region(Region.of(awsRegion))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(pathStyleAccess)
                        .build());
        if (StringUtils.hasText(awsEndpoint)) {
            // Presigned URLs returned to the browser should resolve via localhost:4566 when running locally
            String publicEndpoint = awsEndpoint.replace("host.docker.internal", "localhost");
            builder.endpointOverride(URI.create(publicEndpoint));
            builder.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create("test", "test")));
        } else {
            builder.credentialsProvider(DefaultCredentialsProvider.create());
        }
        return builder.build();
    }

    @Bean
    public CognitoIdentityProviderClient cognitoClient() {
        return configure(CognitoIdentityProviderClient.builder()).build();
    }

    @Bean
    public KmsClient kmsClient() {
        return configure(KmsClient.builder()).build();
    }

    @Bean
    public SecretsManagerClient secretsManagerClient() {
        return configure(SecretsManagerClient.builder()).build();
    }

    @Bean
    public SsmClient ssmClient() {
        return configure(SsmClient.builder()).build();
    }

    @Bean
    public SesClient sesClient() {
        return configure(SesClient.builder()).build();
    }

    @Bean
    public SnsClient snsClient() {
        return configure(SnsClient.builder()).build();
    }

    @Bean
    public SqsClient sqsClient() {
        return configure(SqsClient.builder()).build();
    }
}
