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
  | 'fees'
  | 'library'
  | 'notices'
  | 'audit';

export interface AuthSession {
  idToken: string;
  tenantSlug: string;
}
