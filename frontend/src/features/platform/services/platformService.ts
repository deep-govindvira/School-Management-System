import { httpRequest } from '../../../services/api';
import type {
  AddSchoolAdminPayload,
  RegisterSchoolPayload,
  SchoolAdminSummary,
  SchoolSummary,
} from '../types';

export const platformService = {
  listSchools: () => httpRequest<SchoolSummary[]>('/api/v1/platform/schools'),

  registerSchool: (payload: RegisterSchoolPayload) =>
    httpRequest<SchoolSummary>('/api/v1/platform/schools', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  renameSchool: (tenantId: string, name: string) =>
    httpRequest<SchoolSummary>(`/api/v1/platform/schools/${tenantId}`, {
      method: 'PUT',
      body: JSON.stringify({ name }),
    }),

  deleteSchool: (tenantId: string) =>
    httpRequest<void>(`/api/v1/platform/schools/${tenantId}`, {
      method: 'DELETE',
    }),

  updateSchoolStatus: (tenantId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    httpRequest<SchoolSummary>(`/api/v1/platform/schools/${tenantId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  addSchoolAdmin: (tenantId: string, payload: AddSchoolAdminPayload) =>
    httpRequest<SchoolAdminSummary>(`/api/v1/platform/schools/${tenantId}/admins`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeSchoolAdmin: (tenantId: string, userId: string) =>
    httpRequest<void>(`/api/v1/platform/schools/${tenantId}/admins/${userId}`, {
      method: 'DELETE',
    }),

  updateSchoolAdminStatus: (tenantId: string, userId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    httpRequest<SchoolAdminSummary>(`/api/v1/platform/schools/${tenantId}/admins/${userId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  resetSchoolAdminPassword: (tenantId: string, userId: string, password: string) =>
    httpRequest<void>(`/api/v1/platform/schools/${tenantId}/admins/${userId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password }),
    }),
};
