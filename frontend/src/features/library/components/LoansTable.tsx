import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import type { LoanDto } from '../types';

interface LoansTableProps {
  loans: LoanDto[];
  canManage: boolean;
  onReturn: (loanId: string) => Promise<void>;
  onAssessFine: (loanId: string) => Promise<void>;
  onPayFine: (loanId: string) => Promise<void>;
}

export function LoansTable({ loans, canManage, onReturn, onAssessFine, onPayFine }: LoansTableProps) {
  return (
    <Card title="Book Loans & Fines">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Book</th>
              <th>Student</th>
              <th>Issued</th>
              <th>Due</th>
              <th>Status</th>
              <th>Fine</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loans.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.bookTitle}</strong></td>
                <td>{l.studentName}</td>
                <td>{l.issuedAt}</td>
                <td>{l.dueDate}</td>
                <td><Badge tone={l.status === 'RETURNED' ? 'green' : 'amber'}>{l.status}</Badge></td>
                <td>
                  {l.fineMinor > 0 ? (
                    <Badge tone={l.finePaid ? 'green' : 'red'}>
                      {formatCurrencyMinor(l.fineMinor)} {l.finePaid ? '(Paid)' : '(Unpaid)'}
                    </Badge>
                  ) : (
                    formatCurrencyMinor(0)
                  )}
                </td>
                <td>
                  <div className="d-flex flex-wrap gap-2">
                    {canManage && l.status === 'ISSUED' && (
                      <Button size="sm" onClick={() => void onReturn(l.id)}>
                        Mark Returned
                      </Button>
                    )}
                    {canManage && l.fineMinor === 0 && (
                      <Button size="sm" onClick={() => void onAssessFine(l.id)}>
                        Assess ₹50 Fine
                      </Button>
                    )}
                    {canManage && l.fineMinor > 0 && !l.finePaid && (
                      <Button size="sm" variant="primary" onClick={() => void onPayFine(l.id)}>
                        Mark Fine Paid
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
