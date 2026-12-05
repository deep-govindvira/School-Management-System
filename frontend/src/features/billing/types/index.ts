export interface FeeStructureDto {
  id: string;
  academicYearId: string;
  gradeLevelId: string;
  gradeName: string;
  name: string;
  amountMinor: number;
  currency: string;
  frequency: string;
}

export interface InvoiceDto {
  id: string;
  invoiceNo: string;
  enrollmentId: string;
  studentName: string;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  currency: string;
  dueDate: string;
  status: string;
}

export interface LedgerEntryDto {
  id: string;
  invoiceNo: string;
  entryType: string;
  amountMinor: number;
  reference: string | null;
  postedAt: string;
}

export interface ExpenseDto {
  id: string;
  category: string;
  description: string;
  amountMinor: number;
  currency: string;
  expenseDate: string;
  recordedByName: string;
}

export interface FinancialReportDto {
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  totalPendingMinor: number;
  totalExpensesMinor: number;
  netCashFlowMinor: number;
}
