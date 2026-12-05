import type { BannerMessage } from '../../types/common';

interface AlertBannerProps {
  banner: BannerMessage | null;
}

export function AlertBanner({ banner }: AlertBannerProps) {
  if (!banner) return null;
  return (
    <div className={`alert ${banner.type === 'error' ? 'alert-danger' : 'alert-success'} d-flex align-items-center gap-2`} role="alert">
      <i className={`bi ${banner.type === 'error' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'}`} />
      <span>{banner.text}</span>
    </div>
  );
}
