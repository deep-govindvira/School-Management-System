import { useEffect, useState } from 'react';
import { AlertBanner } from '../components/common/AlertBanner';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { SchoolSetupPage, TimetableHomeworkPage } from '../features/academic';
import { AttendancePage, PrincipalApprovalsPage } from '../features/attendance';
import { useAuth } from '../features/auth';
import { BillingPage } from '../features/billing';
import { CommsPage } from '../features/comms';
import { DashboardPage } from '../features/dashboard';
import { GradebookPage } from '../features/gradebook';
import { LibraryPage } from '../features/library';
import { PlatformPage } from '../features/platform';
import { StudentsPage } from '../features/students';
import { useWorkspace } from '../store/workspaceStore';
import type { AppTab } from '../types/common';
import { ProtectedRoute } from './ProtectedRoute';

const VALID_TABS: AppTab[] = [
  'dashboard',
  'platform',
  'school_setup',
  'principal',
  'directory',
  'timetable',
  'attendance',
  'gradebook',
  'billing',
  'library',
  'comms',
];

function readTabFromHash(): AppTab {
  const hash = window.location.hash.replace(/^#\/?/, '') as AppTab;
  return VALID_TABS.includes(hash) ? hash : 'dashboard';
}

export function AppRoutes() {
  const { me, logout, hasPerm } = useAuth();
  const { years, banner, clearBanner } = useWorkspace();
  const [activeTab, setActiveTab] = useState<AppTab>(() => readTabFromHash());

  useEffect(() => {
    const onHashChange = () => setActiveTab(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function selectTab(nextTab: AppTab) {
    setActiveTab(nextTab);
    clearBanner();
    window.location.hash = nextTab;
  }

  return (
    <ProtectedRoute>
      {me && (
        <div className="container-fluid p-0 min-vh-100 bg-body-tertiary">
          <div className="row g-0 min-vh-100">
            <Sidebar
              me={me}
              activeTab={activeTab}
              hasPerm={hasPerm}
              onSelectTab={selectTab}
              onLogout={logout}
            />

            <div className="col-12 col-lg-9 col-xl-10 d-flex flex-column min-vh-100">
              <Header
                activeTab={activeTab}
                activeYearName={years[0]?.name}
                roles={me.roles}
              />

              <main className="flex-grow-1 p-3 p-md-4">
                <div className="container-xxl px-0">
                  <AlertBanner banner={banner} />

                  {activeTab === 'dashboard' && <DashboardPage onNavigate={selectTab} />}

                  {activeTab === 'platform' && (
                    <ProtectedRoute requiredAnyPermissions={['PLATFORM_ADMIN']}>
                      <PlatformPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'school_setup' && (
                    <ProtectedRoute requiredAnyPermissions={['SCHOOL_SETUP_MANAGE']}>
                      <SchoolSetupPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'principal' && (
                    <ProtectedRoute requiredAnyPermissions={['APPROVALS_MANAGE', 'SCHOOL_REPORTS_READ']}>
                      <PrincipalApprovalsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'directory' && (
                    <ProtectedRoute requiredAnyPermissions={['STUDENT_READ']}>
                      <StudentsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'timetable' && (
                    <ProtectedRoute requiredAnyPermissions={['TIMETABLE_READ', 'HOMEWORK_READ']}>
                      <TimetableHomeworkPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'attendance' && (
                    <ProtectedRoute requiredAnyPermissions={['ATTENDANCE_READ']}>
                      <AttendancePage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'gradebook' && (
                    <ProtectedRoute requiredAnyPermissions={['GRADEBOOK_READ']}>
                      <GradebookPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'billing' && (
                    <ProtectedRoute requiredAnyPermissions={['BILLING_MANAGE', 'BILLING_PAY', 'FINANCIAL_REPORTS_READ']}>
                      <BillingPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'library' && (
                    <ProtectedRoute requiredAnyPermissions={['LIBRARY_READ']}>
                      <LibraryPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'comms' && <CommsPage />}
                </div>
              </main>
              <Footer />
            </div>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}
