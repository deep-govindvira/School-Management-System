import { formatCurrencyMinor } from '../../../utils/formatDate';
import type { FinancialReportDto } from '../types';

export function FinancialKpis({ report }: { report: FinancialReportDto }) {
  return (
    <div className="kpi-grid">
      <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Total Invoiced</div><div className="fs-4 fw-bold">{formatCurrencyMinor(report.totalInvoicedMinor)}</div></div></div>
      <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Fee Collected</div><div className="fs-4 fw-bold">{formatCurrencyMinor(report.totalCollectedMinor)}</div></div></div>
      <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Pending Receivables</div><div className="fs-4 fw-bold">{formatCurrencyMinor(report.totalPendingMinor)}</div></div></div>
      <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Total Expenses</div><div className="fs-4 fw-bold">{formatCurrencyMinor(report.totalExpensesMinor)}</div></div></div>
      <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Net Cash Flow</div><div className="fs-4 fw-bold">{formatCurrencyMinor(report.netCashFlowMinor)}</div></div></div>
    </div>
  );
}
