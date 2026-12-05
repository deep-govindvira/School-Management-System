export type BannerType = 'success' | 'error';

export interface BannerMessage {
  type: BannerType;
  text: string;
}

export type AppTab = 'dashboard' | 'platform';

export interface AuthSession {
  idToken: string;
  tenantSlug: string;
}
