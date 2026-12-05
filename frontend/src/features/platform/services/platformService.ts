import { httpRequest } from '../../../services/api';
import type { TenantSummary } from '../../auth/types';
import type { CampusDto, PlatformConfigDto, UserSummaryDto } from '../types';

export const platformService = {
  listAllTenants: () => httpRequest<TenantSummary[]>('/api/v1/platform/tenants'),
  createTenant: (slug: string, name: string, timezone = 'Asia/Kolkata', currency = 'INR') =>
    httpRequest<TenantSummary>('/api/v1/platform/tenants', {
      method: 'POST',
      body: JSON.stringify({ slug, name, timezone, currency }),
    }),
  updateSubscription: (tenantId: string, subscriptionPlan: string, subscriptionStatus: string, maxStudents: number) =>
    httpRequest<TenantSummary>(`/api/v1/platform/tenants/${tenantId}/subscription`, {
      method: 'PUT',
      body: JSON.stringify({ subscriptionPlan, subscriptionStatus, maxStudents }),
    }),
  provisionSchoolAdmin: (tenantId: string, email: string, fullName: string, password: string) =>
    httpRequest<{ userId: string; email: string; role: string }>(`/api/v1/platform/tenants/${tenantId}/school-admins`, {
      method: 'POST',
      body: JSON.stringify({ email, fullName, password }),
    }),
  listPlatformConfig: () => httpRequest<PlatformConfigDto[]>('/api/v1/platform/config'),
  updatePlatformConfig: (key: string, value: string) =>
    httpRequest<PlatformConfigDto>(`/api/v1/platform/config/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    }),
  updateSchoolSettings: (name: string, timezone: string, currency: string) =>
    httpRequest<TenantSummary>('/api/v1/platform/settings', {
      method: 'PUT',
      body: JSON.stringify({ name, timezone, currency }),
    }),
  listCampuses: () => httpRequest<CampusDto[]>('/api/v1/platform/campuses'),
  listUsers: () => httpRequest<UserSummaryDto[]>('/api/v1/users'),
  createUser: (payload: {
    email: string;
    fullName: string;
    phone?: string;
    roleCode: string;
    campusId: string;
    temporaryPassword: string;
  }) =>
    httpRequest<UserSummaryDto>('/api/v1/users', { method: 'POST', body: JSON.stringify(payload) }),
};
