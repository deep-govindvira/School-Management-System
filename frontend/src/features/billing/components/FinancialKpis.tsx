import { formatCurrencyMinor } from '../../../utils/formatDate';
import type { FinancialReportDto } from '../types';

export function FinancialKpis({ report }: { report: FinancialReportDto }) {
  return (
    <div className="kpi-grid">
      <div className="kpi-card"><div className="kpi-label">Total Invoiced</div><div className="kpi-value">{formatCurrencyMinor(report.totalInvoicedMinor)}</div></div>
      <div className="kpi-card"><div className="kpi-label">Fee Collected</div><div className="kpi-value">{formatCurrencyMinor(report.totalCollectedMinor)}</div></div>
      <div className="kpi-card"><div className="kpi-label">Pending Receivables</div><div className="kpi-value">{formatCurrencyMinor(report.totalPendingMinor)}</div></div>
      <div className="kpi-card"><div className="kpi-label">Total Expenses</div><div className="kpi-value">{formatCurrencyMinor(report.totalExpensesMinor)}</div></div>
      <div className="kpi-card"><div className="kpi-label">Net Cash Flow</div><div className="kpi-value">{formatCurrencyMinor(report.netCashFlowMinor)}</div></div>
    </div>
  );
}
