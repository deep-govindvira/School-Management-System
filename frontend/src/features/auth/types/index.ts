export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  status: string;
}

export interface RoleSummary {
  code: string;
  name: string;
  scope: string;
}

export interface LoginResponse {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tenant: TenantSummary;
}

export interface MeResponse {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: string[];
  tenant: TenantSummary;
  systemRoles: RoleSummary[];
}
