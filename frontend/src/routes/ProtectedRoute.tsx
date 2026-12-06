import type { ReactNode } from 'react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Loader } from '../components/common/Loader';
import { LoginPage, useAuth } from '../features/auth';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

interface ProtectedRouteProps {
  requiredAnyRoles?: string[];
  children: ReactNode;
}

export function ProtectedRoute({ requiredAnyRoles, children }: ProtectedRouteProps) {
  const { session, me, authError, logout, hasRole } = useAuth();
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
                <div className="alert alert-danger d-flex align-items-center gap-2">
                  <i className="bi bi-exclamation-triangle-fill" />
                  <span>{authError}</span>
                </div>
                <Button onClick={logout}>
                  <i className="bi bi-arrow-left" /> Back to Login
                </Button>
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
              <Loader loading delayMs={0} message="Signing into portal..." />
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (requiredAnyRoles && requiredAnyRoles.length > 0) {
    const allowed = requiredAnyRoles.some((role) => hasRole(role));
    if (!allowed) {
      return (
        <div className="alert alert-danger d-flex align-items-center gap-2">
          <i className="bi bi-shield-lock-fill" />
          <span>You do not have the required role to view this page.</span>
        </div>
      );
    }
  }

  return <>{children}</>;
}
