export const SESSION_STORAGE_KEY = 'sms_auth_session';

export const DEMO_USERS = [
  { label: 'Super Admin', slug: 'platform', email: 'superadmin@vidyasetu.in' },
  { label: 'School Admin', slug: 'nalanda', email: 'admin@nalanda.edu.in' },
  { label: 'Principal', slug: 'nalanda', email: 'principal@nalanda.edu.in' },
  { label: 'Teacher', slug: 'nalanda', email: 'teacher@nalanda.edu.in' },
  { label: 'Accountant', slug: 'nalanda', email: 'accountant@nalanda.edu.in' },
  { label: 'Parent', slug: 'nalanda', email: 'parent@nalanda.edu.in' },
  { label: 'Student', slug: 'nalanda', email: 'student@nalanda.edu.in' },
  { label: 'Librarian', slug: 'nalanda', email: 'librarian@nalanda.edu.in' },
  { label: 'Takshashila Principal', slug: 'takshashila', email: 'principal@takshashila.edu.in' },
] as const;

export const TENANT_OPTIONS = [
  { slug: 'nalanda', label: 'nalanda — Nalanda Vidya Mandir, Bengaluru' },
  { slug: 'takshashila', label: 'takshashila — Takshashila Public School, Pune' },
  { slug: 'platform', label: 'platform — VidyaSetu EduCloud India' },
] as const;

export const SCHOOL_ROLES = [
  'SCHOOL_ADMIN',
  'PRINCIPAL',
  'TEACHER',
  'ACCOUNTANT',
  'LIBRARIAN',
  'PARENT',
  'STUDENT',
] as const;

export const EXPENSE_CATEGORIES = ['UTILITIES', 'LAB_SUPPLIES', 'MAINTENANCE', 'PAYROLL'] as const;

export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
