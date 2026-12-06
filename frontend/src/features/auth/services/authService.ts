import { httpRequest } from '../../../services/api';
import type { LoginResponse, MeResponse, TenantSummary } from '../types';

export const authService = {
  listPublicTenants: () => httpRequest<TenantSummary[]>('/api/v1/tenants/public', {}, null),

  login: (tenantSlug: string, email: string, password: string) =>
    httpRequest<LoginResponse>(
      '/api/v1/auth/login',
      { method: 'POST', body: JSON.stringify({ tenantSlug, email, password }) },
      null
    ),

  me: () => httpRequest<MeResponse>('/api/v1/me'),

  updateOwnProfile: (fullName: string, phone: string) =>
    httpRequest<MeResponse>('/api/v1/me', {
      method: 'PUT',
      body: JSON.stringify({ fullName, phone: phone.trim() || null }),
    }),

  changeOwnPassword: (currentPassword: string, newPassword: string) =>
    httpRequest<void>('/api/v1/me/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
