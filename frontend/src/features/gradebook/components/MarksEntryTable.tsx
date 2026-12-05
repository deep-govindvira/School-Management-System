import { FileText } from 'lucide-react';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import type { AssessmentDto, ScoreRowDto } from '../types';

interface MarksEntryTableProps {
  assessments: AssessmentDto[];
  selectedAssessmentId: string;
  scores: ScoreRowDto[];
  canWrite: boolean;
  canPublish: boolean;
  onSelectAssessment: (id: string) => void;
  onChangeScores: (next: ScoreRowDto[]) => void;
  onSaveScores: () => Promise<void>;
  onGenerateReportCards: () => Promise<void>;
}

export function MarksEntryTable({
  assessments,
  selectedAssessmentId,
  scores,
  canWrite,
  canPublish,
  onSelectAssessment,
  onChangeScores,
  onSaveScores,
  onGenerateReportCards,
}: MarksEntryTableProps) {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <select style={{ minWidth: 300 }} value={selectedAssessmentId} onChange={(e) => onSelectAssessment(e.target.value)}>
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.sectionName} · {a.subjectName} — {a.title} (Max {a.maxMarks})
              </option>
            ))}
          </select>
          {canWrite && (
            <Button variant="primary" onClick={() => void onSaveScores()}>
              Save Marks
            </Button>
          )}
        </div>
        {canPublish && (
          <Button onClick={() => void onGenerateReportCards()}>
            <FileText size={16} /> Generate Report Cards
          </Button>
        )}
      </div>

      <table>
        <thead>
          <tr>
            <th>Admission #</th>
            <th>Student</th>
            <th>Marks Obtained</th>
            <th>Absent</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((sc, idx) => (
            <tr key={sc.enrollmentId}>
              <td>{sc.admissionNo}</td>
              <td><strong>{sc.studentName}</strong></td>
              <td style={{ maxWidth: 140 }}>
                <input
                  type="number"
                  step="0.5"
                  disabled={!canWrite || sc.isAbsent}
                  value={sc.marksObtained ?? ''}
                  onChange={(e) => {
                    const next = [...scores];
                    next[idx] = {
                      ...sc,
                      marksObtained: e.target.value === '' ? null : Number(e.target.value),
                    };
                    onChangeScores(next);
                  }}
                />
              </td>
              <td>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  disabled={!canWrite}
                  checked={sc.isAbsent}
                  onChange={(e) => {
                    const next = [...scores];
                    next[idx] = { ...sc, isAbsent: e.target.checked };
                    onChangeScores(next);
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
