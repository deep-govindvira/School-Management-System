import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import type { TenantSummary } from '../../auth/types';

interface TenantsTableProps {
  tenants: TenantSummary[];
  onSwitchPlan: (tenant: TenantSummary) => Promise<void>;
  onToggleStatus: (tenant: TenantSummary) => Promise<void>;
}

export function TenantsTable({ tenants, onSwitchPlan, onToggleStatus }: TenantsTableProps) {
  return (
    <Card title="Schools & Subscriptions">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Slug</th>
              <th>School Name</th>
              <th>Plan</th>
              <th>Max Students</th>
              <th>Subscription</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.slug}</strong></td>
                <td>{t.name}</td>
                <td><Badge tone="blue">{t.subscriptionPlan}</Badge></td>
                <td>{t.maxStudents}</td>
                <td>
                  <Badge tone={t.subscriptionStatus === 'ACTIVE' ? 'green' : 'red'}>
                    {t.subscriptionStatus}
                  </Badge>
                </td>
                <td>
                  <div className="d-flex gap-2">
                    <Button size="sm" onClick={() => void onSwitchPlan(t)}>
                      Switch Plan
                    </Button>
                    <Button size="sm" onClick={() => void onToggleStatus(t)}>
                      {t.subscriptionStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
