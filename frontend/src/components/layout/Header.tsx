import { Badge } from '../common/Badge';
import type { AppTab } from '../../types/common';

interface HeaderProps {
  activeTab: AppTab;
  activeYearName?: string;
  enabledFeatures: string[];
}

export function Header({ activeTab, activeYearName, enabledFeatures }: HeaderProps) {
  return (
    <div className="topbar">
      <div>
        <h1 style={{ margin: 0, fontSize: '1.35rem', textTransform: 'capitalize' }}>
          {activeTab.replace('_', ' ')}
        </h1>
        <small style={{ color: 'var(--muted)' }}>
          Active Year: {activeYearName ?? 'N/A'}
        </small>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {enabledFeatures.map((f) => (
          <Badge key={f} tone="blue">{f}</Badge>
        ))}
      </div>
    </div>
  );
}
