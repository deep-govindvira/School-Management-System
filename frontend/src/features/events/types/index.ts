export type EventCategory = 'HOLIDAY' | 'EXAM' | 'PTM' | 'EVENT';

export interface SchoolEventSummary {
  id: string;
  title: string;
  eventDate: string;
  category: EventCategory;
  description: string | null;
}

export interface CreateSchoolEventPayload {
  title: string;
  eventDate: string;
  category: EventCategory;
  description: string | null;
}
