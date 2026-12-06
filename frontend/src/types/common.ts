export type BannerType = 'success' | 'error';

export interface BannerMessage {
  type: BannerType;
  text: string;
}

export type AppTab =
  | 'dashboard'
  | 'platform'
  | 'school_users'
  | 'classes'
  | 'enrollments'
  | 'timetable'
  | 'attendance'
  | 'leaves'
  | 'exams'
  | 'assignments'
  | 'fees'
  | 'library'
  | 'calendar'
  | 'notices'
  | 'audit';

export interface AuthSession {
  idToken: string;
  refreshToken?: string;
  tenantSlug: string;
}
