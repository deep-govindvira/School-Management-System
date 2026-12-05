export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  currency: string;
  status: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
  maxStudents: number;
}

export interface LoginResponse {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tenant: TenantSummary;
}

export interface DashboardStats {
  activeStudents: number;
  sections: number;
  pendingFeesMinor: number;
  todayAttendanceSessions: number;
}

export interface MeResponse {
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  tenant: TenantSummary;
  enabledFeatures: string[];
  assignedSectionIds: string[];
  linkedStudentIds: string[];
  stats: DashboardStats;
}
