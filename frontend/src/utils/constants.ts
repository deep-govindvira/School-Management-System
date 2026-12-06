export const SESSION_STORAGE_KEY = 'sms_auth_session';

export const ROLE_ICONS: Record<string, string> = {
  SUPER_ADMIN: 'bi-shield-lock-fill',
  SCHOOL_ADMIN: 'bi-person-gear',
  PRINCIPAL: 'bi-award-fill',
  TEACHER: 'bi-easel-fill',
  ACCOUNTANT: 'bi-calculator-fill',
  LIBRARIAN: 'bi-book-fill',
  STUDENT: 'bi-mortarboard-fill',
  PARENT: 'bi-people-fill',
};

export const SCHOOL_ROLE_OPTIONS = [
  { code: 'PRINCIPAL', name: 'Principal' },
  { code: 'TEACHER', name: 'Teacher' },
  { code: 'ACCOUNTANT', name: 'Accountant' },
  { code: 'LIBRARIAN', name: 'Librarian' },
  { code: 'PARENT', name: 'Parent' },
  { code: 'STUDENT', name: 'Student' },
  { code: 'SCHOOL_ADMIN', name: 'School Admin' },
] as const;

export const DEMO_USERS = [
  { label: 'Super Admin', slug: 'platform', email: 'superadmin@vidyasetu.in', icon: 'bi-shield-lock' },
  { label: 'School Admin (Nalanda)', slug: 'nalanda', email: 'admin@nalanda.edu.in', icon: 'bi-person-gear' },
  { label: 'Principal', slug: 'nalanda', email: 'principal@nalanda.edu.in', icon: 'bi-award' },
  { label: 'Teacher', slug: 'nalanda', email: 'teacher@nalanda.edu.in', icon: 'bi-easel' },
  { label: 'Accountant', slug: 'nalanda', email: 'accountant@nalanda.edu.in', icon: 'bi-calculator' },
  { label: 'Librarian', slug: 'nalanda', email: 'librarian@nalanda.edu.in', icon: 'bi-book' },
  { label: 'Student', slug: 'nalanda', email: 'student@nalanda.edu.in', icon: 'bi-mortarboard' },
  { label: 'Parent', slug: 'nalanda', email: 'parent@nalanda.edu.in', icon: 'bi-people' },
  { label: 'School Admin (Takshashila)', slug: 'takshashila', email: 'admin@takshashila.edu.in', icon: 'bi-person-gear' },
  { label: 'Principal (Takshashila)', slug: 'takshashila', email: 'principal@takshashila.edu.in', icon: 'bi-award' },
] as const;

export const TENANT_OPTIONS = [
  { slug: 'nalanda', name: 'Nalanda Vidya Mandir, Bengaluru' },
  { slug: 'takshashila', name: 'Takshashila Public School, Pune' },
  { slug: 'platform', name: 'VidyaSetu Platform' },
] as const;
