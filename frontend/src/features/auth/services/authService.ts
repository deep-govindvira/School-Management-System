import { httpRequest } from '../../../services/api';
import type { LoginResponse, MeResponse } from '../types';

export const authService = {
  login: (tenantSlug: string, email: string, password: string) =>
    httpRequest<LoginResponse>(
      '/api/v1/auth/login',
      { method: 'POST', body: JSON.stringify({ tenantSlug, email, password }) },
      null
    ),

  me: () => httpRequest<MeResponse>('/api/v1/me'),
};
