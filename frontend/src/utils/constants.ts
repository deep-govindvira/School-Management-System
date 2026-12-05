export const SESSION_STORAGE_KEY = 'sms_auth_session';

export const DEMO_USERS = [
  { label: 'Super Admin', slug: 'platform', email: 'superadmin@vidyasetu.in' },
  { label: 'School Admin (Nalanda)', slug: 'nalanda', email: 'admin@nalanda.edu.in' },
  { label: 'Principal', slug: 'nalanda', email: 'principal@nalanda.edu.in' },
  { label: 'Teacher', slug: 'nalanda', email: 'teacher@nalanda.edu.in' },
  { label: 'Accountant', slug: 'nalanda', email: 'accountant@nalanda.edu.in' },
  { label: 'Librarian', slug: 'nalanda', email: 'librarian@nalanda.edu.in' },
  { label: 'Student', slug: 'nalanda', email: 'student@nalanda.edu.in' },
  { label: 'Parent', slug: 'nalanda', email: 'parent@nalanda.edu.in' },
  { label: 'School Admin (Takshashila)', slug: 'takshashila', email: 'admin@takshashila.edu.in' },
  { label: 'Principal (Takshashila)', slug: 'takshashila', email: 'principal@takshashila.edu.in' },
] as const;

export const TENANT_OPTIONS = [
  { slug: 'nalanda', name: 'Nalanda Vidya Mandir, Bengaluru' },
  { slug: 'takshashila', name: 'Takshashila Public School, Pune' },
  { slug: 'platform', name: 'VidyaSetu Platform' },
] as const;
