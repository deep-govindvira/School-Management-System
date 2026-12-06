import { httpRequest } from '../../../services/api';
import type { CreateSchoolUserPayload, SchoolUserSummary } from '../types';

export const schoolUsersService = {
  listUsers: () => httpRequest<SchoolUserSummary[]>('/api/v1/school/users'),

  createUser: (payload: CreateSchoolUserPayload) =>
    httpRequest<SchoolUserSummary>('/api/v1/school/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUserStatus: (userId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    httpRequest<SchoolUserSummary>(`/api/v1/school/users/${userId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  removeUser: (userId: string) =>
    httpRequest<void>(`/api/v1/school/users/${userId}`, {
      method: 'DELETE',
    }),
};
