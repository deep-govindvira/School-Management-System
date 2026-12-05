import type { ReactNode } from 'react';
import { Button } from '../components/common/Button';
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
        <div className="card">
          {authError ? (
            <>
              <div className="alert alert-error">{authError}</div>
              <Button onClick={logout}>Back to Login</Button>
            </>
          ) : (
            <Loader message="Loading tenant workspace..." />
          )}
        </div>
      </div>
    );
  }

  if (requiredAnyPermissions && requiredAnyPermissions.length > 0) {
    const allowed = requiredAnyPermissions.some((perm) => hasPerm(perm));
    if (!allowed) {
      return (
        <div className="alert alert-error">
          You do not have permission to view this module.
        </div>
      );
    }
  }

  return <>{children}</>;
}
