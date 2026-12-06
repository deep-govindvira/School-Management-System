import { useEffect, useState } from 'react';
import { AlertBanner } from '../components/common/AlertBanner';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { ChangePasswordModal, useAuth } from '../features/auth';
import { ClassesPage } from '../features/classes';
import { DashboardPage } from '../features/dashboard';
import { NoticesPage } from '../features/notices';
import { PlatformPage } from '../features/platform';
import { SchoolUsersPage } from '../features/schoolUsers';
import { useWorkspace } from '../store/workspaceStore';
import type { AppTab } from '../types/common';
import { ProtectedRoute } from './ProtectedRoute';

const VALID_TABS: AppTab[] = ['dashboard', 'platform', 'school_users', 'classes', 'notices'];

function tabFromHash(): AppTab {
  const hash = window.location.hash.replace(/^#/, '') as AppTab;
  return VALID_TABS.includes(hash) ? hash : 'dashboard';
}

export function AppRoutes() {
  const { me, logout, hasRole } = useAuth();
  const { banner, clearBanner } = useWorkspace();
  const [activeTab, setActiveTab] = useState<AppTab>(() => tabFromHash());
  const [changePassOpen, setChangePassOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => setActiveTab(tabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const selectTab = (tab: AppTab) => {
    clearBanner();
    setActiveTab(tab);
    window.location.hash = tab;
  };

  const handleLogout = () => {
    clearBanner();
    setChangePassOpen(false);
    setActiveTab('dashboard');
    logout();
  };

  return (
    <ProtectedRoute>
      {me && (
        <div className="container-fluid bg-body-tertiary min-vh-100 px-0">
          <div className="row g-0 min-vh-100">
            <Sidebar
              me={me}
              activeTab={activeTab}
              hasRole={hasRole}
              onSelectTab={selectTab}
              onChangePassword={() => setChangePassOpen(true)}
              onLogout={handleLogout}
            />

            <div className="col-12 col-lg-9 col-xl-10 d-flex flex-column min-vh-100">
              <Header
                activeTab={activeTab}
                tenantName={me.tenant.name}
                roles={me.roles}
              />

              <main className="flex-grow-1 p-3 p-md-4">
                <div className="container-xxl px-0">
                  <AlertBanner banner={banner} />

                  {activeTab === 'dashboard' && (
                    <DashboardPage
                      onNavigate={selectTab}
                      onChangePassword={() => setChangePassOpen(true)}
                    />
                  )}

                  {activeTab === 'platform' && (
                    <ProtectedRoute requiredAnyRoles={['SUPER_ADMIN']}>
                      <PlatformPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'school_users' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN']}>
                      <SchoolUsersPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'classes' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER']}>
                      <ClassesPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'notices' && (
                    <ProtectedRoute
                      requiredAnyRoles={[
                        'SCHOOL_ADMIN',
                        'PRINCIPAL',
                        'TEACHER',
                        'ACCOUNTANT',
                        'LIBRARIAN',
                        'PARENT',
                        'STUDENT',
                      ]}
                    >
                      <NoticesPage />
                    </ProtectedRoute>
                  )}
                </div>
              </main>

              <Footer />
            </div>
          </div>

          <ChangePasswordModal open={changePassOpen} onClose={() => setChangePassOpen(false)} />
        </div>
      )}
    </ProtectedRoute>
  );
}
