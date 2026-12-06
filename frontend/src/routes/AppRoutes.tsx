import { useEffect, useState } from 'react';
import { AlertBanner } from '../components/common/AlertBanner';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { AiAssistantPage } from '../features/ai';
import { AssignmentsPage } from '../features/assignments';
import { AttendancePage } from '../features/attendance';
import { AuditPage } from '../features/audit';
import { ChangePasswordModal, EditProfileModal, useAuth } from '../features/auth';
import { CatalogPage } from '../features/catalog';
import { ClassesPage } from '../features/classes';
import { DashboardPage } from '../features/dashboard';
import { EnrollmentsPage } from '../features/enrollments';
import { CalendarPage } from '../features/events';
import { ExamsPage } from '../features/exams';
import { FeesPage } from '../features/fees';
import { LeavesPage } from '../features/leaves';
import { LibraryPage } from '../features/library';
import { NoticesPage } from '../features/notices';
import { QuestionPapersPage } from '../features/papers';
import { PlatformPage } from '../features/platform';
import { RemarksPage } from '../features/remarks';
import { SchoolUsersPage } from '../features/schoolUsers';
import { TicketsPage } from '../features/tickets';
import { TimetablePage } from '../features/timetable';
import { useWorkspace } from '../store/workspaceStore';
import type { AppTab } from '../types/common';
import { ProtectedRoute } from './ProtectedRoute';

const VALID_TABS: AppTab[] = [
  'dashboard',
  'platform',
  'school_users',
  'classes',
  'enrollments',
  'timetable',
  'attendance',
  'leaves',
  'exams',
  'papers',
  'assignments',
  'remarks',
  'fees',
  'library',
  'catalog',
  'calendar',
  'notices',
  'tickets',
  'assistant',
  'audit',
];

function tabFromHash(): AppTab {
  const hash = window.location.hash.replace(/^#/, '') as AppTab;
  return VALID_TABS.includes(hash) ? hash : 'dashboard';
}

export function AppRoutes() {
  const { me, logout, hasRole } = useAuth();
  const { banner, clearBanner } = useWorkspace();
  const [activeTab, setActiveTab] = useState<AppTab>(() => tabFromHash());
  const [editProfileOpen, setEditProfileOpen] = useState(false);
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
    setEditProfileOpen(false);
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
              onEditProfile={() => setEditProfileOpen(true)}
              onChangePassword={() => setChangePassOpen(true)}
              onLogout={handleLogout}
            />

            <div className="col-12 col-lg-9 col-xl-10 d-flex flex-column min-vh-100">
              <Header
                activeTab={activeTab}
                tenantName={me.tenant.name}
                userId={me.userId}
                roles={me.roles}
                hasRole={hasRole}
                onSelectTab={selectTab}
              />

              <main className="flex-grow-1 p-3 p-md-4">
                <div className="container-xxl px-0">
                  <AlertBanner banner={banner} />

                  {activeTab === 'dashboard' && (
                    <DashboardPage
                      onNavigate={selectTab}
                      onEditProfile={() => setEditProfileOpen(true)}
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

                  {activeTab === 'enrollments' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <EnrollmentsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'timetable' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <TimetablePage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'attendance' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <AttendancePage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'leaves' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <LeavesPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'exams' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <ExamsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'papers' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <QuestionPapersPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'assignments' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <AssignmentsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'remarks' && (
                    <ProtectedRoute requiredAnyRoles={['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT', 'STUDENT']}>
                      <RemarksPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'fees' && (
                    <ProtectedRoute requiredAnyRoles={['ACCOUNTANT', 'PRINCIPAL', 'SCHOOL_ADMIN', 'PARENT', 'STUDENT']}>
                      <FeesPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'library' && (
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
                      <LibraryPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'catalog' && (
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
                      <CatalogPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'calendar' && (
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
                      <CalendarPage />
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

                  {activeTab === 'tickets' && (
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
                      <TicketsPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'assistant' && (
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
                      <AiAssistantPage />
                    </ProtectedRoute>
                  )}

                  {activeTab === 'audit' && (
                    <ProtectedRoute requiredAnyRoles={['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL']}>
                      <AuditPage />
                    </ProtectedRoute>
                  )}
                </div>
              </main>

              <Footer />
            </div>
          </div>

          <EditProfileModal open={editProfileOpen} onClose={() => setEditProfileOpen(false)} />
          <ChangePasswordModal open={changePassOpen} onClose={() => setChangePassOpen(false)} />
        </div>
      )}
    </ProtectedRoute>
  );
}
