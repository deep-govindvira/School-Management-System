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

# Seed demo users matching V1 schema (all 8 roles)
seed_cognito_user "superadmin@vidyasetu.in"     "Password123!" "superadmin@vidyasetu.in"     "00000000-0000-0000-0000-000000000000"
seed_cognito_user "admin@nalanda.edu.in"        "Password123!" "admin@nalanda.edu.in"        "11111111-1111-1111-1111-111111111111"
seed_cognito_user "principal@nalanda.edu.in"    "Password123!" "principal@nalanda.edu.in"    "11111111-1111-1111-1111-111111111111"
seed_cognito_user "teacher@nalanda.edu.in"      "Password123!" "teacher@nalanda.edu.in"      "11111111-1111-1111-1111-111111111111"
seed_cognito_user "accountant@nalanda.edu.in"   "Password123!" "accountant@nalanda.edu.in"   "11111111-1111-1111-1111-111111111111"
seed_cognito_user "parent@nalanda.edu.in"       "Password123!" "parent@nalanda.edu.in"       "11111111-1111-1111-1111-111111111111"
seed_cognito_user "student@nalanda.edu.in"      "Password123!" "student@nalanda.edu.in"      "11111111-1111-1111-1111-111111111111"
seed_cognito_user "librarian@nalanda.edu.in"    "Password123!" "librarian@nalanda.edu.in"    "11111111-1111-1111-1111-111111111111"
seed_cognito_user "admin@takshashila.edu.in"    "Password123!" "admin@takshashila.edu.in"    "22222222-2222-2222-2222-222222222222"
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
