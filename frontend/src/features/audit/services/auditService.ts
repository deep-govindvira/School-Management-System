import { httpRequest } from '../../../services/api';
import type { AuditLogEntry } from '../types';

export const auditService = {
  listRecent: (limit = 100) => httpRequest<AuditLogEntry[]>(`/api/v1/audit-logs?limit=${limit}`),
};
