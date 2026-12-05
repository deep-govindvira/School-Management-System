#!/usr/bin/env bash
set -euo pipefail

export AWS_ENDPOINT_URL="${AWS_ENDPOINT_URL:-http://localhost:4566}"
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-test}"
export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-test}"
export AWS_PAGER=""

echo "==> Checking Floci health at ${AWS_ENDPOINT_URL}"
curl -sf "${AWS_ENDPOINT_URL}/_floci/health" >/dev/null || {
  echo "Floci is not reachable at ${AWS_ENDPOINT_URL}" >&2
  exit 1
}

echo "==> Creating S3 buckets"
for bucket in sms-documents-local sms-report-cards-local; do
  if ! aws s3api head-bucket --bucket "${bucket}" 2>/dev/null; then
    aws s3api create-bucket --bucket "${bucket}" >/dev/null
  fi
  aws s3api put-bucket-cors --bucket "${bucket}" --cors-configuration '{
    "CORSRules": [{
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
      "AllowedOrigins": ["http://localhost:5173", "http://127.0.0.1:5173"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }]
  }' >/dev/null
done

echo "==> Creating SQS queues and DLQs"
NOTIF_DLQ_URL=$(aws sqs create-queue --queue-name sms-notifications-dlq --query 'QueueUrl' --output text)
NOTIF_DLQ_ARN=$(aws sqs get-queue-attributes --queue-url "${NOTIF_DLQ_URL}" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)
NOTIF_QUEUE_URL=$(aws sqs create-queue --queue-name sms-notifications-queue \
  --attributes "{\"RedrivePolicy\":\"{\\\"deadLetterTargetArn\\\":\\\"${NOTIF_DLQ_ARN}\\\",\\\"maxReceiveCount\\\":\\\"3\\\"}\"}" \
  --query 'QueueUrl' --output text)
NOTIF_QUEUE_ARN=$(aws sqs get-queue-attributes --queue-url "${NOTIF_QUEUE_URL}" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)

REPORT_DLQ_URL=$(aws sqs create-queue --queue-name sms-report-cards-dlq --query 'QueueUrl' --output text)
REPORT_DLQ_ARN=$(aws sqs get-queue-attributes --queue-url "${REPORT_DLQ_URL}" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)
REPORT_QUEUE_URL=$(aws sqs create-queue --queue-name sms-report-cards-queue \
  --attributes "{\"RedrivePolicy\":\"{\\\"deadLetterTargetArn\\\":\\\"${REPORT_DLQ_ARN}\\\",\\\"maxReceiveCount\\\":\\\"3\\\"}\"}" \
  --query 'QueueUrl' --output text)

echo "==> Creating SNS topic and subscribing notifications queue"
TOPIC_ARN=$(aws sns create-topic --name sms-domain-events --query 'TopicArn' --output text)
aws sns subscribe --topic-arn "${TOPIC_ARN}" --protocol sqs --notification-endpoint "${NOTIF_QUEUE_ARN}" >/dev/null

echo "==> Creating EventBridge bus"
aws events describe-event-bus --name sms-events >/dev/null 2>&1 || \
  aws events create-event-bus --name sms-events >/dev/null

echo "==> Verifying SES sender identity"
aws ses verify-email-identity --email-address noreply@school-saas.local >/dev/null || true

echo "==> Creating KMS key & alias"
if ! aws kms describe-key --key-id alias/sms-local-cmk >/dev/null 2>&1; then
  KEY_ID=$(aws kms create-key --description "SMS Local CMK" --query 'KeyMetadata.KeyId' --output text)
  aws kms create-alias --alias-name alias/sms-local-cmk --target-key-id "${KEY_ID}" >/dev/null
fi

echo "==> Seeding Secrets Manager & SSM Parameter Store"
if ! aws secretsmanager describe-secret --secret-id sms/local/app-secrets >/dev/null 2>&1; then
  aws secretsmanager create-secret --name sms/local/app-secrets \
    --secret-string '{"paymentWebhookSecret":"whsec_local_demo_secret","jwtFallbackSecret":"local-dev-jwt-fallback-secret-32-chars"}' >/dev/null
fi
aws ssm put-parameter --name /sms/local/feature-flags/library-enabled --value "true" --type String --overwrite >/dev/null
aws ssm put-parameter --name /sms/local/feature-flags/transport-enabled --value "true" --type String --overwrite >/dev/null

echo "==> Provisioning Cognito User Pool & App Client"
POOL_ID=$(aws cognito-idp list-user-pools --max-results 60 \
  --query "UserPools[?Name=='sms-local-pool'].Id | [0]" --output text)
