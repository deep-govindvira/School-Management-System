import { useEffect, useState } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { httpRequest } from '../../../services/api';
import type { AppTab } from '../../../types/common';
import { ROLE_ICONS } from '../../../utils/constants';
import { useAuth } from '../../auth';

interface SchoolDashboardSummary {
  unlinkedStudentsCount: number;
  pendingFeeBillsCount: number;
  overdueFeeBillsCount: number;
  pendingFeeAmountMinor: number;
  activeLibraryLoansCount: number;
  overdueLibraryLoansCount: number;
  attendancePct: number | null;
  lowAttendanceAlert: boolean;
  upcomingAssignmentsCount: number;
  pendingLeaveRequestsCount: number;
  upcomingEventsCount: number;
}

const INR_FMT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

interface DashboardPageProps {
  onNavigate?: (tab: AppTab) => void;
  onEditProfile?: () => void;
  onChangePassword?: () => void;
}

export function DashboardPage({ onNavigate, onEditProfile, onChangePassword }: DashboardPageProps) {
  const { me, hasRole } = useAuth();
  const [summary, setSummary] = useState<SchoolDashboardSummary | null>(null);

  const isSuperAdmin = hasRole('SUPER_ADMIN');
  const userId = me?.userId ?? '';

  useEffect(() => {
    if (!userId || isSuperAdmin) {
      setSummary(null);
      return;
    }
    let active = true;
    httpRequest<SchoolDashboardSummary>('/api/v1/school/dashboard-summary')
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        // Ignore silent KPI fetch error; core dashboard remains functional
      });
    return () => {
      active = false;
    };
  }, [userId, isSuperAdmin]);

  if (!me) return null;

  const isLeader = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');
  const isAcademic = isLeader || hasRole('TEACHER') || hasRole('PARENT') || hasRole('STUDENT');
  const isFinance = isLeader || hasRole('ACCOUNTANT') || hasRole('PARENT') || hasRole('STUDENT');

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-3 rounded-3 fs-4">
              <i className="bi bi-person-badge-fill" />
            </span>
            <div>
              <h4 className="mb-1">Welcome, {me.fullName}</h4>
              <p className="text-body-secondary mb-0">
                <i className="bi bi-building me-1" />
                <strong>{me.tenant.name}</strong> &middot;{' '}
                <i className="bi bi-envelope me-1" />
                {me.email}
              </p>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {onNavigate && hasRole('SUPER_ADMIN') && (
              <button
                type="button"
                className="btn btn-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('platform')}
              >
                <i className="bi bi-building-gear" />
                <span>Schools &amp; Admins</span>
              </button>
            )}
            {onNavigate && hasRole('SCHOOL_ADMIN') && (
              <button
                type="button"
                className="btn btn-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('school_users')}
              >
                <i className="bi bi-people-fill" />
                <span>School Users</span>
              </button>
            )}
            {onNavigate && (hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER')) && (
              <button
                type="button"
                className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('classes')}
              >
                <i className="bi bi-easel2-fill" />
                <span>Classes &amp; Teachers</span>
              </button>
            )}
            {onNavigate &&
              (hasRole('SCHOOL_ADMIN') ||
                hasRole('PRINCIPAL') ||
                hasRole('TEACHER') ||
                hasRole('PARENT') ||
                hasRole('STUDENT')) && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('attendance')}
                  >
                    <i className="bi bi-calendar2-check-fill" />
                    <span>Attendance</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('timetable')}
                  >
                    <i className="bi bi-calendar-week-fill" />
                    <span>Timetable</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('exams')}
                  >
                    <i className="bi bi-award-fill" />
                    <span>Marks &amp; Report Cards</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('papers')}
                  >
                    <i className="bi bi-file-earmark-text-fill" />
                    <span>Question Papers</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('assignments')}
                  >
                    <i className="bi bi-journal-text" />
                    <span>Homework</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('leaves')}
                  >
                    <i className="bi bi-envelope-paper-fill" />
                    <span>Leave Requests</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('remarks')}
                  >
                    <i className="bi bi-chat-square-text-fill" />
                    <span>Remarks &amp; PTM</span>
                  </button>
                </>
              )}
            {onNavigate &&
              (hasRole('ACCOUNTANT') ||
                hasRole('PRINCIPAL') ||
                hasRole('SCHOOL_ADMIN') ||
                hasRole('PARENT') ||
                hasRole('STUDENT')) && (
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('fees')}
                >
                  <i className="bi bi-currency-rupee" />
                  <span>Fee Ledger</span>
                </button>
              )}
            {onNavigate && !hasRole('SUPER_ADMIN') && (
              <>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('library')}
                >
                  <i className="bi bi-book-fill" />
                  <span>Library</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('calendar')}
                >
                  <i className="bi bi-calendar-event-fill" />
                  <span>Calendar</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('notices')}
                >
                  <i className="bi bi-megaphone-fill" />
                  <span>Notice Board</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('tickets')}
                >
                  <i className="bi bi-life-preserver" />
                  <span>Helpdesk</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('assistant')}
                >
                  <i className="bi bi-stars" />
                  <span>Ask AI</span>
                </button>
              </>
            )}
            {onNavigate && (hasRole('SUPER_ADMIN') || hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL')) && (
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('audit')}
              >
                <i className="bi bi-clock-history" />
                <span>Activity Log</span>
              </button>
            )}
            {onEditProfile && (
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                onClick={onEditProfile}
              >
                <i className="bi bi-person-lines-fill" />
                <span>Edit Profile</span>
              </button>
            )}
            {onChangePassword && (
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                onClick={onChangePassword}
              >
                <i className="bi bi-key" />
                <span>Change Password</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {!isSuperAdmin && summary && (
        <div className="row g-3 mb-4">
          {isFinance && (
            <div className="col-sm-6 col-xl-3">
              <div className="card shadow-sm h-100">
                <div className="card-body d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="text-muted small">Pending Fee Dues</span>
                      {summary.overdueFeeBillsCount > 0 ? (
                        <Badge tone="red">{summary.overdueFeeBillsCount} Overdue</Badge>
                      ) : (
                        <Badge tone="green">On Time</Badge>
                      )}
                    </div>
                    <div className="fs-4 fw-bold">{INR_FMT.format(summary.pendingFeeAmountMinor / 100)}</div>
                    <div className="small text-muted">{summary.pendingFeeBillsCount} pending bills</div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                      onClick={() => onNavigate('fees')}
                    >
                      View Fee Ledger
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="col-sm-6 col-xl-3">
            <div className="card shadow-sm h-100">
              <div className="card-body d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-muted small">Library Loans</span>
                    {summary.overdueLibraryLoansCount > 0 ? (
                      <Badge tone="red">{summary.overdueLibraryLoansCount} Overdue</Badge>
                    ) : (
                      <Badge tone="blue">{summary.activeLibraryLoansCount} Active</Badge>
                    )}
                  </div>
                  <div className="fs-4 fw-bold">{summary.activeLibraryLoansCount}</div>
                  <div className="small text-muted">Currently issued books</div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                    onClick={() => onNavigate('library')}
                  >
                    Open Library
                  </button>
                )}
              </div>
            </div>
          </div>

          {isAcademic && (
            <>
              <div className="col-sm-6 col-xl-3">
                <div className="card shadow-sm h-100">
                  <div className="card-body d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="text-muted small">Homework Due</span>
                        <Badge tone="blue">Upcoming</Badge>
                      </div>
                      <div className="fs-4 fw-bold">{summary.upcomingAssignmentsCount}</div>
                      <div className="small text-muted">Active upcoming assignments</div>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                        onClick={() => onNavigate('assignments')}
                      >
                        View Homework
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="col-sm-6 col-xl-3">
                <div className="card shadow-sm h-100">
                  <div className="card-body d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="text-muted small">Leave Requests</span>
                        <Badge tone={summary.pendingLeaveRequestsCount > 0 ? 'amber' : 'green'}>
                          {summary.pendingLeaveRequestsCount > 0 ? 'Pending' : 'Cleared'}
                        </Badge>
                      </div>
                      <div className="fs-4 fw-bold">{summary.pendingLeaveRequestsCount}</div>
                      <div className="small text-muted">Awaiting review</div>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                        onClick={() => onNavigate('leaves')}
                      >
                        Open Leave Requests
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="col-sm-6 col-xl-3">
            <div className="card shadow-sm h-100">
              <div className="card-body d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-muted small">Calendar Events</span>
                    <Badge tone="blue">Upcoming</Badge>
                  </div>
                  <div className="fs-4 fw-bold">{summary.upcomingEventsCount}</div>
                  <div className="small text-muted">Holidays, exams &amp; school events</div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                    onClick={() => onNavigate('calendar')}
                  >
                    Open Calendar
                  </button>
                )}
              </div>
            </div>
          </div>

          {summary.attendancePct !== null && (hasRole('PARENT') || hasRole('STUDENT')) && (
            <div className="col-sm-6 col-xl-3">
              <div className="card shadow-sm h-100">
                <div className="card-body d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="text-muted small">Attendance Rate</span>
                      {summary.lowAttendanceAlert ? (
                        <Badge tone="red">Below 75%</Badge>
                      ) : (
                        <Badge tone="green">Healthy</Badge>
                      )}
                    </div>
                    <div className={`fs-4 fw-bold ${summary.lowAttendanceAlert ? 'text-danger' : 'text-success'}`}>
                      {summary.attendancePct}%
                    </div>
                    <div className="small text-muted">Recorded attendance percentage</div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                      onClick={() => onNavigate('attendance')}
                    >
                      View History
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {isLeader && (
            <div className="col-sm-6 col-xl-3">
              <div className="card shadow-sm h-100">
                <div className="card-body d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="text-muted small">Parent Links Needed</span>
                      <Badge tone={summary.unlinkedStudentsCount > 0 ? 'amber' : 'green'}>
                        {summary.unlinkedStudentsCount > 0 ? 'Action Needed' : 'Complete'}
                      </Badge>
                    </div>
                    <div className="fs-4 fw-bold">{summary.unlinkedStudentsCount}</div>
                    <div className="small text-muted">Enrolled students without parent</div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary mt-3 align-self-start"
                      onClick={() => onNavigate('enrollments')}
                    >
                      Manage Enrollments
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Card
        title={
          <>
            <i className="bi bi-shield-check me-2 text-primary" />
            All System Roles ({me.systemRoles.length})
          </>
        }
      >
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th><i className="bi bi-person-badge me-1" />Role Name</th>
                <th><i className="bi bi-upc me-1" />Role Code</th>
                <th><i className="bi bi-layers me-1" />Level</th>
                <th><i className="bi bi-check2-circle me-1" />Your Account</th>
              </tr>
            </thead>
            <tbody>
              {me.systemRoles.map((role) => {
                const isMine = me.roles.includes(role.code);
                return (
                  <tr key={role.code}>
                    <td>
                      <i className={`bi ${ROLE_ICONS[role.code] ?? 'bi-person-badge'} text-primary me-2`} />
                      <strong>{role.name}</strong>
                    </td>
                    <td><code>{role.code}</code></td>
                    <td>
                      <Badge tone={role.scope === 'PLATFORM' ? 'amber' : 'blue'}>
                        <i className={`bi ${role.scope === 'PLATFORM' ? 'bi-globe' : 'bi-building'} me-1`} />
                        {role.scope === 'PLATFORM' ? 'Platform' : 'School'}
                      </Badge>
                    </td>
                    <td>
                      {isMine ? (
                        <Badge tone="green">
                          <i className="bi bi-check-circle-fill me-1" />
                          Assigned to You
                        </Badge>
                      ) : (
                        <span className="text-body-secondary">&mdash;</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
