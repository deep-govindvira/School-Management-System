import { Button } from '../../../components/common/Button';
import { DEMO_USERS } from '../../../utils/constants';

interface DemoAccountsListProps {
  onSelect: (slug: string, email: string) => void;
}

export function DemoAccountsList({ onSelect }: DemoAccountsListProps) {
  return (
    <div className="mt-4 pt-3 border-top">
      <div className="small text-body-secondary mb-2">
        <i className="bi bi-lightning-charge-fill text-primary me-1" />
        Quick Demo Login (pick a role to auto-fill):
      </div>
      <div className="d-flex flex-wrap gap-2">
        {DEMO_USERS.map((u) => (
          <Button key={u.email} type="button" size="sm" onClick={() => onSelect(u.slug, u.email)}>
            <i className={`bi ${u.icon}`} />
            <span>{u.label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
