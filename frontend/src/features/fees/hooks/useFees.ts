import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { feesService } from '../services/feesService';
import type { CreateFeeBillPayload, FeeLedgerOverview } from '../types';

export function useFees() {
  const { notify, notifyError } = useWorkspace();
  const [overview, setOverview] = useState<FeeLedgerOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await feesService.list();
      setOverview(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createBill = async (payload: CreateFeeBillPayload) => {
    const created = await feesService.createBill(payload);
    notify('success', `Issued fee bill ${created.billNo} for ${created.studentName}`);
    await load();
  };

  const payBill = async (billId: string, billNo: string, paymentRef?: string) => {
    await feesService.payBill(billId, paymentRef);
    notify('success', `Recorded payment for bill ${billNo}`);
    await load();
  };

  const deleteBill = async (billId: string, billNo: string) => {
    await feesService.deleteBill(billId);
    notify('success', `Deleted pending bill ${billNo}`);
    await load();
  };

  return {
    overview,
    loading,
    createBill,
    payBill,
    deleteBill,
  };
}
