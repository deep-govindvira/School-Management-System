import { useState } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import { ExpenseForm } from '../components/ExpenseForm';
import { FinancialKpis } from '../components/FinancialKpis';
import { InvoicesTable } from '../components/InvoicesTable';
import { LedgerTable } from '../components/LedgerTable';
import { useBilling } from '../hooks/useBilling';

type BillingTab = 'invoices' | 'expenses' | 'plans' | 'history';

export function BillingPage() {
  const { hasPerm } = useAuth();
  const { notifyError } = useWorkspace();
  const {
    feeStructures,
    invoices,
    ledger,
    expenses,
    financialReport,
    loading,
    recordExpense,
    batchGenerateInvoices,
    payInvoice,
  } = useBilling();

  const canSeeReports = hasPerm('FINANCIAL_REPORTS_READ');
  const canManageExpenses = hasPerm('EXPENSES_MANAGE');
  const canManageBilling = hasPerm('BILLING_MANAGE');
  const isStaffFinance = canSeeReports || canManageExpenses || canManageBilling;

  const [tab, setTab] = useState<BillingTab>('invoices');
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  return (
    <>
      <Loader loading={loading} message="Loading fees & accounts..." />

      {canSeeReports && financialReport && (
        <FinancialKpis report={financialReport} />
      )}

      {isStaffFinance && (
        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'invoices' ? 'active fw-semibold' : ''}`}
              onClick={() => setTab('invoices')}
            >
              Fee Invoices ({invoices.length})
            </button>
          </li>
          {(canManageExpenses || canSeeReports) && (
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'expenses' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('expenses')}
              >
                School Expenses ({expenses.length})
              </button>
            </li>
          )}
          {canManageBilling && (
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'plans' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('plans')}
              >
                Fee Plans ({feeStructures.length})
              </button>
            </li>
          )}
          {canManageBilling && (
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'history' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('history')}
              >
                Payment History
              </button>
            </li>
          )}
        </ul>
      )}

      {(!isStaffFinance || tab === 'invoices') && (
        <InvoicesTable
          invoices={invoices}
          onPayInvoice={(inv) => payInvoice(inv).catch(notifyError)}
        />
      )}

      {isStaffFinance && tab === 'expenses' && (
        <>
          {canManageExpenses && (
            <div className="d-flex justify-content-end mb-3">
              <Button
                variant={showExpenseForm ? 'default' : 'primary'}
                onClick={() => setShowExpenseForm((v) => !v)}
              >
                {showExpenseForm ? 'Hide Expense Form' : '+ Record Expense'}
              </Button>
            </div>
          )}

          {canManageExpenses && showExpenseForm && (
            <ExpenseForm
              onAddExpense={async (cat, desc, amt, dt) => {
                try {
                  await recordExpense(cat, desc, amt, dt);
                  setShowExpenseForm(false);
                } catch (err) {
                  notifyError(err);
                }
              }}
            />
          )}

          {canSeeReports && (
            <Card title="School Expenses">
              {expenses.length === 0 ? (
                <p className="text-body-secondary mb-0">No expenses recorded yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th>Category</th>
                        <th>Description</th>
                        <th>Amount</th>
                        <th>Recorded By</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((ex) => (
                        <tr key={ex.id}>
                          <td>{ex.expenseDate}</td>
                          <td><Badge>{ex.category}</Badge></td>
                          <td>{ex.description}</td>
                          <td>{formatCurrencyMinor(ex.amountMinor, ex.currency)}</td>
                          <td>{ex.recordedByName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {isStaffFinance && tab === 'plans' && canManageBilling && (
        <Card title="Fee Plans">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Plan Name</th>
                  <th>Class / Grade</th>
                  <th>Amount</th>
                  <th>Frequency</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {feeStructures.map((fs) => (
                  <tr key={fs.id}>
                    <td><strong>{fs.name}</strong></td>
                    <td>{fs.gradeName}</td>
                    <td>{formatCurrencyMinor(fs.amountMinor, fs.currency)}</td>
                    <td>{fs.frequency}</td>
                    <td>
                      <Button size="sm" variant="primary" onClick={() => void batchGenerateInvoices(fs.id).catch(notifyError)}>
                        Create Class Invoices
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {isStaffFinance && tab === 'history' && canManageBilling && (
        <LedgerTable ledger={ledger} />
      )}
    </>
  );
}
