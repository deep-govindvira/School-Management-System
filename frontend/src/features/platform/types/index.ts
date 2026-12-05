export interface SchoolAdminSummary {
  userId: string;
  email: string;
  fullName: string;
  status: string;
}

export interface SchoolSummary {
  id: string;
  slug: string;
  name: string;
  status: string;
  schoolAdmins: SchoolAdminSummary[];
}

export interface RegisterSchoolPayload {
  slug: string;
  name: string;
  adminEmail: string;
  adminFullName: string;
  adminPassword: string;
}

export interface AddSchoolAdminPayload {
  email: string;
  fullName: string;
  password: string;
}
