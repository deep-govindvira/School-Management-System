import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import type { ReportCardDto } from '../types';

interface ReportCardsTableProps {
  reportCards: ReportCardDto[];
  onRefresh: () => void;
}

export function ReportCardsTable({ reportCards, onRefresh }: ReportCardsTableProps) {
  return (
    <Card
      title="Report Cards"
      actions={<Button size="sm" onClick={onRefresh}>Refresh</Button>}
    >
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Student</th>
              <th>Term</th>
              <th>Percentage</th>
              <th>GPA</th>
              <th>Grade</th>
              <th>Status</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {reportCards.map((rc) => (
              <tr key={rc.id}>
                <td><strong>{rc.studentName}</strong></td>
                <td>{rc.termName}</td>
                <td>{rc.percentage ?? '—'}%</td>
                <td>{rc.gpa ?? '—'}</td>
                <td>{rc.letterGrade ?? '—'}</td>
                <td><Badge tone={rc.status === 'READY' ? 'green' : 'amber'}>{rc.status}</Badge></td>
                <td>
                  {rc.downloadUrl ? (
                    <a className="btn btn-outline-secondary btn-sm" href={rc.downloadUrl} target="_blank" rel="noreferrer">
                      Download PDF
                    </a>
                  ) : (
                    'Pending'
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
