import { httpRequest } from '../../../services/api';
import type { BulkClassFeePayload, CreateFeeBillPayload, FeeBillSummary, FeeLedgerOverview } from '../types';

export const feesService = {
  list: () => httpRequest<FeeLedgerOverview>('/api/v1/school/fees'),

  createBill: (payload: CreateFeeBillPayload) =>
    httpRequest<FeeBillSummary>('/api/v1/school/fees', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  issueToClass: (payload: BulkClassFeePayload) =>
    httpRequest<{ issuedCount: number }>('/api/v1/school/fees/bulk-class', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  payBill: (billId: string, paymentRef?: string) =>
    httpRequest<FeeBillSummary>(`/api/v1/school/fees/${billId}/pay`, {
      method: 'PUT',
      body: JSON.stringify({ paymentRef: paymentRef?.trim() || null }),
    }),

  deleteBill: (billId: string) =>
    httpRequest<void>(`/api/v1/school/fees/${billId}`, {
      method: 'DELETE',
    }),
};
