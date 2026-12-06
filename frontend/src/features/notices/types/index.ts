export type NoticeAudience = 'ALL' | 'STAFF' | 'PARENTS_STUDENTS';

export interface NoticeSummary {
  id: string;
  title: string;
  body: string;
  audience: NoticeAudience;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoticePayload {
  title: string;
  body: string;
  audience: NoticeAudience;
}
