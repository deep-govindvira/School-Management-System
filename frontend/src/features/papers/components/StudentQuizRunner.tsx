import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { useWorkspace } from '../../../store/workspaceStore';
import { printQuestionPaper } from '../../../utils/exportUtils';
import { paperService } from '../services/paperService';
import type { PaperDetail, SubmissionDetail } from '../types';

interface StudentQuizRunnerProps {
  paper: PaperDetail;
  isStudent: boolean;
  schoolName: string;
  onSubmitted: (submission: SubmissionDetail) => void;
  onBack: () => void;
}

export function StudentQuizRunner({
  paper,
  isStudent,
  schoolName,
  onSubmitted,
  onBack,
}: StudentQuizRunnerProps) {
  const { notify, notifyError } = useWorkspace();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const submission = paper.mySubmission;
  const canTakeQuiz = isStudent && paper.quizEnabled && !submission && paper.items.length > 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await paperService.submitQuiz(paper.id, answers);
      onSubmitted(result);
      notify('success', `Quiz submitted! Initial score: ${result.totalScore} / ${result.maxScore}`);
    } catch (err) {
      notifyError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card
      title={
        <div className="d-flex flex-wrap align-items-center gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onBack}>
            <i className="bi bi-arrow-left me-1" />
            Back
          </button>
          <span>{paper.title}</span>
          <Badge tone="blue">{paper.subjectName}</Badge>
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
            Print Question Paper
          </button>
          {paper.showAnswersToStudents && (
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => printQuestionPaper(paper, true, schoolName)}
            >
              <i className="bi bi-key me-1" />
              Print with Answers
            </button>
          )}
        </div>
      }
    >
      <div className="d-flex flex-wrap gap-3 small text-muted mb-3">
        <span>
          Class: <strong>{paper.className}</strong>
        </span>
        <span>
          Duration: <strong>{paper.durationMinutes} mins</strong>
        </span>
        <span>
          Total Marks: <strong>{paper.totalMarks}</strong>
        </span>
        <span>
          Questions: <strong>{paper.items.length}</strong>
        </span>
      </div>

      {paper.instructions && (
        <div className="alert alert-info py-2 small mb-3">
          <strong>Instructions:</strong> {paper.instructions}
        </div>
      )}

      {submission ? (
        <>
          <div className="alert alert-success d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <strong>Quiz Attempt Submitted</strong> ({submission.status.replace('_', ' ')}) on{' '}
              {new Date(submission.submittedAt).toLocaleString('en-IN')}
            </div>
            <div className="fs-5 fw-bold">
              Score: {submission.totalScore} / {submission.maxScore}
            </div>
          </div>

          <div className="d-flex flex-column gap-3">
            {submission.answers.map((ans, idx) => (
              <div key={ans.itemId} className="border rounded p-3 bg-light-subtle">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                  <div className="fw-semibold">
                    Q{idx + 1}. {ans.questionText}
                  </div>
                  <Badge tone={ans.isCorrect ? 'green' : ans.marksAwarded > 0 ? 'amber' : 'red'}>
                    {ans.marksAwarded} / {ans.maxMarks} marks
                  </Badge>
                </div>
                <div className="small mt-2">
                  <strong>Your Answer:</strong> {ans.studentAnswer || <em className="text-muted">Skipped</em>}
                </div>
                {ans.teacherFeedback && (
                  <div className="small text-primary mt-1">
                    <i className="bi bi-chat-left-text me-1" />
                    {ans.teacherFeedback}
                  </div>
                )}
                {ans.answerKey && (
                  <div className="small mt-2 p-2 rounded border bg-body">
                    <strong>Model Answer:</strong> {ans.answerKey}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : canTakeQuiz ? (
        <form onSubmit={handleSubmit}>
          <div className="d-flex flex-column gap-3 mb-3">
            {paper.items.map((item, idx) => (
              <div key={item.id} className="border rounded p-3 bg-light-subtle">
                <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                  <div className="fw-semibold">
                    Q{idx + 1}. {item.questionText}
                  </div>
                  <Badge tone="default">
                    {item.marks} {item.marks === 1 ? 'mark' : 'marks'}
                  </Badge>
                </div>

                {item.options && item.options.length > 0 ? (
                  <div className="d-flex flex-column gap-1">
                    {item.options.map((opt, oi) => (
                      <label key={`ans-${item.id}-${oi}`} className="form-check">
                        <input
                          type="radio"
                          className="form-check-input"
                          name={`q-${item.id}`}
                          value={opt}
                          checked={answers[item.id] === opt}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        />
                        <span className="form-check-label">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : item.questionType === 'FILL_BLANK' ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Type the missing word or phrase..."
                    value={answers[item.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                ) : (
                  <textarea
                    className="form-control form-control-sm"
                    rows={item.questionType === 'LONG_ANSWER' ? 4 : 2}
                    placeholder="Write your answer..."
                    value={answers[item.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="d-flex justify-content-between align-items-center">
            <span className="small text-muted">
              Answered {Object.values(answers).filter((v) => v.trim().length > 0).length} of {paper.items.length}{' '}
              questions
            </span>
            <Button type="submit" variant="primary" disabled={submitting}>
              <i className="bi bi-check2-circle me-1" />
              {submitting ? 'Submitting & Grading...' : 'Submit Interactive Quiz'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="d-flex flex-column gap-3">
          {paper.items.map((item, idx) => (
            <div key={item.id} className="border rounded p-3 bg-light-subtle">
              <div className="d-flex justify-content-between gap-2 mb-2">
                <div className="fw-semibold">
                  Q{idx + 1}. {item.questionText}
                </div>
                <Badge tone="default">
                  {item.marks} {item.marks === 1 ? 'mark' : 'marks'}
                </Badge>
              </div>
              {item.options && item.options.length > 0 && (
                <ol type="A" className="small mb-2 ps-4">
                  {item.options.map((opt, oi) => (
                    <li key={`ro-${oi}`}>{opt}</li>
                  ))}
                </ol>
              )}
              {paper.showAnswersToStudents && item.answerKey && (
                <div className="small p-2 rounded border bg-body">
                  <strong>Answer:</strong> {item.answerKey}
                  {item.explanation && <div className="text-muted mt-1">{item.explanation}</div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
