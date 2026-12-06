import { httpRequest } from '../../../services/api';
import type {
  AskAiResponse,
  ChatTurn,
  KnowledgeChunkSummary,
  KnowledgeOverview,
  ReindexResult,
} from '../types';

export const aiService = {
  ask: (question: string, history: ChatTurn[]) =>
    httpRequest<AskAiResponse>('/api/v1/ai/ask', {
      method: 'POST',
      body: JSON.stringify({ question, history }),
    }),

  draftRemark: (enrollmentId: string, category: string, hints?: string) =>
    httpRequest<{ draft: string }>('/api/v1/ai/draft-remark', {
      method: 'POST',
      body: JSON.stringify({ enrollmentId, category, hints: hints || null }),
    }),

  draftAssignment: (subjectName: string, topic: string, className?: string) =>
    httpRequest<{ title: string; description: string }>('/api/v1/ai/draft-assignment', {
      method: 'POST',
      body: JSON.stringify({ subjectName, topic, className: className || null }),
    }),

  draftTicketReply: (ticketId: string) =>
    httpRequest<{ draft: string }>('/api/v1/ai/draft-ticket-reply', {
      method: 'POST',
      body: JSON.stringify({ ticketId }),
    }),

  getKnowledgeOverview: () => httpRequest<KnowledgeOverview>('/api/v1/ai/knowledge'),

  addKnowledgeDoc: (title: string, content: string) =>
    httpRequest<KnowledgeChunkSummary>('/api/v1/ai/knowledge', {
      method: 'POST',
      body: JSON.stringify({ title, content, classId: null }),
    }),

  deleteKnowledgeDoc: (chunkId: string) =>
    httpRequest<void>(`/api/v1/ai/knowledge/${chunkId}`, {
      method: 'DELETE',
    }),

  reindexKnowledge: (forceAll = false) =>
    httpRequest<ReindexResult>('/api/v1/ai/knowledge/reindex', {
      method: 'POST',
      body: JSON.stringify({ forceAll }),
    }),

  semanticLibrarySearch: (q: string) =>
    httpRequest<string[]>(`/api/v1/ai/library-search?q=${encodeURIComponent(q)}`),
};
