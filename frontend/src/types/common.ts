export type BannerType = 'success' | 'error';

export interface BannerMessage {
  type: BannerType;
  text: string;
}

export type AppTab = 'dashboard' | 'platform' | 'school_users';

export interface AuthSession {
  idToken: string;
  tenantSlug: string;
}
