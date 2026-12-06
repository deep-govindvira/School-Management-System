-- Seed additional demo students, enrollments, and attendance records across classes

-- 1. Nalanda Vidya Mandir, Bengaluru
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('11111111-0004-0001-0001-000000000101', '11111111-1111-1111-1111-111111111111', 'ananya.iyer@nalanda.edu.in',  'ananya.iyer@nalanda.edu.in',  'Ananya Iyer',  '+91-98450-21001'),
('11111111-0004-0001-0001-000000000102', '11111111-1111-1111-1111-111111111111', 'dev.kulkarni@nalanda.edu.in', 'dev.kulkarni@nalanda.edu.in', 'Dev Kulkarni', '+91-98450-21002'),
('11111111-0004-0001-0001-000000000103', '11111111-1111-1111-1111-111111111111', 'isha.nair@nalanda.edu.in',    'isha.nair@nalanda.edu.in',    'Isha Nair',    '+91-98450-21003'),
('11111111-0004-0001-0001-000000000104', '11111111-1111-1111-1111-111111111111', 'kabir.joshi@nalanda.edu.in',  'kabir.joshi@nalanda.edu.in',  'Kabir Joshi',  '+91-98450-21004'),
('11111111-0004-0001-0001-000000000105', '11111111-1111-1111-1111-111111111111', 'diya.patel@nalanda.edu.in',   'diya.patel@nalanda.edu.in',   'Diya Patel',   '+91-98450-21005'),
('11111111-0004-0001-0001-000000000106', '11111111-1111-1111-1111-111111111111', 'rohit.menon@nalanda.edu.in',  'rohit.menon@nalanda.edu.in',  'Rohit Menon',  '+91-98450-21006'),
('11111111-0004-0001-0001-000000000107', '11111111-1111-1111-1111-111111111111', 'sana.khan@nalanda.edu.in',    'sana.khan@nalanda.edu.in',    'Sana Khan',    '+91-98450-21007')
ON CONFLICT DO NOTHING;

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('11111111-0005-0001-0001-000000000101', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000101', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000102', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000102', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000103', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000103', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000104', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000104', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000105', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000105', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000106', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000106', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000107', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000107', '11111111-0003-0001-0001-000000000006')
ON CONFLICT DO NOTHING;

-- Enroll Class IX - A (9A-01 .. 9A-04) and Class X - A (10A-02 .. 10A-04)
INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000101', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '9A-01'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'ananya.iyer@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000102', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '9A-02'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'dev.kulkarni@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000103', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '9A-03'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'isha.nair@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000104', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '9A-04'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'kabir.joshi@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000105', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '10A-02'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND stu.email = 'diya.patel@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000106', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '10A-03'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND stu.email = 'rohit.menon@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '11111111-0080-0001-0001-000000000107', '11111111-1111-1111-1111-111111111111', sc.id, stu.id, NULL, '10A-04'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND stu.email = 'sana.khan@nalanda.edu.in'
ON CONFLICT DO NOTHING;

-- Seed sample attendance records for today and yesterday across Class IX - A and Class X - A
INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000101', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'PRESENT', 'On time', tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '9A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000102', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'PRESENT', NULL, tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '9A-02' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000103', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'LATE', 'Bus arrived 10 mins late', tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '9A-03' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000104', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'ABSENT', 'Parent informed leave', tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '9A-04' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000105', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'PRESENT', NULL, tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '10A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000106', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'PRESENT', NULL, tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '10A-02' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000107', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'PRESENT', NULL, tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '10A-03' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT '11111111-0082-0001-0001-000000000108', '11111111-1111-1111-1111-111111111111', en.class_id, en.id, CURRENT_DATE, 'EXCUSED', 'Inter-school Olympiad', tch.id
FROM student_enrollments en, users tch WHERE en.roll_number = '10A-04' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

-- 2. Takshashila Public School, Pune
SELECT set_config('app.current_tenant_id', '22222222-2222-2222-2222-222222222222', true);

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('22222222-0004-0001-0001-000000000101', '22222222-2222-2222-2222-222222222222', 'aditya.rao@takshashila.edu.in',     'aditya.rao@takshashila.edu.in',     'Aditya Rao',     '+91-98220-44001'),
('22222222-0004-0001-0001-000000000102', '22222222-2222-2222-2222-222222222222', 'meera.kulkarni@takshashila.edu.in', 'meera.kulkarni@takshashila.edu.in', 'Meera Kulkarni', '+91-98220-44002')
ON CONFLICT DO NOTHING;

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('22222222-0005-0001-0001-000000000101', '22222222-2222-2222-2222-222222222222', '22222222-0004-0001-0001-000000000101', '22222222-0003-0001-0001-000000000006'),
('22222222-0005-0001-0001-000000000102', '22222222-2222-2222-2222-222222222222', '22222222-0004-0001-0001-000000000102', '22222222-0003-0001-0001-000000000006')
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '22222222-0080-0001-0001-000000000101', '22222222-2222-2222-2222-222222222222', sc.id, stu.id, NULL, '9A-01'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'aditya.rao@takshashila.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT '22222222-0080-0001-0001-000000000102', '22222222-2222-2222-2222-222222222222', sc.id, stu.id, NULL, '9A-02'
FROM school_classes sc, users stu WHERE sc.grade_name = 'Class IX' AND sc.section_name = 'A' AND stu.email = 'meera.kulkarni@takshashila.edu.in'
ON CONFLICT DO NOTHING;
