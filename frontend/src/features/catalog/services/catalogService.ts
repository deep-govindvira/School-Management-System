import { httpRequest } from '../../../services/api';
import type {
  CatalogOverview,
  CreateFeeTemplatePayload,
  CreateSubjectPayload,
  FeeTemplateSummary,
  SubjectSummary,
} from '../types';

export const catalogService = {
  getOverview: () => httpRequest<CatalogOverview>('/api/v1/school/catalog'),

  createSubject: (payload: CreateSubjectPayload) =>
    httpRequest<SubjectSummary>('/api/v1/school/catalog/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSubject: (id: string) =>
    httpRequest<void>(`/api/v1/school/catalog/subjects/${id}`, {
      method: 'DELETE',
    }),

  createFeeTemplate: (payload: CreateFeeTemplatePayload) =>
    httpRequest<FeeTemplateSummary>('/api/v1/school/catalog/fee-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteFeeTemplate: (id: string) =>
    httpRequest<void>(`/api/v1/school/catalog/fee-templates/${id}`, {
      method: 'DELETE',
    }),
};
