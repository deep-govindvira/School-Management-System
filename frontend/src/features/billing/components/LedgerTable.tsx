import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { formatCurrencyMinor, formatDateTime } from '../../../utils/formatDate';
import type { LedgerEntryDto } from '../types';

export function LedgerTable({ ledger }: { ledger: LedgerEntryDto[] }) {
  return (
    <Card title="Payment & Transaction History">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Invoice #</th>
              <th>Entry Type</th>
              <th>Amount</th>
              <th>Reference</th>
              <th>Posted At</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map((le) => (
              <tr key={le.id}>
                <td>{le.invoiceNo}</td>
                <td><Badge>{le.entryType}</Badge></td>
                <td>{formatCurrencyMinor(le.amountMinor)}</td>
                <td>{le.reference ?? '—'}</td>
                <td>{formatDateTime(le.postedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
