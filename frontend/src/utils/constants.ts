export const SESSION_STORAGE_KEY = 'sms_auth_session';

export const DEMO_USERS = [
  { label: 'Super Admin', slug: 'platform', email: 'superadmin@educloud.local' },
  { label: 'School Admin', slug: 'greenwood', email: 'admin@greenwood.edu' },
  { label: 'Principal', slug: 'greenwood', email: 'principal@greenwood.edu' },
  { label: 'Teacher', slug: 'greenwood', email: 'teacher@greenwood.edu' },
  { label: 'Accountant', slug: 'greenwood', email: 'accountant@greenwood.edu' },
  { label: 'Parent', slug: 'greenwood', email: 'parent@greenwood.edu' },
  { label: 'Student', slug: 'greenwood', email: 'student@greenwood.edu' },
  { label: 'Librarian', slug: 'greenwood', email: 'librarian@greenwood.edu' },
  { label: 'Takshashila Principal', slug: 'riverside', email: 'principal@riverside.edu' },
] as const;

export const TENANT_OPTIONS = [
  { slug: 'greenwood', label: 'greenwood — Nalanda Vidya Mandir' },
  { slug: 'riverside', label: 'riverside — Takshashila Public School' },
  { slug: 'platform', label: 'platform — EduCloud Platform Control Plane' },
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
