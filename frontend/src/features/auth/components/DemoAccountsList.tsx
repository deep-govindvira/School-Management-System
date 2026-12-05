import { Button } from '../../../components/common/Button';
import { DEMO_USERS } from '../../../utils/constants';

interface DemoAccountsListProps {
  onSelect: (slug: string, email: string) => void;
}

export function DemoAccountsList({ onSelect }: DemoAccountsListProps) {
  return (
    <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
      <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 8 }}>Quick-Fill Demo Users</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {DEMO_USERS.map((u) => (
          <Button key={u.email} type="button" size="sm" onClick={() => onSelect(u.slug, u.email)}>
            {u.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
