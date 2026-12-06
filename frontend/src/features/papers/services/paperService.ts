import { httpRequest } from '../../../services/api';
import type {
  GeneratePaperForm,
  PaperDetail,
  PapersOverview,
  SubmissionDetail,
  UpsertItemPayload,
} from '../types';

export const paperService = {
  list(classId?: string): Promise<PapersOverview> {
    const query = classId ? `?classId=${encodeURIComponent(classId)}` : '';
    return httpRequest<PapersOverview>(`/api/v1/school/question-papers${query}`);
  },

  getDetail(paperId: string): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}`);
  },

  generateFromUpload(form: GeneratePaperForm): Promise<PaperDetail> {
    const fd = new FormData();
    fd.append('classId', form.classId);
    fd.append('subjectName', form.subjectName);
    if (form.title?.trim()) fd.append('title', form.title.trim());
    if (form.instructions?.trim()) fd.append('instructions', form.instructions.trim());
    fd.append('questionCount', String(form.questionCount));
    fd.append('questionTypes', form.questionTypes);
    fd.append('difficulty', form.difficulty);
    fd.append('durationMinutes', String(form.durationMinutes));
    if (form.focusPrompt?.trim()) fd.append('focusPrompt', form.focusPrompt.trim());
    fd.append('file', form.file);

    return httpRequest<PaperDetail>('/api/v1/school/question-papers/generate', {
      method: 'POST',
      body: fd,
    });
  },

  createManual(payload: {
    classId: string;
    subjectName: string;
    title: string;
    instructions?: string;
    durationMinutes?: number;
  }): Promise<PaperDetail> {
    return httpRequest<PaperDetail>('/api/v1/school/question-papers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePaper(
    paperId: string,
    payload: {
      title?: string;
      subjectName?: string;
      instructions?: string;
      durationMinutes?: number;
      quizEnabled?: boolean;
      showAnswersToStudents?: boolean;
    },
  ): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  publishPaper(paperId: string, publish: boolean): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}/publish?publish=${publish}`, {
      method: 'POST',
    });
  },

  deletePaper(paperId: string): Promise<void> {
    return httpRequest<void>(`/api/v1/school/question-papers/${paperId}`, { method: 'DELETE' });
  },

  addItem(paperId: string, payload: UpsertItemPayload): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateItem(paperId: string, itemId: string, payload: UpsertItemPayload): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  approveAll(paperId: string, approved: boolean): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}/approve-all?approved=${approved}`, {
      method: 'POST',
    });
  },

  deleteItem(paperId: string, itemId: string): Promise<PaperDetail> {
    return httpRequest<PaperDetail>(`/api/v1/school/question-papers/${paperId}/items/${itemId}`, {
      method: 'DELETE',
    });
  },

  submitQuiz(paperId: string, answers: Record<string, string>): Promise<SubmissionDetail> {
    return httpRequest<SubmissionDetail>(`/api/v1/school/question-papers/${paperId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
  },

  listSubmissions(paperId: string): Promise<SubmissionDetail[]> {
    return httpRequest<SubmissionDetail[]>(`/api/v1/school/question-papers/${paperId}/submissions`);
  },

  gradeSubmission(
    submissionId: string,
    grades: { itemId: string; marksAwarded: number; teacherFeedback: string }[],
  ): Promise<SubmissionDetail> {
    return httpRequest<SubmissionDetail>(`/api/v1/school/question-papers/submissions/${submissionId}/grade`, {
      method: 'PUT',
      body: JSON.stringify({ grades }),
    });
  },
};
