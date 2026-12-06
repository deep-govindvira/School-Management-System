export type TicketCategory = 'FEES' | 'ACADEMIC' | 'LIBRARY' | 'FACILITY' | 'OTHER';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface SupportTicketSummary {
  id: string;
  createdByUserId: string;
  createdByName: string;
  createdByEmail: string;
  category: TicketCategory;
  subject: string;
  description: string;
  status: TicketStatus;
  resolutionNote: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface CreateTicketPayload {
  category: TicketCategory;
  subject: string;
  description: string;
}

export interface UpdateTicketStatusPayload {
  status: TicketStatus;
  resolutionNote: string | null;
}
