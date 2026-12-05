import { useCallback, useEffect, useState } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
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

export function PrincipalApprovalsView({ terms, onRefreshCore }: PrincipalApprovalsViewProps) {
  const { notify, notifyError } = useWorkspace();
  const [summary, setSummary] = useState<SchoolSummaryReportDto | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequestDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);

  const load = useCallback(async () => {
    const [sum, lv, al] = await Promise.all([
      gradebookService.getSchoolSummary(),
      attendanceService.listLeaveRequests(),
      academicService.listAllocations(),
    ]);
    setSummary(sum);
    setLeaves(lv);
    setAllocations(al);
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  return (
    <>
      {summary && (
        <div className="kpi-grid">
          <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Active Students</div><div className="fs-3 fw-bold">{summary.totalStudents}</div></div></div>
          <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Teachers</div><div className="fs-3 fw-bold">{summary.totalTeachers}</div></div></div>
          <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Overall Attendance</div><div className="fs-3 fw-bold">{summary.overallAttendancePct}%</div></div></div>
          <div className="card shadow-sm border-0"><div className="card-body"><div className="text-secondary small mb-1">Average Assessment Score</div><div className="fs-3 fw-bold">{summary.overallMarksPct}%</div></div></div>
        </div>
      )}

      <Card title="Leave Approvals">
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
                  <td>{lv.startDate} → {lv.endDate}</td>
                  <td>{lv.reason}</td>
                  <td>
                    <Badge tone={lv.status === 'APPROVED' ? 'green' : lv.status === 'REJECTED' ? 'red' : 'amber'}>
                      {lv.status}
                    </Badge>
                  </td>
                  <td>
                    {lv.status === 'PENDING' && (
                      <div className="d-flex gap-2">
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
      </Card>

      <Card title="Term Academic Lock & Teacher Allocations">
        <div className="table-responsive mb-3">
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
                  <td>{t.startDate} → {t.endDate}</td>
                  <td><Badge tone={t.isLocked ? 'red' : 'green'}>{t.isLocked ? 'LOCKED' : 'OPEN'}</Badge></td>
                  <td>
                    <Button
                      size="sm"
                      onClick={async () => {
                        await academicService.toggleTermLock(t.id, !t.isLocked);
                        notify('success', 'Term lock updated');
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
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Section</th>
                <th>Subject</th>
                <th>Assigned Teacher</th>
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
    </>
  );
}
