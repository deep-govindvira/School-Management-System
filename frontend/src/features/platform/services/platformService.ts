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

  addSchoolAdmin: (tenantId: string, payload: AddSchoolAdminPayload) =>
    httpRequest<SchoolAdminSummary>(`/api/v1/platform/schools/${tenantId}/admins`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeSchoolAdmin: (tenantId: string, userId: string) =>
    httpRequest<void>(`/api/v1/platform/schools/${tenantId}/admins/${userId}`, {
      method: 'DELETE',
    }),
};
