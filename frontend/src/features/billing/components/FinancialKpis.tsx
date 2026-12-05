import { formatCurrencyMinor } from '../../../utils/formatDate';
import type { FinancialReportDto } from '../types';

export function FinancialKpis({ report }: { report: FinancialReportDto }) {
  const items = [
    { label: 'Total Invoiced', value: formatCurrencyMinor(report.totalInvoicedMinor), icon: 'bi-receipt' },
    { label: 'Fee Collected', value: formatCurrencyMinor(report.totalCollectedMinor), icon: 'bi-cash-coin' },
    { label: 'Pending Receivables', value: formatCurrencyMinor(report.totalPendingMinor), icon: 'bi-hourglass-split' },
    { label: 'Total Expenses', value: formatCurrencyMinor(report.totalExpensesMinor), icon: 'bi-bag-dash' },
    { label: 'Net Cash Flow', value: formatCurrencyMinor(report.netCashFlowMinor), icon: 'bi-graph-up-arrow' },
  ];

  return (
    <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-5 g-3 mb-4">
      {items.map((item) => (
        <div key={item.label} className="col">
          <div className="card shadow-sm h-100">
            <div className="card-body d-flex align-items-center justify-content-between gap-2">
              <div>
                <div className="text-body-secondary small mb-1">{item.label}</div>
                <div className="fs-4 fw-bold">{item.value}</div>
              </div>
              <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-2 rounded-3 fs-5">
                <i className={`bi ${item.icon}`} />
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
