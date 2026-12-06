import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { eventsService } from '../services/eventsService';
import type { CreateSchoolEventPayload, SchoolEventSummary } from '../types';

export function useEvents() {
  const { notify, notifyError } = useWorkspace();
  const [events, setEvents] = useState<SchoolEventSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await eventsService.list();
      setEvents(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createEvent = async (payload: CreateSchoolEventPayload) => {
    const created = await eventsService.create(payload);
    notify('success', `Added ${created.category}: '${created.title}' (${created.eventDate})`);
    await load();
  };

  const deleteEvent = async (eventId: string, title: string) => {
    await eventsService.remove(eventId);
    notify('success', `Removed event '${title}'`);
    await load();
  };

  return {
    events,
    loading,
    createEvent,
    deleteEvent,
  };
}
