-- Rename BURSAR role and seeded demo user to ACCOUNTANT for Greenwood tenant
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

UPDATE roles
SET code = 'ACCOUNTANT',
    name = 'Accountant'
WHERE code = 'BURSAR';

UPDATE users
SET email = 'accountant@greenwood.edu',
    cognito_sub = CASE WHEN cognito_sub = 'bursar@greenwood.edu' THEN 'accountant@greenwood.edu' ELSE cognito_sub END
WHERE email = 'bursar@greenwood.edu';
