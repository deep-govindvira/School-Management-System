import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { ticketsService } from '../services/ticketsService';
import type { CreateTicketPayload, SupportTicketSummary, UpdateTicketStatusPayload } from '../types';

export function useTickets() {
  const { notify, notifyError } = useWorkspace();
  const [tickets, setTickets] = useState<SupportTicketSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ticketsService.list();
      setTickets(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createTicket = async (payload: CreateTicketPayload) => {
    const created = await ticketsService.create(payload);
    notify('success', `Submitted helpdesk ticket '${created.subject}'`);
    await load();
  };

  const updateTicketStatus = async (ticketId: string, payload: UpdateTicketStatusPayload) => {
    await ticketsService.updateStatus(ticketId, payload);
    notify('success', `Updated ticket status to ${payload.status}`);
    await load();
  };

  const deleteTicket = async (ticketId: string) => {
    await ticketsService.remove(ticketId);
    notify('success', 'Removed support ticket');
    await load();
  };

  return {
    tickets,
    loading,
    createTicket,
    updateTicketStatus,
    deleteTicket,
  };
}
