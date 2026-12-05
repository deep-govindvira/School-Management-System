import type { ReactNode } from 'react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Loader } from '../components/common/Loader';
import { LoginPage, useAuth } from '../features/auth';

interface ProtectedRouteProps {
  requiredAnyPermissions?: string[];
  children: ReactNode;
}

export function ProtectedRoute({ requiredAnyPermissions, children }: ProtectedRouteProps) {
  const { session, me, authError, logout, hasPerm } = useAuth();

  if (!session) {
    return <LoginPage />;
  }

  if (!me) {
    return (
      <div className="login-shell">
        <div style={{ maxWidth: 420, width: '100%' }}>
          <Card>
            {authError ? (
              <>
                <div className="alert alert-danger">{authError}</div>
                <Button onClick={logout}>Back to Login</Button>
              </>
            ) : (
              <Loader message="Loading tenant workspace..." />
            )}
          </Card>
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
