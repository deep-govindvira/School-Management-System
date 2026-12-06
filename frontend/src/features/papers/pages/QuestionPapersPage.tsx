import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { catalogService } from '../../catalog/services/catalogService';
import type { SubjectSummary } from '../../catalog/types';
import { StudentQuizRunner } from '../components/StudentQuizRunner';
import { TeacherPaperStudio } from '../components/TeacherPaperStudio';
import { useQuestionPapers } from '../hooks/useQuestionPapers';
import { paperService } from '../services/paperService';

const ALL_TYPES = [
  { id: 'MCQ', label: 'MCQ' },
  { id: 'TRUE_FALSE', label: 'True / False' },
  { id: 'FILL_BLANK', label: 'Fill in Blank' },
  { id: 'SHORT_ANSWER', label: 'Short Answer' },
  { id: 'LONG_ANSWER', label: 'Long Answer' },
];

export function QuestionPapersPage() {
  const { me, hasRole } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const isStaff = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');
  const isStudent = hasRole('STUDENT');

  const {
    overview,
    loading,
    selectedDetail,
    setSelectedDetail,
    submissions,
    setSubmissions,
    reloadList,
    openPaper,
  } = useQuestionPapers();

  const [classFilter, setClassFilter] = useState('');
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [createMode, setCreateMode] = useState<'NONE' | 'AI' | 'MANUAL'>('NONE');

  // Upload & AI Generate form
  const [classId, setClassId] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [questionCount, setQuestionCount] = useState(8);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [difficulty, setDifficulty] = useState('MIXED');
  const [selectedTypes, setSelectedTypes] = useState<string[]>(['MCQ', 'TRUE_FALSE', 'SHORT_ANSWER']);
  const [focusPrompt, setFocusPrompt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!isStaff) return;
    catalogService
      .getOverview()
      .then((c) => setSubjects(c.subjects))
      .catch(() => {});
  }, [isStaff]);

  function toggleType(typeId: string) {
    setSelectedTypes((prev) => {
      if (prev.includes(typeId)) {
        return prev.length > 1 ? prev.filter((t) => t !== typeId) : prev;
      }
      return [...prev, typeId];
    });
  }

  async function handleGenerateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      notifyError(new Error('Please select an image, PDF, Word (.doc/.docx), or text file.'));
      return;
    }
    setGenerating(true);
    try {
      const detail = await paperService.generateFromUpload({
        classId,
        subjectName,
        title,
        instructions,
        questionCount,
        questionTypes: selectedTypes.join(','),
        difficulty,
        durationMinutes,
        focusPrompt,
        file,
      });
      setCreateMode('NONE');
      setFile(null);
      setTitle('');
      setFocusPrompt('');
      setSelectedDetail(detail);
      setSubmissions([]);
      notify('success', `Generated ${detail.items.length} draft Q&As for review and approval!`);
      await reloadList(classFilter);
    } catch (err) {
      notifyError(err);
    } finally {
      setGenerating(false);
    }
  }

  async function handleCreateManualSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const detail = await paperService.createManual({
        classId,
        subjectName,
        title: title.trim() || `${subjectName.trim()} Question Paper`,
        instructions,
        durationMinutes,
      });
      setCreateMode('NONE');
      setTitle('');
      setSelectedDetail(detail);
      setSubmissions([]);
      notify('success', 'Created draft question paper. Add questions and publish when ready.');
      await reloadList(classFilter);
    } catch (err) {
      notifyError(err);
    }
  }

  if (loading) {
    return <Loader message="Loading question papers & quizzes..." />;
  }

  if (selectedDetail) {
    if (isStaff) {
      return (
        <TeacherPaperStudio
          paper={selectedDetail}
          submissions={submissions}
          schoolName={me?.tenant.name ?? 'School Question Paper'}
          onUpdated={(next) => {
            setSelectedDetail(next);
            void reloadList(classFilter);
          }}
          onSubmissionsChanged={setSubmissions}
          onDeleted={() => {
            setSelectedDetail(null);
            notify('success', 'Deleted question paper');
            void reloadList(classFilter);
          }}
          onBack={() => {
            setSelectedDetail(null);
            void reloadList(classFilter);
          }}
        />
      );
    }
    return (
      <StudentQuizRunner
        paper={selectedDetail}
        isStudent={isStudent}
        schoolName={me?.tenant.name ?? 'School Question Paper'}
        onSubmitted={(sub) => {
          setSelectedDetail((prev) => (prev ? { ...prev, mySubmission: sub } : prev));
          void reloadList(classFilter);
        }}
        onBack={() => {
          setSelectedDetail(null);
          void reloadList(classFilter);
        }}
      />
    );
  }

  const classes = overview?.classes ?? [];
  const papers = overview?.papers ?? [];

  return (
    <>
      {isStaff && createMode !== 'NONE' && (
        <Card
          title={
            <>
              <i className={`bi ${createMode === 'AI' ? 'bi-stars text-primary' : 'bi-file-earmark-plus'} me-2`} />
              {createMode === 'AI'
                ? 'Upload Study Material & Generate Q&As with Gemini'
                : 'Create Blank Question Paper'}
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setCreateMode('NONE')}>
              Cancel
            </button>
          }
        >
          {createMode === 'AI' && overview && !overview.geminiConfigured && (
            <div className="alert alert-warning small mb-3">
              <strong>GEMINI_API_KEY is not configured.</strong> Set it in <code>.env</code> and restart{' '}
              <code>backend</code> to enable AI generation, or create a manual question paper instead.
            </div>
          )}

          <form onSubmit={createMode === 'AI' ? handleGenerateSubmit : handleCreateManualSubmit}>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Class / Section</label>
                <select className="form-select" value={classId} onChange={(e) => setClassId(e.target.value)} required>
                  <option value="">Select class...</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <Input
                  label="Subject"
                  list="catalog-paper-subjects"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Science"
                  required
                />
                <datalist id="catalog-paper-subjects">
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.name} />
                  ))}
                </datalist>
              </div>
              <div className="col-md-4">
                <Input
                  label={createMode === 'AI' ? 'Paper Title (Optional)' : 'Paper Title'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chapter 9 Unit Test"
                  required={createMode === 'MANUAL'}
                />
              </div>

              {createMode === 'AI' && (
                <>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold small mb-1">
                      Upload Image, PDF, Word (.doc / .docx), or Notes (.txt/.md/.csv)
                    </label>
                    <input
                      type="file"
                      className="form-control"
                      accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.txt,.md,.csv"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      required
                    />
                  </div>
                  <div className="col-md-2">
                    <Input
                      label="Questions"
                      type="number"
                      min={1}
                      max={25}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value) || 8)}
                      required
                    />
                  </div>
                  <div className="col-md-2">
                    <label className="form-label fw-semibold small mb-1">Difficulty</label>
                    <select
                      className="form-select"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                    >
                      <option value="MIXED">Mixed</option>
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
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

                  <div className="col-12">
                    <label className="form-label fw-semibold small mb-1">Question Types to Generate</label>
                    <div className="d-flex flex-wrap gap-3">
                      {ALL_TYPES.map((t) => (
                        <label key={t.id} className="form-check">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={selectedTypes.includes(t.id)}
                            onChange={() => toggleType(t.id)}
                          />
                          <span className="form-check-label small">{t.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="col-md-6">
                    <Input
                      label="Focus / Topic Instructions for AI (Optional)"
                      value={focusPrompt}
                      onChange={(e) => setFocusPrompt(e.target.value)}
                      placeholder="e.g. Focus on numericals and conceptual diagrams"
                    />
                  </div>
                </>
              )}

              <div className={createMode === 'AI' ? 'col-md-6' : 'col-12'}>
                <Input
                  label="Student Instructions (Optional)"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="All questions are compulsory..."
                />
              </div>
            </div>

            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={generating || (createMode === 'AI' && !overview?.geminiConfigured)}>
                <i className={`bi ${createMode === 'AI' ? 'bi-stars' : 'bi-check2-circle'} me-1`} />
                {createMode === 'AI'
                  ? generating
                    ? 'Reading File & Generating Q&As...'
                    : 'Generate Draft Q&As'
                  : 'Create Draft Paper'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card
        title={
          <>
            <i className="bi bi-file-earmark-text-fill text-primary me-2" />
            Question Papers &amp; Interactive Quizzes ({papers.length})
          </>
        }
        actions={
          <div className="d-flex flex-wrap align-items-center gap-2">
            {classes.length > 0 && (
              <select
                className="form-select form-select-sm w-auto"
                value={classFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setClassFilter(next);
                  void reloadList(next).catch(notifyError);
                }}
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
            {isStaff && (
              <>
                <Button variant="primary" onClick={() => setCreateMode('AI')}>
                  <i className="bi bi-stars me-1" />
                  Generate from File
                </Button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => setCreateMode('MANUAL')}
                >
                  <i className="bi bi-plus-lg me-1" />
                  Blank Paper
                </button>
              </>
            )}
          </div>
        }
      >
        {papers.length === 0 ? (
          <p className="text-muted mb-0">
            {isStaff
              ? 'No question papers yet. Upload a textbook image, PDF, Word doc, or notes to generate Q&As.'
              : 'No published question papers or quizzes for your class yet.'}
          </p>
        ) : (
          <div className="row g-3">
            {papers.map((paper) => (
              <div className="col-md-6" key={paper.id}>
                <div className="border rounded p-3 h-100 d-flex flex-column justify-content-between bg-light-subtle">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <h6 className="fw-semibold mb-1">{paper.title}</h6>
                        <div className="d-flex flex-wrap gap-1">
                          <Badge tone="blue">{paper.className}</Badge>
                          <Badge tone="default">{paper.subjectName}</Badge>
                          {paper.quizEnabled && <Badge tone="blue">Interactive Quiz</Badge>}
                        </div>
                      </div>
                      <Badge tone={paper.status === 'PUBLISHED' ? 'green' : 'amber'}>{paper.status}</Badge>
                    </div>

                    <div className="small text-muted mb-2">
                      <span>{paper.itemCount} questions</span> · <span>{paper.totalMarks} marks</span> ·{' '}
                      <span>{paper.durationMinutes} mins</span>
                      {paper.sourceFileName && (
                        <div className="text-truncate mt-1">
                          <i className="bi bi-paperclip me-1" />
                          {paper.sourceFileName}
                        </div>
                      )}
                    </div>

                    {isStaff ? (
                      <div className="small text-muted mb-2">
                        Approved: <strong>{paper.approvedCount}/{paper.itemCount}</strong> · Submissions:{' '}
                        <strong>{paper.submissionCount}</strong>
                      </div>
                    ) : (
                      paper.mySubmissionId && (
                        <div className="small mb-2">
                          <Badge tone="green">
                            Submitted: {paper.myScore} / {paper.myMaxScore} ({paper.mySubmissionStatus})
                          </Badge>
                        </div>
                      )
                    )}
                  </div>

                  <div className="d-flex justify-content-between align-items-center pt-2 border-top small">
                    <span className="text-muted">By {paper.createdByName}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => void openPaper(paper.id, isStaff).catch(notifyError)}
                    >
                      {isStaff
                        ? paper.status === 'DRAFT'
                          ? 'Review & Approve'
                          : 'Manage / Grade'
                        : paper.mySubmissionId
                        ? 'View Result & Paper'
                        : paper.quizEnabled
                        ? 'Start Quiz / Print'
                        : 'Open & Print'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
