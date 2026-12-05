import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { StudentScoreDetailDto } from '../types';

export function MyScoresTable({ myScores }: { myScores: StudentScoreDetailDto[] }) {
  return (
    <Card title="Assessment Marks">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Student</th>
              <th>Subject</th>
              <th>Assessment</th>
              <th>Type</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {myScores.map((ms, idx) => (
              <tr key={idx}>
                <td><strong>{ms.studentName}</strong></td>
                <td>{ms.subjectName}</td>
                <td>{ms.assessmentTitle}</td>
                <td><Badge>{ms.assessmentType}</Badge></td>
                <td>{ms.isAbsent ? 'ABSENT' : `${ms.marksObtained ?? '—'} / ${ms.maxMarks}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
