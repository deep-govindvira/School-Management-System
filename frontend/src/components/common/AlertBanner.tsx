import type { BannerMessage } from '../../types/common';

interface AlertBannerProps {
  banner: BannerMessage | null;
}

export function AlertBanner({ banner }: AlertBannerProps) {
  if (!banner) return null;
  return (
    <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
      {banner.text}
    </div>
  );
}
