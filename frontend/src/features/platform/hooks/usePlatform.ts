import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import type { TenantSummary } from '../../auth/types';
import { platformService } from '../services/platformService';
import type { PlatformConfigDto } from '../types';

export function usePlatform() {
  const { notify, notifyError } = useWorkspace();
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [configs, setConfigs] = useState<PlatformConfigDto[]>([]);
  const [adminTenantId, setAdminTenantId] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, c] = await Promise.all([
        platformService.listAllTenants(),
        platformService.listPlatformConfig(),
      ]);
      setTenants(t);
      setConfigs(c);
      if (t.length > 0) {
        setAdminTenantId((prev) => prev || t[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createTenant = async (slug: string, name: string) => {
    await platformService.createTenant(slug, name);
    notify('success', 'School tenant created');
    await load();
  };

  const togglePlan = async (t: TenantSummary) => {
    const nextPlan = t.subscriptionPlan === 'GROWTH' ? 'ENTERPRISE' : 'GROWTH';
    const nextMax = nextPlan === 'ENTERPRISE' ? 5000 : 1000;
    await platformService.updateSubscription(t.id, nextPlan, t.subscriptionStatus, nextMax);
    notify('success', `Updated ${t.slug} to ${nextPlan}`);
    await load();
  };

  const toggleStatus = async (t: TenantSummary) => {
    const nextStatus = t.subscriptionStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await platformService.updateSubscription(t.id, t.subscriptionPlan, nextStatus, t.maxStudents);
    notify('success', `${t.slug} subscription ${nextStatus}`);
    await load();
  };

  const provisionAdmin = async (email: string, fullName: string, password: string) => {
    await platformService.provisionSchoolAdmin(adminTenantId, email, fullName, password);
    notify('success', 'School Admin provisioned');
  };

  const saveConfig = async (key: string, value: string) => {
    await platformService.updatePlatformConfig(key, value);
    notify('success', `Saved ${key}`);
    await load();
  };

  return {
    tenants,
    configs,
    adminTenantId,
    setAdminTenantId,
    loading,
    createTenant,
    togglePlan,
    toggleStatus,
    provisionAdmin,
    saveConfig,
  };
}
