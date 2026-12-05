import { useState, type FormEvent } from 'react';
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
      <div className="card shadow border-0 rounded-4 login-card">
        <div className="card-body p-4">
          <h4 className="fw-bold mb-1">EduCloud School SaaS</h4>
          <p className="text-secondary small mb-3">Sign in to your school portal</p>

          {error && (
            <div className="alert alert-danger py-2 d-flex align-items-center gap-2" role="alert">
              <i className="bi bi-exclamation-triangle-fill" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
            <div>
              <label className="form-label fw-semibold small mb-1">
                <i className="bi bi-building me-1" /> School Tenant Slug
              </label>
              <select className="form-select" value={tenantSlug} onChange={(e) => setTenantSlug(e.target.value)}>
                {TENANT_OPTIONS.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              label={
                <>
                  <i className="bi bi-envelope me-1" /> Email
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
                  <i className="bi bi-lock me-1" /> Password
                </>
              }
            />

            <Button variant="primary" type="submit" disabled={loading} className="justify-content-center w-100">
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
    </div>
  );
}
