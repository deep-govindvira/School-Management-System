import { httpRequest } from '../../../services/api';
import type { CreateSchoolUserPayload, SchoolUserSummary, UpdateSchoolUserPayload } from '../types';

export const schoolUsersService = {
  listUsers: () => httpRequest<SchoolUserSummary[]>('/api/v1/school/users'),

  createUser: (payload: CreateSchoolUserPayload) =>
    httpRequest<SchoolUserSummary>('/api/v1/school/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (userId: string, payload: UpdateSchoolUserPayload) =>
    httpRequest<SchoolUserSummary>(`/api/v1/school/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  resetUserPassword: (userId: string, password: string) =>
    httpRequest<void>(`/api/v1/school/users/${userId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password }),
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
