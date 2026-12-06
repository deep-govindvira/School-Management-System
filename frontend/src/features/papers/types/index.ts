export type QuestionType = 'MCQ' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER' | 'LONG_ANSWER';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export interface ClassOption {
  id: string;
  label: string;
}

export interface PaperSummary {
  id: string;
  classId: string;
  className: string;
  subjectName: string;
  title: string;
  instructions: string | null;
  sourceFileName: string | null;
  durationMinutes: number;
  totalMarks: number;
  status: 'DRAFT' | 'PUBLISHED';
  quizEnabled: boolean;
  showAnswersToStudents: boolean;
  itemCount: number;
  approvedCount: number;
  submissionCount: number;
  mySubmissionId: string | null;
  myScore: number | null;
  myMaxScore: number | null;
  mySubmissionStatus: string | null;
  createdByName: string;
  publishedAt: string | null;
  createdAt: string;
}

export interface PapersOverview {
  geminiConfigured: boolean;
  classes: ClassOption[];
  papers: PaperSummary[];
}

export interface PaperItemDto {
  id: string;
  sortOrder: number;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  marks: number;
  questionText: string;
  options: string[];
  answerKey: string | null;
  explanation: string | null;
  approved: boolean;
}

export interface SubmissionAnswerDto {
  itemId: string;
  questionText: string;
  questionType: string;
  maxMarks: number;
  studentAnswer: string | null;
  marksAwarded: number;
  isCorrect: boolean | null;
  teacherFeedback: string | null;
  answerKey: string | null;
}

export interface SubmissionDetail {
  id: string;
  paperId: string;
  enrollmentId: string;
  studentName: string | null;
  rollNumber: string | null;
  totalScore: number;
  maxScore: number;
  status: 'AUTO_GRADED' | 'REVIEWED';
  submittedAt: string;
  gradedAt: string | null;
  answers: SubmissionAnswerDto[];
}

export interface PaperDetail {
  id: string;
  classId: string;
  className: string;
  subjectName: string;
  title: string;
  instructions: string | null;
  sourceFileName: string | null;
  durationMinutes: number;
  totalMarks: number;
  status: 'DRAFT' | 'PUBLISHED';
  quizEnabled: boolean;
  showAnswersToStudents: boolean;
  items: PaperItemDto[];
  mySubmission: SubmissionDetail | null;
}

export interface UpsertItemPayload {
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  marks: number;
  questionText: string;
  options: string[];
  answerKey: string;
  explanation?: string | null;
  sortOrder?: number;
  approved?: boolean;
}

export interface GeneratePaperForm {
  classId: string;
  subjectName: string;
  title?: string;
  instructions?: string;
  questionCount: number;
  questionTypes: string;
  difficulty: string;
  durationMinutes: number;
  focusPrompt?: string;
  file: File;
}