if [ -z "${POOL_ID}" ] || [ "${POOL_ID}" = "None" ]; then
  POOL_ID=$(aws cognito-idp create-user-pool --pool-name sms-local-pool \
    --auto-verified-attributes email \
    --schema '[{"Name":"email","AttributeDataType":"String","Required":true,"Mutable":true},{"Name":"tenant_id","AttributeDataType":"String","Required":false,"Mutable":true}]' \
    --query 'UserPool.Id' --output text)
fi

CLIENT_ID=$(aws cognito-idp list-user-pool-clients --user-pool-id "${POOL_ID}" --max-results 60 \
  --query "UserPoolClients[?ClientName=='sms-web-client'].ClientId | [0]" --output text)
if [ -z "${CLIENT_ID}" ] || [ "${CLIENT_ID}" = "None" ]; then
  CLIENT_ID=$(aws cognito-idp create-user-pool-client --user-pool-id "${POOL_ID}" \
    --client-name sms-web-client \
    --no-generate-secret \
    --explicit-auth-flows ALLOW_USER_PASSWORD_AUTH ALLOW_ADMIN_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH ALLOW_USER_SRP_AUTH \
    --query 'UserPoolClient.ClientId' --output text)
fi

seed_cognito_user() {
  local username="$1"
  local password="$2"
  local email="$3"
  local tenant_id="$4"
  if ! aws cognito-idp admin-get-user --user-pool-id "${POOL_ID}" --username "${username}" >/dev/null 2>&1; then
    aws cognito-idp admin-create-user --user-pool-id "${POOL_ID}" \
      --username "${username}" \
      --user-attributes "Name=email,Value=${email}" "Name=email_verified,Value=true" "Name=custom:tenant_id,Value=${tenant_id}" \
      --message-action SUPPRESS >/dev/null
  fi
  aws cognito-idp admin-set-user-password --user-pool-id "${POOL_ID}" \
    --username "${username}" --password "${password}" --permanent >/dev/null
}

# Seed demo users matching Flyway V10 Indian school seed UUIDs (all 8 roles)
seed_cognito_user "superadmin@vidyasetu.in"     "Password123!" "superadmin@vidyasetu.in"     "00000000-0000-0000-0000-000000000000"
seed_cognito_user "admin@nalanda.edu.in"        "Password123!" "admin@nalanda.edu.in"        "11111111-1111-1111-1111-111111111111"
seed_cognito_user "principal@nalanda.edu.in"    "Password123!" "principal@nalanda.edu.in"    "11111111-1111-1111-1111-111111111111"
seed_cognito_user "teacher@nalanda.edu.in"      "Password123!" "teacher@nalanda.edu.in"      "11111111-1111-1111-1111-111111111111"
seed_cognito_user "sneha.nair@nalanda.edu.in"   "Password123!" "sneha.nair@nalanda.edu.in"   "11111111-1111-1111-1111-111111111111"
seed_cognito_user "accountant@nalanda.edu.in"   "Password123!" "accountant@nalanda.edu.in"   "11111111-1111-1111-1111-111111111111"
seed_cognito_user "parent@nalanda.edu.in"       "Password123!" "parent@nalanda.edu.in"       "11111111-1111-1111-1111-111111111111"
seed_cognito_user "student@nalanda.edu.in"      "Password123!" "student@nalanda.edu.in"      "11111111-1111-1111-1111-111111111111"
seed_cognito_user "librarian@nalanda.edu.in"    "Password123!" "librarian@nalanda.edu.in"    "11111111-1111-1111-1111-111111111111"
seed_cognito_user "principal@takshashila.edu.in" "Password123!" "principal@takshashila.edu.in" "22222222-2222-2222-2222-222222222222"

ENV_FILE="$(dirname "$0")/../.env"
cat > "${ENV_FILE}" <<EOF
COGNITO_USER_POOL_ID=${POOL_ID}
COGNITO_CLIENT_ID=${CLIENT_ID}
AWS_ENDPOINT_URL=${AWS_ENDPOINT_URL}
EOF

echo "==> Floci bootstrap complete!"
echo "    COGNITO_USER_POOL_ID=${POOL_ID}"
echo "    COGNITO_CLIENT_ID=${CLIENT_ID}"
echo "    NOTIF_QUEUE_URL=${NOTIF_QUEUE_URL}"
echo "    REPORT_QUEUE_URL=${REPORT_QUEUE_URL}"
echo "    TOPIC_ARN=${TOPIC_ARN}"
