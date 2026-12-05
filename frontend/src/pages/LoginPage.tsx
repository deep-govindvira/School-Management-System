import { useState } from 'react';
import { api, saveSession, type AuthSession } from '../api/client';
import { Building2, Lock, Mail } from 'lucide-react';

interface LoginPageProps {
  onSuccess: (session: AuthSession) => void;
}

const DEMO_USERS = [
  { label: 'Super Admin', slug: 'platform', email: 'superadmin@educloud.local' },
  { label: 'School Admin', slug: 'greenwood', email: 'admin@greenwood.edu' },
  { label: 'Principal', slug: 'greenwood', email: 'principal@greenwood.edu' },
  { label: 'Teacher', slug: 'greenwood', email: 'teacher@greenwood.edu' },
  { label: 'Accountant', slug: 'greenwood', email: 'accountant@greenwood.edu' },
  { label: 'Parent', slug: 'greenwood', email: 'parent@greenwood.edu' },
  { label: 'Student', slug: 'greenwood', email: 'student@greenwood.edu' },
  { label: 'Librarian', slug: 'greenwood', email: 'librarian@greenwood.edu' },
  { label: 'Riverside Principal', slug: 'riverside', email: 'principal@riverside.edu' },
];

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [tenantSlug, setTenantSlug] = useState('greenwood');
  const [email, setEmail] = useState('principal@greenwood.edu');
  const [password, setPassword] = useState('Password123!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(tenantSlug, email, password);
      const session: AuthSession = { idToken: res.idToken, tenantSlug: res.tenant.slug };
      saveSession(session);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
              <option value="greenwood">greenwood — Greenwood International Academy</option>
              <option value="riverside">riverside — Riverside Preparatory School</option>
              <option value="platform">platform — EduCloud Platform Control Plane</option>
            </select>
          </label>

          <label>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              <Mail size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Email
            </div>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>

          <label>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Password
            </div>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ justifyContent: 'center' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 8 }}>Quick-Fill Demo Users</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DEMO_USERS.map((u) => (
              <button
                key={u.email}
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setTenantSlug(u.slug);
                  setEmail(u.email);
                  setPassword('Password123!');
                }}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
