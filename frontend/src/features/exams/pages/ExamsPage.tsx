import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { downloadCsv, parseCsvText, printReportCard } from '../../../utils/exportUtils';
import { useAuth } from '../../auth';
import { catalogService } from '../../catalog/services/catalogService';
import type { SubjectSummary } from '../../catalog/types';
import { useExams } from '../hooks/useExams';
import type { MarkItemSummary, StudentMarkRow } from '../types';

function gradeTone(grade: string): 'green' | 'blue' | 'amber' | 'red' {
  if (grade === 'A1' || grade === 'A2') return 'green';
  if (grade === 'B1' || grade === 'B2') return 'blue';
  if (grade === 'C1' || grade === 'C2' || grade === 'D') return 'amber';
  return 'red';
}

export function ExamsPage() {
  const { me, hasRole } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const canEdit = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);

  const { reportCards, sheet, loading, loadReportCards, loadSheet, saveMarksSheet, deleteMark } =
    useExams(canEdit);

  const [activeView, setActiveView] = useState<'REPORT' | 'ENTRY'>('REPORT');

  // Report Card filter state
  const [filterClassId, setFilterClassId] = useState('');
  const [filterExam, setFilterExam] = useState('');

  // Marks entry sheet controls
  const [sheetClassId, setSheetClassId] = useState('');
  const [sheetExamName, setSheetExamName] = useState('Term 1 Examination');
  const [sheetSubject, setSheetSubject] = useState('Mathematics (Standard)');
  const [sheetMaxMarks, setSheetMaxMarks] = useState(100);
  const [draftRows, setDraftRows] = useState<StudentMarkRow[]>([]);
  const [savingSheet, setSavingSheet] = useState(false);

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<MarkItemSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!canEdit) return;
    catalogService
      .getOverview()
      .then((c) => setSubjects(c.subjects))
      .catch(() => {});
  }, [canEdit]);

  useEffect(() => {
    if (!sheet) return;
    setSheetClassId(sheet.selectedClassId ?? '');
    setSheetExamName(sheet.examName);
    setSheetSubject(sheet.subjectName);
    setSheetMaxMarks(sheet.maxMarks);
    setDraftRows(sheet.students);
  }, [sheet]);

  async function handleFilterChange(nextClassId: string, nextExam: string) {
    setFilterClassId(nextClassId);
    setFilterExam(nextExam);
    await loadReportCards(nextClassId || undefined, nextExam || undefined).catch(notifyError);
  }

  async function handleLoadSheet(e: FormEvent) {
    e.preventDefault();
    await loadSheet(sheetClassId || undefined, sheetExamName, sheetSubject).catch(notifyError);
  }

  function updateRowMarks(enrollmentId: string, raw: string) {
    const val = raw === '' ? null : Number(raw);
    setDraftRows((prev) =>
      prev.map((row) => (row.enrollmentId === enrollmentId ? { ...row, marksObtained: val } : row)),
    );
  }

  function updateRowRemarks(enrollmentId: string, remarks: string) {
    setDraftRows((prev) =>
      prev.map((row) => (row.enrollmentId === enrollmentId ? { ...row, remarks } : row)),
    );
  }

  async function handleSaveSheet() {
    if (!sheetClassId) return;
    setSavingSheet(true);
    try {
      await saveMarksSheet({
        classId: sheetClassId,
        examName: sheetExamName,
        subjectName: sheetSubject,
        maxMarks: sheetMaxMarks,
        entries: draftRows.map((row) => ({
          enrollmentId: row.enrollmentId,
          marksObtained: row.marksObtained,
          remarks: row.remarks?.trim() || null,
        })),
      });
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingSheet(false);
    }
  }

  async function handleMarksCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvText(text);
      if (rows.length < 2) {
        throw new Error('CSV file must include a header row and at least one student row');
      }
      const byRoll = new Map<string, { marks: number | null; remarks: string }>();
      for (const cols of rows.slice(1)) {
        const roll = (cols[0] ?? '').replace(/^'/, '').trim().toUpperCase();
        const rawMark = (cols[2] ?? '').trim();
        const parsed = rawMark === '' ? null : Number(rawMark);
        if (parsed !== null && (Number.isNaN(parsed) || parsed < 0 || parsed > sheetMaxMarks)) {
          throw new Error(`Invalid marks '${rawMark}' for roll ${roll} (must be 0..${sheetMaxMarks})`);
        }
        if (roll) {
          byRoll.set(roll, { marks: parsed, remarks: (cols[3] ?? '').trim() });
        }
      }
      let matched = 0;
      setDraftRows((prev) =>
        prev.map((row) => {
          const hit = byRoll.get(row.rollNumber.trim().toUpperCase());
          if (!hit) return row;
          matched++;
          return { ...row, marksObtained: hit.marks, remarks: hit.remarks || null };
        }),
      );
      notify('success', `Imported marks CSV for ${matched} student(s). Click Save Marks to persist.`);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteMark(
        pendingDelete.id,
        `${pendingDelete.studentName} (${pendingDelete.subjectName})`,
      );
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    const items = reportCards?.items ?? [];
    downloadCsv(
      'report-cards.csv',
      ['Student', 'Roll #', 'Class', 'Exam', 'Subject', 'Obtained', 'Max Marks', 'Percentage', 'Grade', 'Remarks'],
      items.map((item) => [
        item.studentName,
        item.rollNumber,
        item.className,
        item.examName,
        item.subjectName,
        item.marksObtained,
        item.maxMarks,
        `${item.pct}%`,
        item.grade,
        item.remarks,
      ]),
    );
  }

  if (loading) {
    return <Loader message="Loading exams & report cards..." />;
  }

  const summaries = reportCards?.studentSummaries ?? [];
  const items = reportCards?.items ?? [];
  const classes = reportCards?.classes ?? [];
  const examNames = reportCards?.examNames ?? [];

  return (
    <>
      <Card
        title={
          <>
            <i className="bi bi-award-fill text-primary me-2" />
            Exams, Marks &amp; Report Cards
          </>
        }
        actions={
          <div className="d-flex flex-wrap gap-2">
            {activeView === 'REPORT' && items.length > 0 && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleExportCsv}>
                <i className="bi bi-download me-1" />
                Export CSV
              </button>
            )}
          </div>
        }
      >
        {canEdit && (
          <ul className="nav nav-pills mb-3">
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeView === 'REPORT' ? 'active' : ''}`}
                onClick={() => setActiveView('REPORT')}
              >
                <i className="bi bi-card-checklist me-1" />
                Report Cards ({items.length})
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeView === 'ENTRY' ? 'active' : ''}`}
                onClick={() => setActiveView('ENTRY')}
              >
                <i className="bi bi-pencil-square me-1" />
                Enter Class Marks
              </button>
            </li>
          </ul>
        )}

        {activeView === 'REPORT' ? (
          <>
            <div className="row g-2 mb-3">
              {canEdit && (
                <div className="col-md-6">
                  <select
                    className="form-select"
                    value={filterClassId}
                    onChange={(e) => void handleFilterChange(e.target.value, filterExam)}
                  >
                    <option value="">All Classes</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className={canEdit ? 'col-md-6' : 'col-md-6'}>
                <select
                  className="form-select"
                  value={filterExam}
                  onChange={(e) => void handleFilterChange(filterClassId, e.target.value)}
                >
                  <option value="">All Examinations</option>
                  {examNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {summaries.length > 0 && (
              <div className="row g-3 mb-4">
                {summaries.map((sum) => (
                  <div className="col-md-6 col-xl-4" key={`${sum.enrollmentId}-${sum.examName}`}>
                    <div className="border rounded p-3 bg-light-subtle h-100">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <div>
                          <div className="fw-semibold">{sum.studentName}</div>
                          <div className="text-muted small">
                            {sum.rollNumber} · {sum.className}
                          </div>
                        </div>
                        <Badge tone={gradeTone(sum.overallGrade)}>Grade {sum.overallGrade}</Badge>
                      </div>
                      <div className="small text-muted mt-2">{sum.examName} ({sum.subjectCount} subjects)</div>
                      <div className="d-flex justify-content-between align-items-baseline mt-1">
                        <span className="fs-5 fw-bold text-primary">{sum.overallPct}%</span>
                        <span className="small fw-medium">
                          {sum.totalObtained} / {sum.totalMax}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary mt-2"
                        onClick={() =>
                          printReportCard(
                            sum,
                            items.filter(
                              (i) => i.enrollmentId === sum.enrollmentId && i.examName === sum.examName,
                            ),
                            me?.tenant.name ?? 'School Report Card',
                          )
                        }
                      >
                        <i className="bi bi-printer me-1" />
                        Print Report Card
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {items.length === 0 ? (
              <p className="text-muted mb-0">No examination marks published yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Student</th>
                      <th>Exam</th>
                      <th>Subject</th>
                      <th>Marks</th>
                      <th>%</th>
                      <th>Grade</th>
                      <th>Remarks</th>
                      {canEdit && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="fw-semibold">{item.studentName}</div>
                          <div className="text-muted small">
                            {item.rollNumber} · {item.className}
                          </div>
                        </td>
                        <td className="small fw-medium">{item.examName}</td>
                        <td className="fw-semibold">{item.subjectName}</td>
                        <td className="text-nowrap">
                          {item.marksObtained} / {item.maxMarks}
                        </td>
                        <td className="fw-medium">{item.pct}%</td>
                        <td>
                          <Badge tone={gradeTone(item.grade)}>{item.grade}</Badge>
                        </td>
                        <td className="small text-muted">{item.remarks ?? '—'}</td>
                        {canEdit && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => setPendingDelete(item)}
                            >
                              <i className="bi bi-trash" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <>
            <form onSubmit={handleLoadSheet} className="row g-2 align-items-end mb-3">
              <div className="col-md-3">
                <label className="form-label fw-semibold small mb-1">Class</label>
                <select
                  className="form-select"
                  value={sheetClassId}
                  onChange={(e) => setSheetClassId(e.target.value)}
                  required
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <Input
                  label="Examination Name"
                  list="known-exam-names"
                  value={sheetExamName}
                  onChange={(e) => setSheetExamName(e.target.value)}
                  required
                />
                <datalist id="known-exam-names">
                  {(sheet?.knownExams ?? []).map((ex) => (
                    <option key={ex} value={ex} />
                  ))}
                </datalist>
              </div>
              <div className="col-md-3">
                <Input
                  label="Subject"
                  list="catalog-exam-subjects"
                  value={sheetSubject}
                  onChange={(e) => setSheetSubject(e.target.value)}
                  required
                />
                <datalist id="catalog-exam-subjects">
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.name} />
                  ))}
                </datalist>
              </div>
              <div className="col-md-1">
                <Input
                  label="Max"
                  type="number"
                  min={1}
                  value={sheetMaxMarks}
                  onChange={(e) => setSheetMaxMarks(Number(e.target.value))}
                  required
                />
              </div>
              <div className="col-md-2">
                <button type="submit" className="btn btn-outline-primary w-100">
                  <i className="bi bi-arrow-repeat me-1" />
                  Load Sheet
                </button>
              </div>
            </form>

            {draftRows.length === 0 ? (
              <p className="text-muted mb-0">No students enrolled in this class yet.</p>
            ) : (
              <>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-3">
                    <thead className="table-light">
                      <tr>
                        <th>Roll #</th>
                        <th>Student</th>
                        <th>Marks (out of {sheetMaxMarks})</th>
                        <th>Teacher Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftRows.map((row) => (
                        <tr key={row.enrollmentId}>
                          <td>
                            <Badge tone="blue">{row.rollNumber}</Badge>
                          </td>
                          <td>
                            <div className="fw-semibold">{row.studentName}</div>
                            <div className="text-muted small">{row.studentEmail}</div>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={sheetMaxMarks}
                              className="form-control form-control-sm w-auto"
                              value={row.marksObtained ?? ''}
                              placeholder="—"
                              onChange={(e) => updateRowMarks(row.enrollmentId, e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Optional teacher remark..."
                              value={row.remarks ?? ''}
                              onChange={(e) => updateRowRemarks(row.enrollmentId, e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Button variant="primary" onClick={handleSaveSheet} disabled={savingSheet}>
                    <i className="bi bi-save me-1" />
                    {savingSheet ? 'Saving Marks...' : 'Save Marks'}
                  </Button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() =>
                      downloadCsv(
                        `marks-template-${sheetSubject.toLowerCase().replace(/\s+/g, '-')}.csv`,
                        ['Roll #', 'Student', `Marks (0-${sheetMaxMarks})`, 'Remarks'],
                        draftRows.map((row) => [
                          row.rollNumber,
                          row.studentName,
                          row.marksObtained ?? '',
                          row.remarks ?? '',
                        ]),
                      )
                    }
                  >
                    <i className="bi bi-file-earmark-spreadsheet me-1" />
                    Template CSV
                  </button>
                  <label className="btn btn-sm btn-outline-primary mb-0">
                    <i className="bi bi-upload me-1" />
                    Import Marks CSV
                    <input type="file" accept=".csv,text/csv" className="d-none" onChange={handleMarksCsvUpload} />
                  </label>
                </div>
              </>
            )}
          </>
        )}
      </Card>

      {pendingDelete && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-exclamation-triangle-fill text-danger me-2" />
                  Delete Mark Entry
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove <strong>{pendingDelete.subjectName}</strong> ({pendingDelete.examName}) mark for{' '}
                  <strong>{pendingDelete.studentName}</strong>?
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Mark'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
