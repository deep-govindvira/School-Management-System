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
      <div className="row g-2 align-items-center justify-content-between mb-3">
        <div className="col-12 col-lg-8">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-sm-8">
              <select
                className="form-select"
                value={selectedAssessmentId}
                onChange={(e) => onSelectAssessment(e.target.value)}
              >
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.sectionName} · {a.subjectName} — {a.title} (Max {a.maxMarks})
                  </option>
                ))}
              </select>
            </div>
            {canWrite && (
              <div className="col-12 col-sm-auto">
                <Button variant="primary" onClick={() => void onSaveScores()}>
                  Save Marks
                </Button>
              </div>
            )}
          </div>
        </div>
        {canPublish && (
          <div className="col-12 col-lg-auto text-lg-end">
            <Button onClick={() => void onGenerateReportCards()}>
              <i className="bi bi-file-earmark-text" /> Generate Report Cards
            </Button>
          </div>
        )}
      </div>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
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
                <td className="col-3 col-sm-2">
                  <input
                    type="number"
                    className="form-control form-control-sm"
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
                    className="form-check-input"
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
      </div>
    </Card>
  );
}
