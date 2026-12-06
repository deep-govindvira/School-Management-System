import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { useWorkspace } from '../../../store/workspaceStore';
import { printQuestionPaper } from '../../../utils/exportUtils';
import { paperService } from '../services/paperService';
import type {
  DifficultyLevel,
  PaperDetail,
  PaperItemDto,
  QuestionType,
  SubmissionDetail,
  UpsertItemPayload,
} from '../types';

interface TeacherPaperStudioProps {
  paper: PaperDetail;
  submissions: SubmissionDetail[];
  schoolName: string;
  onUpdated: (detail: PaperDetail) => void;
  onSubmissionsChanged: (subs: SubmissionDetail[]) => void;
  onDeleted: () => void;
  onBack: () => void;
}

const EMPTY_OPTIONS = ['', '', '', ''];

function emptyItemForm(nextSort: number): UpsertItemPayload {
  return {
    questionType: 'MCQ',
    difficulty: 'MEDIUM',
    marks: 1,
    questionText: '',
    options: [...EMPTY_OPTIONS],
    answerKey: '',
    explanation: '',
    sortOrder: nextSort,
    approved: true,
  };
}

export function TeacherPaperStudio({
  paper,
  submissions,
  schoolName,
  onUpdated,
  onSubmissionsChanged,
  onDeleted,
  onBack,
}: TeacherPaperStudioProps) {
  const { notify, notifyError } = useWorkspace();
  const [subTab, setSubTab] = useState<'QUESTIONS' | 'SUBMISSIONS'>('QUESTIONS');

  // Paper metadata editor
  const [title, setTitle] = useState(paper.title);
  const [instructions, setInstructions] = useState(paper.instructions ?? '');
  const [durationMinutes, setDurationMinutes] = useState(paper.durationMinutes);
  const [quizEnabled, setQuizEnabled] = useState(paper.quizEnabled);
  const [showAnswers, setShowAnswers] = useState(paper.showAnswersToStudents);
  const [savingMeta, setSavingMeta] = useState(false);

  // Item add / edit state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [itemForm, setItemForm] = useState<UpsertItemPayload>(() => emptyItemForm(paper.items.length + 1));

  // Submission grading state
  const [gradingSub, setGradingSub] = useState<SubmissionDetail | null>(null);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { marks: string; feedback: string }>>({});
  const [savingGrades, setSavingGrades] = useState(false);
  const [confirmDeletePaper, setConfirmDeletePaper] = useState(false);

  const approvedCount = paper.items.filter((it) => it.approved).length;

  async function handleSaveMeta(e: FormEvent) {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const updated = await paperService.updatePaper(paper.id, {
        title,
        instructions,
        durationMinutes,
        quizEnabled,
        showAnswersToStudents: showAnswers,
      });
      onUpdated(updated);
      notify('success', 'Saved question paper settings');
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingMeta(false);
    }
  }

  async function handlePublishToggle(publish: boolean) {
    try {
      const updated = await paperService.publishPaper(paper.id, publish);
      onUpdated(updated);
      notify('success', publish ? 'Published question paper to students' : 'Moved question paper back to Draft');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleToggleApprove(item: PaperItemDto) {
    try {
      const updated = await paperService.updateItem(paper.id, item.id, {
        questionType: item.questionType,
        difficulty: item.difficulty,
        marks: item.marks,
        questionText: item.questionText,
        options: item.options,
        answerKey: item.answerKey ?? '',
        explanation: item.explanation ?? '',
        sortOrder: item.sortOrder,
        approved: !item.approved,
      });
      onUpdated(updated);
    } catch (err) {
      notifyError(err);
    }
  }

  function startEditItem(item: PaperItemDto) {
    const opts = item.options && item.options.length > 0 ? [...item.options] : [...EMPTY_OPTIONS];
    while (item.questionType === 'MCQ' && opts.length < 4) opts.push('');
    setShowAddForm(false);
    setEditingItemId(item.id);
    setItemForm({
      questionType: item.questionType,
      difficulty: item.difficulty,
      marks: item.marks,
      questionText: item.questionText,
      options: opts,
      answerKey: item.answerKey ?? '',
      explanation: item.explanation ?? '',
      sortOrder: item.sortOrder,
      approved: item.approved,
    });
  }

  async function handleSaveItem(e: FormEvent) {
    e.preventDefault();
    try {
      const payload: UpsertItemPayload = {
        ...itemForm,
        options:
          itemForm.questionType === 'MCQ'
            ? itemForm.options.map((o) => o.trim()).filter(Boolean)
            : itemForm.questionType === 'TRUE_FALSE'
            ? ['True', 'False']
            : [],
      };
      const updated = editingItemId
        ? await paperService.updateItem(paper.id, editingItemId, payload)
        : await paperService.addItem(paper.id, payload);
      onUpdated(updated);
      setEditingItemId(null);
      setShowAddForm(false);
      notify('success', editingItemId ? 'Updated question' : 'Added question');
    } catch (err) {
      notifyError(err);
    }
  }

  function startGradeSubmission(sub: SubmissionDetail) {
    const map: Record<string, { marks: string; feedback: string }> = {};
    for (const ans of sub.answers) {
      map[ans.itemId] = {
        marks: String(ans.marksAwarded ?? 0),
        feedback: ans.teacherFeedback ?? '',
      };
    }
    setGradeDrafts(map);
    setGradingSub(sub);
  }

  async function handleSaveGrades(e: FormEvent) {
    e.preventDefault();
    if (!gradingSub) return;
    setSavingGrades(true);
    try {
      const grades = gradingSub.answers.map((ans) => ({
        itemId: ans.itemId,
        marksAwarded: Number(gradeDrafts[ans.itemId]?.marks ?? 0) || 0,
        teacherFeedback: gradeDrafts[ans.itemId]?.feedback ?? '',
      }));
      const saved = await paperService.gradeSubmission(gradingSub.id, grades);
      onSubmissionsChanged(submissions.map((s) => (s.id === saved.id ? saved : s)));
      setGradingSub(null);
      notify('success', 'Saved submission marks and feedback');
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingGrades(false);
    }
  }

  function renderItemEditor(onCancel: () => void) {
    return (
      <form onSubmit={handleSaveItem} className="border rounded p-3 bg-body-tertiary mt-2">
        <div className="row g-2 mb-2">
          <div className="col-md-4">
            <label className="form-label small fw-semibold mb-1">Question Type</label>
            <select
              className="form-select form-select-sm"
              value={itemForm.questionType}
              onChange={(e) => {
                const nextType = e.target.value as QuestionType;
                setItemForm((prev) => ({
                  ...prev,
                  questionType: nextType,
                  options:
                    nextType === 'MCQ'
                      ? prev.options.length >= 2
                        ? prev.options
                        : [...EMPTY_OPTIONS]
                      : nextType === 'TRUE_FALSE'
                      ? ['True', 'False']
                      : [],
                  answerKey: nextType === 'TRUE_FALSE' ? 'True' : prev.answerKey,
                }));
              }}
            >
              <option value="MCQ">MCQ</option>
              <option value="TRUE_FALSE">True / False</option>
              <option value="FILL_BLANK">Fill in the Blank</option>
              <option value="SHORT_ANSWER">Short Answer</option>
              <option value="LONG_ANSWER">Long Answer</option>
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold mb-1">Difficulty</label>
            <select
              className="form-select form-select-sm"
              value={itemForm.difficulty}
              onChange={(e) => setItemForm((prev) => ({ ...prev, difficulty: e.target.value as DifficultyLevel }))}
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
          <div className="col-md-4">
            <Input
              label="Marks"
              type="number"
              min={1}
              max={20}
              value={itemForm.marks}
              onChange={(e) => setItemForm((prev) => ({ ...prev, marks: Number(e.target.value) || 1 }))}
              required
            />
          </div>
        </div>

        <div className="mb-2">
          <label className="form-label small fw-semibold mb-1">Question</label>
          <textarea
            className="form-control form-control-sm"
            rows={2}
            value={itemForm.questionText}
            onChange={(e) => setItemForm((prev) => ({ ...prev, questionText: e.target.value }))}
            required
          />
        </div>

        {itemForm.questionType === 'MCQ' && (
          <div className="row g-2 mb-2">
            {itemForm.options.map((opt, idx) => (
              <div className="col-md-6" key={`opt-${idx}`}>
                <Input
                  label={`Option ${String.fromCharCode(65 + idx)}`}
                  value={opt}
                  onChange={(e) => {
                    const next = [...itemForm.options];
                    next[idx] = e.target.value;
                    setItemForm((prev) => ({ ...prev, options: next }));
                  }}
                  required={idx < 2}
                />
              </div>
            ))}
          </div>
        )}

        <div className="row g-2 mb-2">
          <div className="col-md-6">
            {itemForm.questionType === 'TRUE_FALSE' ? (
              <div>
                <label className="form-label small fw-semibold mb-1">Correct Answer</label>
                <select
                  className="form-select form-select-sm"
                  value={itemForm.answerKey}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, answerKey: e.target.value }))}
                >
                  <option value="True">True</option>
                  <option value="False">False</option>
                </select>
              </div>
            ) : itemForm.questionType === 'MCQ' ? (
              <div>
                <label className="form-label small fw-semibold mb-1">Correct Option</label>
                <select
                  className="form-select form-select-sm"
                  value={itemForm.answerKey}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, answerKey: e.target.value }))}
                  required
                >
                  <option value="">Select correct option...</option>
                  {itemForm.options
                    .map((o) => o.trim())
                    .filter(Boolean)
                    .map((opt, idx) => (
                      <option key={`ans-${idx}`} value={opt}>
                        {opt}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="form-label small fw-semibold mb-1">Model Answer Key</label>
                <textarea
                  className="form-control form-control-sm"
                  rows={2}
                  value={itemForm.answerKey}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, answerKey: e.target.value }))}
                  required
                />
              </div>
            )}
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold mb-1">Explanation / Marking Note (Optional)</label>
            <textarea
              className="form-control form-control-sm"
              rows={2}
              value={itemForm.explanation ?? ''}
              onChange={(e) => setItemForm((prev) => ({ ...prev, explanation: e.target.value }))}
            />
          </div>
        </div>

        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onCancel}>
            Cancel
          </button>
          <Button type="submit" variant="primary">
            Save Question
          </Button>
        </div>
      </form>
    );
  }

  return (
    <Card
      title={
        <div className="d-flex flex-wrap align-items-center gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onBack}>
            <i className="bi bi-arrow-left me-1" />
            All Papers
          </button>
          <span>{paper.title}</span>
          <Badge tone={paper.status === 'PUBLISHED' ? 'green' : 'amber'}>{paper.status}</Badge>
        </div>
      }
      actions={
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => printQuestionPaper(paper, false, schoolName)}
          >
            <i className="bi bi-printer me-1" />
            Print Paper
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => printQuestionPaper(paper, true, schoolName)}
          >
            <i className="bi bi-key me-1" />
            Print Answer Key
          </button>
          {paper.status === 'DRAFT' ? (
            <button
              type="button"
              className="btn btn-sm btn-success"
              disabled={approvedCount === 0}
              onClick={() => void handlePublishToggle(true)}
            >
              <i className="bi bi-send-check me-1" />
              Publish ({approvedCount} Approved)
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-sm btn-outline-warning"
              onClick={() => void handlePublishToggle(false)}
            >
              Move to Draft
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => setConfirmDeletePaper(true)}
          >
            <i className="bi bi-trash" />
          </button>
        </div>
      }
    >
      <form onSubmit={handleSaveMeta} className="border rounded p-3 bg-light-subtle mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <Input label="Paper Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="col-md-2">
            <Input
              label="Duration (mins)"
              type="number"
              min={5}
              max={180}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
              required
            />
          </div>
          <div className="col-md-6">
            <Input
              label="Instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="General exam instructions..."
            />
          </div>
        </div>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 pt-2 border-top">
          <div className="d-flex flex-wrap gap-3 small">
            <label className="form-check form-switch mb-0">
              <input
                type="checkbox"
                className="form-check-input"
                checked={quizEnabled}
                onChange={(e) => setQuizEnabled(e.target.checked)}
              />
              <span className="form-check-label">Allow Interactive Student Quiz</span>
            </label>
            <label className="form-check form-switch mb-0">
              <input
                type="checkbox"
                className="form-check-input"
                checked={showAnswers}
                onChange={(e) => setShowAnswers(e.target.checked)}
              />
              <span className="form-check-label">Reveal Answer Key to Students</span>
            </label>
            <span className="text-muted">
              Class: <strong>{paper.className}</strong> · Marks: <strong>{paper.totalMarks}</strong>
              {paper.sourceFileName ? ` · Source: ${paper.sourceFileName}` : ''}
            </span>
          </div>
          <Button type="submit" variant="primary" disabled={savingMeta}>
            {savingMeta ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </form>

      <ul className="nav nav-pills mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'QUESTIONS' ? 'active' : ''}`}
            onClick={() => setSubTab('QUESTIONS')}
          >
            Questions &amp; Answers ({approvedCount}/{paper.items.length} Approved)
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'SUBMISSIONS' ? 'active' : ''}`}
            onClick={() => setSubTab('SUBMISSIONS')}
          >
            Student Submissions ({submissions.length})
          </button>
        </li>
      </ul>

      {subTab === 'QUESTIONS' ? (
        <>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="small text-muted">
              Review AI-generated questions &amp; answers, modify any wording or marks, and approve the questions you
              want included in the student paper.
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-success"
                onClick={() =>
                  void paperService.approveAll(paper.id, true).then(onUpdated).catch(notifyError)
                }
              >
                <i className="bi bi-check2-all me-1" />
                Approve All
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => {
                  setEditingItemId(null);
                  setItemForm(emptyItemForm(paper.items.length + 1));
                  setShowAddForm((prev) => !prev);
                }}
              >
                <i className="bi bi-plus-lg me-1" />
                Add Question
              </button>
            </div>
          </div>

          {showAddForm && renderItemEditor(() => setShowAddForm(false))}

          {paper.items.length === 0 ? (
            <p className="text-muted mb-0">No questions yet. Add questions manually or upload material to generate.</p>
          ) : (
            <div className="d-flex flex-column gap-3 mt-2">
              {paper.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`border rounded p-3 ${item.approved ? 'bg-light-subtle' : 'border-warning bg-warning-subtle'}`}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                    <div className="d-flex flex-wrap align-items-center gap-1">
                      <span className="fw-bold me-1">Q{idx + 1}.</span>
                      <Badge tone="blue">{item.questionType.replace('_', ' ')}</Badge>
                      <Badge tone="default">{item.difficulty}</Badge>
                      <Badge tone="default">
                        {item.marks} {item.marks === 1 ? 'mark' : 'marks'}
                      </Badge>
                      <Badge tone={item.approved ? 'green' : 'amber'}>
                        {item.approved ? 'Approved' : 'Needs Approval'}
                      </Badge>
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      <button
                        type="button"
                        className={`btn btn-sm ${item.approved ? 'btn-outline-secondary' : 'btn-success'}`}
                        onClick={() => void handleToggleApprove(item)}
                      >
                        <i className={`bi ${item.approved ? 'bi-x-circle' : 'bi-check2-circle'} me-1`} />
                        {item.approved ? 'Unapprove' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => startEditItem(item)}
                      >
                        <i className="bi bi-pencil" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() =>
                          void paperService.deleteItem(paper.id, item.id).then(onUpdated).catch(notifyError)
                        }
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </div>

                  <div className="fw-medium mb-2">{item.questionText}</div>

                  {item.options && item.options.length > 0 && (
                    <ol type="A" className="small mb-2 ps-4">
                      {item.options.map((opt, oi) => (
                        <li key={`o-${oi}`} className={opt === item.answerKey ? 'fw-semibold text-success' : ''}>
                          {opt}
                        </li>
                      ))}
                    </ol>
                  )}

                  <div className="small p-2 rounded border bg-body">
                    <strong>Answer Key:</strong> {item.answerKey}
                    {item.explanation && <div className="text-muted mt-1">{item.explanation}</div>}
                  </div>

                  {editingItemId === item.id && renderItemEditor(() => setEditingItemId(null))}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {submissions.length === 0 ? (
            <p className="text-muted mb-0">No students have submitted this interactive quiz yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Student</th>
                    <th>Score</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((sub) => (
                    <tr key={sub.id}>
                      <td>
                        <div className="fw-semibold">{sub.studentName || 'Student'}</div>
                        <div className="small text-muted">{sub.rollNumber}</div>
                      </td>
                      <td className="fw-bold">
                        {sub.totalScore} / {sub.maxScore}
                      </td>
                      <td>
                        <Badge tone={sub.status === 'REVIEWED' ? 'green' : 'blue'}>{sub.status}</Badge>
                      </td>
                      <td className="small text-muted">
                        {new Date(sub.submittedAt).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => startGradeSubmission(sub)}
                        >
                          <i className="bi bi-check2-square me-1" />
                          Review &amp; Grade
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {gradingSub && (
            <form onSubmit={handleSaveGrades} className="border rounded p-3 bg-body-tertiary mt-3">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-semibold mb-0">
                  Grading: {gradingSub.studentName} ({gradingSub.rollNumber}) — {gradingSub.totalScore}/{gradingSub.maxScore}
                </h6>
                <button type="button" className="btn-close" onClick={() => setGradingSub(null)} />
              </div>
              <div className="d-flex flex-column gap-2">
                {gradingSub.answers.map((ans, idx) => (
                  <div key={ans.itemId} className="border rounded p-2 bg-body small">
                    <div className="fw-semibold">
                      Q{idx + 1}. {ans.questionText} (Max {ans.maxMarks})
                    </div>
                    <div className="mt-1">
                      <strong>Student Answer:</strong> {ans.studentAnswer || <em className="text-muted">No answer</em>}
                    </div>
                    {ans.answerKey && (
                      <div className="text-muted">
                        <strong>Model Key:</strong> {ans.answerKey}
                      </div>
                    )}
                    <div className="row g-2 mt-1">
                      <div className="col-md-3">
                        <Input
                          label={`Marks (0-${ans.maxMarks})`}
                          type="number"
                          step="0.5"
                          min={0}
                          max={ans.maxMarks}
                          value={gradeDrafts[ans.itemId]?.marks ?? '0'}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [ans.itemId]: { ...prev[ans.itemId], marks: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div className="col-md-9">
                        <Input
                          label="Teacher Feedback"
                          value={gradeDrafts[ans.itemId]?.feedback ?? ''}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [ans.itemId]: { ...prev[ans.itemId], feedback: e.target.value },
                            }))
                          }
                          placeholder="Optional feedback for student..."
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setGradingSub(null)}>
                  Cancel
                </button>
                <Button type="submit" variant="primary" disabled={savingGrades}>
                  {savingGrades ? 'Saving...' : 'Finalize Review & Marks'}
                </Button>
              </div>
            </form>
          )}
        </>
      )}

      {confirmDeletePaper && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">Delete Question Paper</h5>
                <button type="button" className="btn-close" onClick={() => setConfirmDeletePaper(false)} />
              </div>
              <div className="modal-body">
                Delete <strong>{paper.title}</strong> and all associated questions and quiz submissions?
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setConfirmDeletePaper(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    void paperService
                      .deletePaper(paper.id)
                      .then(() => {
                        setConfirmDeletePaper(false);
                        onDeleted();
                      })
                      .catch(notifyError);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
