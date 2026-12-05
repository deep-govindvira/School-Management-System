import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import type { InvoiceDto } from '../types';

interface InvoicesTableProps {
  invoices: InvoiceDto[];
  onPayInvoice: (invoice: InvoiceDto) => Promise<void>;
}

export function InvoicesTable({ invoices, onPayInvoice }: InvoicesTableProps) {
  return (
    <Card title="Invoices">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Invoice #</th>
              <th>Student</th>
              <th>Total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Due Date</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.invoiceNo}</td>
                <td><strong>{inv.studentName}</strong></td>
                <td>{formatCurrencyMinor(inv.totalMinor)}</td>
                <td>{formatCurrencyMinor(inv.paidMinor)}</td>
                <td>{formatCurrencyMinor(inv.balanceMinor)}</td>
                <td>{inv.dueDate}</td>
                <td><Badge tone={inv.status === 'PAID' ? 'green' : 'amber'}>{inv.status}</Badge></td>
                <td>
                  {inv.balanceMinor > 0 && (
                    <Button size="sm" variant="primary" onClick={() => void onPayInvoice(inv)}>
                      Pay {formatCurrencyMinor(inv.balanceMinor)}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
