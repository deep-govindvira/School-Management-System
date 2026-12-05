import { useState, type FormEvent } from 'react';
import { Building2, Lock, Mail } from 'lucide-react';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { TENANT_OPTIONS } from '../../../utils/constants';
import { getErrorMessage } from '../../../utils/validators';
import { DemoAccountsList } from '../components/DemoAccountsList';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { login } = useAuth();
  const [tenantSlug, setTenantSlug] = useState('greenwood');
  const [email, setEmail] = useState('principal@greenwood.edu');
  const [password, setPassword] = useState('Password123!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(tenantSlug, email, password);
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <h1 style={{ margin: '0 0 6px', fontSize: '1.4rem' }}>EduCloud School SaaS</h1>
        <p style={{ margin: '0 0 20px', color: 'var(--muted)', fontSize: '0.88rem' }}>
          Sign in to your school portal
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              <Building2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              School Tenant Slug
            </div>
            <select value={tenantSlug} onChange={(e) => setTenantSlug(e.target.value)}>
              {TENANT_OPTIONS.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            label={
              <>
                <Mail size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Email
              </>
            }
          />

          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            label={
              <>
                <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Password
              </>
            }
          />

          <Button variant="primary" type="submit" disabled={loading} style={{ justifyContent: 'center' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <DemoAccountsList
          onSelect={(slug, demoEmail) => {
            setTenantSlug(slug);
            setEmail(demoEmail);
            setPassword('Password123!');
          }}
        />
      </div>
    </div>
  );
}
