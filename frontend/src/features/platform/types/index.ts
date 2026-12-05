export interface PlatformConfigDto {
  key: string;
  value: string;
}

export interface UserSummaryDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: string;
  roles: string;
}

export interface CampusDto {
  id: string;
  code: string;
  name: string;
  address: string | null;
  timezone: string;
  isActive: boolean;
}
