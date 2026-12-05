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

  return (
    <>
      <Loader loading={loading} message="Loading billing & financial data..." />

      {hasPerm('FINANCIAL_REPORTS_READ') && financialReport && (
        <FinancialKpis report={financialReport} />
      )}

      {hasPerm('EXPENSES_MANAGE') && (
        <ExpenseForm
          onAddExpense={(cat, desc, amt, dt) => recordExpense(cat, desc, amt, dt).catch(notifyError)}
        />
      )}

      {hasPerm('FINANCIAL_REPORTS_READ') && expenses.length > 0 && (
        <Card title="School Expenses">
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
        </Card>
      )}

      {hasPerm('BILLING_MANAGE') && (
        <Card title="Fee Structures">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Grade</th>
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
                        Batch Generate Invoices
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <InvoicesTable
        invoices={invoices}
        onPayInvoice={(inv) => payInvoice(inv).catch(notifyError)}
      />

      {hasPerm('BILLING_MANAGE') && <LedgerTable ledger={ledger} />}
    </>
  );
}
