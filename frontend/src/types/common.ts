export type BannerType = 'success' | 'error';

export interface BannerMessage {
  type: BannerType;
  text: string;
}

export type AppTab =
  | 'dashboard'
  | 'platform'
  | 'school_setup'
  | 'principal'
  | 'directory'
  | 'timetable'
  | 'attendance'
  | 'gradebook'
  | 'billing'
  | 'library'
  | 'comms';

export interface AuthSession {
  idToken: string;
  tenantSlug: string;
}
