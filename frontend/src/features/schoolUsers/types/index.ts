export interface SchoolUserSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: string;
  roles: string[];
}

export interface CreateSchoolUserPayload {
  fullName: string;
  email: string;
  phone?: string;
  roleCode: string;
  password: string;
}
