import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { academicService } from '../../academic/services/academicService';
import type { AllocationDto, TermDto } from '../../academic/types';
import { gradebookService } from '../../gradebook/services/gradebookService';
import type { SchoolSummaryReportDto } from '../../gradebook/types';
import { useWorkspace } from '../../../store/workspaceStore';
import { attendanceService } from '../services/attendanceService';
import type { LeaveRequestDto } from '../types';

interface PrincipalApprovalsViewProps {
  terms: TermDto[];
  onRefreshCore: () => Promise<void>;
}

type PrincipalTab = 'leaves' | 'terms' | 'teachers';

export function PrincipalApprovalsView({ terms, onRefreshCore }: PrincipalApprovalsViewProps) {
  const { notify, notifyError } = useWorkspace();
  const [summary, setSummary] = useState<SchoolSummaryReportDto | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequestDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<PrincipalTab>('leaves');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, lv, al] = await Promise.all([
        gradebookService.getSchoolSummary(),
        attendanceService.listLeaveRequests(),
        academicService.listAllocations(),
      ]);
      setSummary(sum);
      setLeaves(lv);
      setAllocations(al);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const summaryKpis = summary
    ? [
        { label: 'Active Students', value: summary.totalStudents, icon: 'bi-people-fill' },
        { label: 'Teachers', value: summary.totalTeachers, icon: 'bi-person-workspace' },
        { label: 'Overall Attendance', value: `${summary.overallAttendancePct}%`, icon: 'bi-calendar2-check-fill' },
        { label: 'Average Marks', value: `${summary.overallMarksPct}%`, icon: 'bi-award-fill' },
      ]
    : [];

  return (
    <>
      <Loader loading={loading} message="Loading approvals & reports..." />

      {summaryKpis.length > 0 && (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-4">
          {summaryKpis.map((item) => (
            <div key={item.label} className="col">
              <div className="card shadow-sm h-100">
                <div className="card-body d-flex align-items-center justify-content-between gap-3">
                  <div>
                    <div className="text-body-secondary small mb-1">{item.label}</div>
                    <div className="fs-3 fw-bold">{item.value}</div>
                  </div>
                  <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-2 rounded-3 fs-5">
                    <i className={`bi ${item.icon}`} />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'leaves' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('leaves')}
          >
            Leave Requests ({leaves.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'terms' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('terms')}
          >
            Exam Terms ({terms.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'teachers' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('teachers')}
          >
            Teacher Assignments ({allocations.length})
          </button>
        </li>
      </ul>

      {tab === 'leaves' && (
        <Card title="Student Leave Requests">
          {leaves.length === 0 ? (
            <p className="text-body-secondary mb-0">No pending or recent leave requests.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Student</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((lv) => (
                    <tr key={lv.id}>
                      <td><strong>{lv.studentName}</strong></td>
                      <td>{lv.startDate} &rarr; {lv.endDate}</td>
                      <td>{lv.reason}</td>
                      <td>
                        <Badge tone={lv.status === 'APPROVED' ? 'green' : lv.status === 'REJECTED' ? 'red' : 'amber'}>
                          {lv.status}
                        </Badge>
                      </td>
                      <td>
                        {lv.status === 'PENDING' && (
                          <div className="d-flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={async () => {
                                await attendanceService.decideLeaveRequest(lv.id, 'APPROVED');
                                notify('success', 'Leave approved');
                                await load();
                              }}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              onClick={async () => {
                                await attendanceService.decideLeaveRequest(lv.id, 'REJECTED');
                                notify('success', 'Leave rejected');
                                await load();
                              }}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'terms' && (
        <Card title="Exam Terms & Report Card Lock">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Term</th>
                  <th>Dates</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.name}</strong></td>
                    <td>{t.startDate} &rarr; {t.endDate}</td>
                    <td><Badge tone={t.isLocked ? 'red' : 'green'}>{t.isLocked ? 'LOCKED' : 'OPEN'}</Badge></td>
                    <td>
                      <Button
                        size="sm"
                        onClick={async () => {
                          await academicService.toggleTermLock(t.id, !t.isLocked);
                          notify('success', t.isLocked ? 'Term unlocked for marks entry' : 'Term locked');
                          await onRefreshCore();
                        }}
                      >
                        {t.isLocked ? 'Unlock Term' : 'Lock Term'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'teachers' && (
        <Card title="Teacher Subject Assignments">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Class / Section</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                </tr>
              </thead>
              <tbody>
                {allocations.map((a) => (
                  <tr key={a.id}>
                    <td>{a.sectionName}</td>
                    <td>{a.subjectName}</td>
                    <td><strong>{a.teacherName}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
