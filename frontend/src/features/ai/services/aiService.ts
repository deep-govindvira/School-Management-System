import { httpRequest } from '../../../services/api';
import type { AiStatusResponse, AskAiResponse, ChatTurn } from '../types';

export const aiService = {
  getStatus: () => httpRequest<AiStatusResponse>('/api/v1/ai/status'),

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
};
