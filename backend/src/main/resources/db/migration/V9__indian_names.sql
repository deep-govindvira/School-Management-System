-- Update seeded demo tenants, campuses, users, guardians, students, and library books to Indian names
-- Keeps UUIDs, slugs, admission numbers, and Cognito emails intact for seamless authentication compatibility.

UPDATE tenants
SET name = 'Nalanda Vidya Mandir',
    updated_at = NOW()
WHERE id = '11111111-1111-1111-1111-111111111111';

UPDATE tenants
SET name = 'Takshashila Public School',
    updated_at = NOW()
WHERE id = '22222222-2222-2222-2222-222222222222';

-- Platform Control Plane
SELECT set_config('app.current_tenant_id', '00000000-0000-0000-0000-000000000000', true);

UPDATE users
SET full_name = 'Rajesh Kulkarni',
    updated_at = NOW()
WHERE id = '00000000-0004-0001-0001-000000000001';

-- Tenant 1: Nalanda Vidya Mandir (slug: greenwood)
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

UPDATE campuses
SET name = 'Nalanda Main Campus',
    address = '42 MG Road, Bengaluru, Karnataka',
    updated_at = NOW()
WHERE id = '11111111-0001-0001-0001-000000000001';

UPDATE users SET full_name = 'Dr. Meera Deshmukh', updated_at = NOW() WHERE id = '11111111-0004-0001-0001-000000000001';
UPDATE users SET full_name = 'Rohan Sharma', updated_at = NOW()       WHERE id = '11111111-0004-0001-0001-000000000002';
UPDATE users SET full_name = 'Priya Nair', updated_at = NOW()         WHERE id = '11111111-0004-0001-0001-000000000003';
UPDATE users SET full_name = 'Anjali Verma', updated_at = NOW()       WHERE id = '11111111-0004-0001-0001-000000000004';
UPDATE users SET full_name = 'Kavita Iyer', updated_at = NOW()        WHERE id = '11111111-0004-0001-0001-000000000005';
UPDATE users SET full_name = 'Aarav Verma', updated_at = NOW()        WHERE id = '11111111-0004-0001-0001-000000000006';
UPDATE users SET full_name = 'Sunita Menon', updated_at = NOW()       WHERE id = '11111111-0004-0001-0001-000000000007';

UPDATE guardians
SET full_name = 'Anjali Verma'
WHERE id = '11111111-0012-0001-0001-000000000001';

UPDATE students
SET first_name = 'Aarav',
    last_name = 'Verma',
    updated_at = NOW()
WHERE id = '11111111-0013-0001-0001-000000000001';

UPDATE students
SET first_name = 'Ananya',
    last_name = 'Patel',
    updated_at = NOW()
WHERE id = '11111111-0013-0001-0001-000000000002';

UPDATE library_books
SET title = 'Concepts of Physics',
    author = 'H. C. Verma'
WHERE id = '11111111-0018-0001-0001-000000000001';

UPDATE library_books
SET title = 'Data Structures & Algorithms Made Easy',
    author = 'Narasimha Karumanchi'
WHERE id = '11111111-0018-0001-0001-000000000002';

UPDATE library_books
SET title = 'Wings of Fire',
    author = 'Dr. A. P. J. Abdul Kalam'
WHERE id = '11111111-0018-0001-0001-000000000003';

-- Tenant 2: Takshashila Public School (slug: riverside)
SELECT set_config('app.current_tenant_id', '22222222-2222-2222-2222-222222222222', true);

UPDATE campuses
SET name = 'Takshashila West Campus',
    address = '18 FC Road, Pune, Maharashtra',
    updated_at = NOW()
WHERE id = '22222222-0001-0001-0001-000000000001';

UPDATE users
SET full_name = 'Dr. Vikramaditya Rao',
    updated_at = NOW()
WHERE id = '22222222-0004-0001-0001-000000000001';

UPDATE students
SET first_name = 'Vivaan',
    last_name = 'Joshi',
    updated_at = NOW()
WHERE id = '22222222-0013-0001-0001-000000000001';
