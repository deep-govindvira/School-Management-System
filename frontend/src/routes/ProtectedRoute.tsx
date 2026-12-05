import type { ReactNode } from 'react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Loader } from '../components/common/Loader';
import { LoginPage, useAuth } from '../features/auth';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

interface ProtectedRouteProps {
  requiredAnyPermissions?: string[];
  children: ReactNode;
}

export function ProtectedRoute({ requiredAnyPermissions, children }: ProtectedRouteProps) {
  const { session, me, authError, logout, hasPerm } = useAuth();
  const showShellLoader = useDelayedLoading(Boolean(session && !me && !authError), 2000);

  if (!session) {
    return <LoginPage />;
  }

  if (!me) {
    if (authError) {
      return (
        <div className="container min-vh-100 d-flex align-items-center justify-content-center py-4 bg-body-tertiary">
          <div className="row justify-content-center w-100">
            <div className="col-12 col-sm-9 col-md-6 col-lg-5">
              <Card>
                <div className="alert alert-danger">{authError}</div>
                <Button onClick={logout}>Back to Login</Button>
              </Card>
            </div>
          </div>
        </div>
      );
    }

    if (!showShellLoader) {
      return null;
    }

    return (
      <div className="container min-vh-100 d-flex align-items-center justify-content-center py-4 bg-body-tertiary">
        <div className="row justify-content-center w-100">
          <div className="col-12 col-sm-9 col-md-6 col-lg-5">
            <Card>
              <Loader loading delayMs={0} message="Loading tenant workspace..." />
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (requiredAnyPermissions && requiredAnyPermissions.length > 0) {
    const allowed = requiredAnyPermissions.some((perm) => hasPerm(perm));
    if (!allowed) {
      return (
        <div className="alert alert-danger">
          You do not have permission to view this module.
        </div>
      );
    }
  }

  return <>{children}</>;
}
