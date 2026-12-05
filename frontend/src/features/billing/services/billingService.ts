import { httpRequest } from '../../../services/api';
import type { ExpenseDto, FeeStructureDto, FinancialReportDto, InvoiceDto, LedgerEntryDto } from '../types';

export const billingService = {
  listFeeStructures: () => httpRequest<FeeStructureDto[]>('/api/v1/billing/fee-structures'),
  listInvoices: () => httpRequest<InvoiceDto[]>('/api/v1/billing/invoices'),
  batchGenerateInvoices: (feeStructureId: string, termId: string, dueDate: string) =>
    httpRequest<{ generatedCount: number }>('/api/v1/billing/invoices/batch-generate', {
      method: 'POST',
      body: JSON.stringify({ feeStructureId, termId, dueDate }),
    }),
  checkoutPayment: (invoiceId: string, amountMinor: number) =>
    httpRequest<{ paymentId: string; status: string; gatewayTxId: string }>('/api/v1/billing/payments/checkout', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ invoiceId, amountMinor }),
    }),
  listLedger: () => httpRequest<LedgerEntryDto[]>('/api/v1/billing/ledger'),
  listExpenses: () => httpRequest<ExpenseDto[]>('/api/v1/billing/expenses'),
  createExpense: (category: string, description: string, amountMinor: number, currency: string, expenseDate: string) =>
    httpRequest<ExpenseDto>('/api/v1/billing/expenses', {
      method: 'POST',
      body: JSON.stringify({ category, description, amountMinor, currency, expenseDate }),
    }),
  getFinancialReport: () => httpRequest<FinancialReportDto>('/api/v1/billing/financial-report'),
};
