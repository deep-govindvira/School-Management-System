import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { billingService } from '../services/billingService';
import type { ExpenseDto, FeeStructureDto, FinancialReportDto, InvoiceDto, LedgerEntryDto } from '../types';

export function useBilling() {
  const { me, hasPerm } = useAuth();
  const { terms, notify, notifyError } = useWorkspace();

  const [feeStructures, setFeeStructures] = useState<FeeStructureDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [ledger, setLedger] = useState<LedgerEntryDto[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [financialReport, setFinancialReport] = useState<FinancialReportDto | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    if (!(hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ'))) return;

    setLoading(true);
    try {
      const [fs, inv] = await Promise.all([
        billingService.listFeeStructures(),
        billingService.listInvoices(),
      ]);
      setFeeStructures(fs);
      setInvoices(inv);

      if (hasPerm('BILLING_MANAGE')) {
        setLedger(await billingService.listLedger());
      }
      if (hasPerm('FINANCIAL_REPORTS_READ') || hasPerm('EXPENSES_MANAGE')) {
        setExpenses(await billingService.listExpenses());
      }
      if (hasPerm('FINANCIAL_REPORTS_READ')) {
        setFinancialReport(await billingService.getFinancialReport());
      }
    } finally {
      setLoading(false);
    }
  }, [me, hasPerm]);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const recordExpense = async (category: string, description: string, amountUsd: string, expenseDate: string) => {
    if (!me) return;
    await billingService.createExpense(
      category,
      description,
      Math.round(Number(amountUsd) * 100),
      me.tenant.currency,
      expenseDate
    );
    notify('success', 'Expense recorded');
    setExpenses(await billingService.listExpenses());
    if (hasPerm('FINANCIAL_REPORTS_READ')) {
      setFinancialReport(await billingService.getFinancialReport());
    }
  };

  const batchGenerateInvoices = async (feeStructureId: string) => {
    if (!terms[0]) return;
    const res = await billingService.batchGenerateInvoices(feeStructureId, terms[0].id, '2026-12-31');
    notify('success', `Generated ${res.generatedCount} invoices`);
    setInvoices(await billingService.listInvoices());
    if (hasPerm('BILLING_MANAGE')) {
      setLedger(await billingService.listLedger());
    }
  };

  const payInvoice = async (inv: InvoiceDto) => {
    const res = await billingService.checkoutPayment(inv.id, inv.balanceMinor);
    notify('success', `Payment succeeded (${res.gatewayTxId})`);
    setInvoices(await billingService.listInvoices());
    if (hasPerm('BILLING_MANAGE')) {
      setLedger(await billingService.listLedger());
    }
    if (hasPerm('FINANCIAL_REPORTS_READ')) {
      setFinancialReport(await billingService.getFinancialReport());
    }
  };

  return {
    feeStructures,
    invoices,
    ledger,
    expenses,
    financialReport,
    loading,
    recordExpense,
    batchGenerateInvoices,
    payInvoice,
  };
}
