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

  changeOwnPassword: (currentPassword: string, newPassword: string) =>
    httpRequest<void>('/api/v1/me/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
