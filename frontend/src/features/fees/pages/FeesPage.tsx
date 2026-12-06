import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { downloadCsv, printFeeReceipt } from '../../../utils/exportUtils';
import { useAuth } from '../../auth';
import { useFees } from '../hooks/useFees';
import type { FeeBillSummary } from '../types';

const INR_FORMAT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

function formatInr(amountMinor: number): string {
  return INR_FORMAT.format(amountMinor / 100);
}

export function FeesPage() {
  const { me, hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const { overview, loading, createBill, payBill, deleteBill } = useFees();
  const today = new Date().toISOString().slice(0, 10);

  const canManage = hasRole('ACCOUNTANT') || hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');

  const [showAddForm, setShowAddForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Issue fee bill state
  const [enrollmentId, setEnrollmentId] = useState('');
  const [title, setTitle] = useState('');
  const [amountInr, setAmountInr] = useState(12500);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));

  // Pay modal state
  const [payingBill, setPayingBill] = useState<FeeBillSummary | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [paying, setPaying] = useState(false);

  // Delete modal state
  const [pendingDelete, setPendingDelete] = useState<FeeBillSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const bills = overview?.bills ?? [];
  const enrollments = overview?.enrollments ?? [];
  const query = searchTerm.trim().toLowerCase();

  const filteredBills = bills.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (!query) return true;
    return (
      b.billNo.toLowerCase().includes(query) ||
      b.title.toLowerCase().includes(query) ||
      b.studentName.toLowerCase().includes(query) ||
      b.rollNumber.toLowerCase().includes(query) ||
      b.className.toLowerCase().includes(query)
    );
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createBill({ enrollmentId, title, amountInr, dueDate });
      setTitle('');
      setEnrollmentId('');
      setAmountInr(12500);
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmPay(e: FormEvent) {
    e.preventDefault();
    if (!payingBill) return;
    setPaying(true);
    try {
      await payBill(payingBill.id, payingBill.billNo, paymentRef);
      setPayingBill(null);
      setPaymentRef('');
    } catch (err) {
      notifyError(err);
    } finally {
      setPaying(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteBill(pendingDelete.id, pendingDelete.billNo);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {canManage && showAddForm && (
        <Card
          title={
            <>
              <i className="bi bi-receipt-cutoff text-primary me-2" />
              Issue Student Fee Bill
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleCreate}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold small mb-1">Enrolled Student</label>
                <select
                  className="form-select"
                  value={enrollmentId}
                  onChange={(e) => setEnrollmentId(e.target.value)}
                  required
                >
                  <option value="">Select student enrollment...</option>
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <Input
                  label="Fee Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Term 2 Tuition & Lab Fee"
                  required
                />
              </div>
              <div className="col-md-6">
                <Input
                  label="Amount (INR ₹)"
                  type="number"
                  min={1}
                  step={1}
                  value={amountInr}
                  onChange={(e) => setAmountInr(Number(e.target.value))}
                  required
                />
              </div>
              <div className="col-md-6">
                <Input
                  label="Due Date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={enrollments.length === 0}>
                <i className="bi bi-check2-circle me-1" />
                Issue Bill
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading fee ledger..." />
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Total Billed</div>
                  <div className="fs-4 fw-bold">{formatInr(overview?.totalBilledMinor ?? 0)}</div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Collected</div>
                  <div className="fs-4 fw-bold text-success">{formatInr(overview?.collectedMinor ?? 0)}</div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card shadow-sm h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Pending Dues</div>
                  <div className="fs-4 fw-bold text-warning-emphasis">{formatInr(overview?.pendingMinor ?? 0)}</div>
                </div>
              </div>
            </div>
          </div>

          <Card
            title={
              <>
                <i className="bi bi-currency-rupee text-primary me-1" />
                Fee Ledger ({filteredBills.length})
              </>
            }
            actions={
              <div className="d-flex flex-wrap gap-2">
                {filteredBills.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() =>
                      downloadCsv(
                        'fee-ledger.csv',
                        ['Bill #', 'Title', 'Student', 'Roll #', 'Class', 'Amount (INR)', 'Due Date', 'Status', 'Payment Ref'],
                        filteredBills.map((b) => [
                          b.billNo,
                          b.title,
                          b.studentName,
                          b.rollNumber,
                          b.className,
                          (b.amountMinor / 100).toFixed(2),
                          b.dueDate,
                          b.status,
                          b.paymentRef,
                        ]),
                      )
                    }
                  >
                    <i className="bi bi-download me-1" />
                    Export CSV
                  </button>
                )}
                {canManage && !showAddForm && (
                  <Button variant="primary" onClick={() => setShowAddForm(true)}>
                    <i className="bi bi-plus-lg me-1" />
                    Issue Fee Bill
                  </Button>
                )}
              </div>
            }
          >
            <div className="row g-2 mb-3">
              <div className="col-md-8">
                <div className="input-group">
                  <span className="input-group-text">
                    <i className="bi bi-search" />
                  </span>
                  <input
                    type="search"
                    className="form-control"
                    placeholder="Search by bill number, student name, roll #, or title..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-md-4">
                <select
                  className="form-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'PAID')}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending Only</option>
                  <option value="PAID">Paid Only</option>
                </select>
              </div>
            </div>

            {filteredBills.length === 0 ? (
              <p className="text-muted mb-0">No fee bills match the current filter.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Bill #</th>
                      <th>Fee Description</th>
                      <th>Student</th>
                      <th>Amount</th>
                      <th>Due Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBills.map((bill) => (
                      <tr key={bill.id}>
                        <td className="font-monospace small fw-semibold">{bill.billNo}</td>
                        <td>{bill.title}</td>
                        <td>
                          <div className="fw-semibold">{bill.studentName}</div>
                          <div className="text-muted small">
                            {bill.rollNumber} · {bill.className}
                          </div>
                        </td>
                        <td className="fw-semibold text-nowrap">{formatInr(bill.amountMinor)}</td>
                        <td className="text-nowrap small">{bill.dueDate}</td>
                        <td>
                          {bill.status === 'PAID' ? (
                            <div>
                              <Badge tone="green">PAID</Badge>
                              {bill.paymentRef && (
                                <div className="text-muted small mt-1">Ref: {bill.paymentRef}</div>
                              )}
                            </div>
                          ) : bill.dueDate < today ? (
                            <Badge tone="red">OVERDUE</Badge>
                          ) : (
                            <Badge tone="amber">PENDING</Badge>
                          )}
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            {bill.status === 'PAID' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => printFeeReceipt(bill, me?.tenant.name ?? 'School Fee Receipt')}
                              >
                                <i className="bi bi-printer me-1" />
                                Receipt
                              </button>
                            )}
                            {bill.status === 'PENDING' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => {
                                  setPayingBill(bill);
                                  setPaymentRef('');
                                }}
                              >
                                <i className="bi bi-credit-card me-1" />
                                Pay Fee
                              </button>
                            )}
                            {canManage && bill.status === 'PENDING' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => setPendingDelete(bill)}
                              >
                                <i className="bi bi-trash" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {payingBill && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleConfirmPay}>
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    <i className="bi bi-credit-card-fill text-success me-2" />
                    Pay Fee Bill {payingBill.billNo}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setPayingBill(null)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="p-3 bg-light rounded border">
                    <div className="small text-muted">{payingBill.title}</div>
                    <div className="fw-semibold">{payingBill.studentName}</div>
                    <div className="fs-5 fw-bold text-primary mt-1">{formatInr(payingBill.amountMinor)}</div>
                  </div>
                  <Input
                    label="Payment / UPI Reference (Optional)"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. UPI-88991234 or CASH-REC-104"
                  />
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setPayingBill(null)}
                    disabled={paying}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-success" disabled={paying}>
                    {paying ? 'Recording...' : 'Confirm Payment'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-exclamation-triangle-fill text-danger me-2" />
                  Delete Pending Fee Bill
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Delete pending bill <strong>{pendingDelete.billNo}</strong> ({pendingDelete.title} —{' '}
                  {formatInr(pendingDelete.amountMinor)}) for <strong>{pendingDelete.studentName}</strong>?
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Bill'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
