import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import type { StudentRowDto } from '../types';

interface StudentTableProps {
  students: StudentRowDto[];
  onViewDocument: (objectKey: string) => void;
}

export function StudentTable({ students, onViewDocument }: StudentTableProps) {
  return (
    <Card title={`Student Directory (${students.length})`}>
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Admission #</th>
              <th>Name</th>
              <th>Section</th>
              <th>Roll #</th>
              <th>DOB</th>
              <th>Document</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {students.map((st) => (
              <tr key={st.id}>
                <td>{st.admissionNo}</td>
                <td><strong>{st.firstName} {st.lastName}</strong></td>
                <td>{st.sectionName ?? '—'}</td>
                <td>{st.rollNumber ?? '—'}</td>
                <td>{st.dateOfBirth}</td>
                <td>
                  {st.photoS3Key ? (
                    <Button size="sm" onClick={() => onViewDocument(st.photoS3Key!)}>
                      View File
                    </Button>
                  ) : (
                    '—'
                  )}
                </td>
                <td><Badge tone="green">{st.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
