import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { useWorkspace } from '../../../store/workspaceStore';
import { TenantsTable } from '../components/TenantsTable';
import { usePlatform } from '../hooks/usePlatform';

export function PlatformPage() {
  const { notifyError } = useWorkspace();
  const {
    tenants,
    configs,
    adminTenantId,
    setAdminTenantId,
    createTenant,
    togglePlan,
    toggleStatus,
    provisionAdmin,
    saveConfig,
  } = usePlatform();

  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPass, setAdminPass] = useState('Password123!');
  const [cfgKey, setCfgKey] = useState('library_daily_fine_minor');
  const [cfgVal, setCfgVal] = useState('100');

  async function handleCreateTenant(e: FormEvent) {
    e.preventDefault();
    try {
      await createTenant(slug, name);
      setSlug('');
      setName('');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleProvisionAdmin(e: FormEvent) {
    e.preventDefault();
    try {
      await provisionAdmin(adminEmail, adminName, adminPass);
      setAdminEmail('');
      setAdminName('');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    try {
      await saveConfig(cfgKey, cfgVal);
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <Card title="Create School Tenant">
        <form onSubmit={handleCreateTenant}>
          <div className="form-grid">
            <Input placeholder="Slug (e.g. vidyamandir)" value={slug} onChange={(e) => setSlug(e.target.value)} required />
            <Input placeholder="School Name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <Button variant="primary" type="submit">Create School</Button>
        </form>
      </Card>

      <TenantsTable
        tenants={tenants}
        onSwitchPlan={(t) => togglePlan(t).catch(notifyError)}
        onToggleStatus={(t) => toggleStatus(t).catch(notifyError)}
      />

      <Card title="Provision School Admin">
        <form onSubmit={handleProvisionAdmin}>
          <div className="form-grid">
            <select className="form-select" value={adminTenantId} onChange={(e) => setAdminTenantId(e.target.value)}>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.slug})
                </option>
              ))}
            </select>
            <Input type="email" placeholder="Admin Email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
            <Input placeholder="Full Name" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
            <Input type="password" placeholder="Password" value={adminPass} onChange={(e) => setAdminPass(e.target.value)} required />
          </div>
          <Button variant="primary" type="submit">Create School Admin</Button>
        </form>
      </Card>

      <Card title="Platform Configuration">
        <form onSubmit={handleSaveConfig} className="mb-3">
          <div className="form-grid">
            <Input placeholder="Config Key" value={cfgKey} onChange={(e) => setCfgKey(e.target.value)} required />
            <Input placeholder="Config Value" value={cfgVal} onChange={(e) => setCfgVal(e.target.value)} required />
          </div>
          <Button size="sm" variant="primary" type="submit">Save Setting</Button>
        </form>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Key</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((c) => (
                <tr key={c.key}>
                  <td><strong>{c.key}</strong></td>
                  <td>{c.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
