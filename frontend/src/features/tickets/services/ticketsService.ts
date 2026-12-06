import { httpRequest } from '../../../services/api';
import type { CreateTicketPayload, SupportTicketSummary, UpdateTicketStatusPayload } from '../types';

export const ticketsService = {
  list: () => httpRequest<SupportTicketSummary[]>('/api/v1/school/tickets'),

  create: (payload: CreateTicketPayload) =>
    httpRequest<SupportTicketSummary>('/api/v1/school/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStatus: (ticketId: string, payload: UpdateTicketStatusPayload) =>
    httpRequest<SupportTicketSummary>(`/api/v1/school/tickets/${ticketId}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  remove: (ticketId: string) =>
    httpRequest<void>(`/api/v1/school/tickets/${ticketId}`, {
      method: 'DELETE',
    }),
};
