import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { TENANT_OPTIONS } from '../../../utils/constants';
import { getErrorMessage } from '../../../utils/validators';
import { DemoAccountsList } from '../components/DemoAccountsList';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';

interface SchoolOption {
  slug: string;
  name: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const [schools, setSchools] = useState<SchoolOption[]>([...TENANT_OPTIONS]);
  const [tenantSlug, setTenantSlug] = useState('nalanda');
  const [email, setEmail] = useState('principal@nalanda.edu.in');
  const [password, setPassword] = useState('Password123!');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void authService
      .listPublicTenants()
      .then((list) => {
        if (list.length > 0) {
          setSchools(list.map((t) => ({ slug: t.slug, name: t.name })));
        }
      })
      .catch(() => {
        // Fallback to default TENANT_OPTIONS while backend initializes
      });
  }, []);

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
    <div className="min-vh-100 bg-body-tertiary d-flex align-items-center py-4">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-12 col-sm-10 col-md-7 col-lg-5">
            <div className="card shadow rounded-4">
              <div className="card-body p-3 p-sm-4">
                <div className="d-flex align-items-center gap-3 mb-4">
                  <span className="badge text-bg-primary p-3 rounded-3 fs-5">
                    <i className="bi bi-mortarboard-fill" />
                  </span>
                  <div>
                    <h4 className="fw-bold mb-0">VidyaSetu School Portal</h4>
                    <p className="text-body-secondary small mb-0">Sign in to continue</p>
                  </div>
                </div>

                {error && (
                  <div className="alert alert-danger py-2 d-flex align-items-center gap-2" role="alert">
                    <i className="bi bi-exclamation-triangle-fill" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
                  <div>
                    <label className="form-label fw-semibold small mb-1">
                      <i className="bi bi-building me-1" /> Select School
                    </label>
                    <select className="form-select" value={tenantSlug} onChange={(e) => setTenantSlug(e.target.value)}>
                      {schools.map((t) => (
                        <option key={t.slug} value={t.slug}>
                          {t.name}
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
                        <i className="bi bi-envelope me-1" /> Email Address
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

                  <Button variant="primary" type="submit" disabled={loading} className="justify-content-center w-100 py-2">
                    <i className="bi bi-box-arrow-in-right" /> Sign In
                  </Button>

                  <Loader loading={loading} message="Signing you in..." />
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
        </div>
      </div>
    </div>
  );
}
