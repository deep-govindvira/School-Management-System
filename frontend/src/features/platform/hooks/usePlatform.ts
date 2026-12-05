import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { platformService } from '../services/platformService';
import type { AddSchoolAdminPayload, RegisterSchoolPayload, SchoolSummary } from '../types';

export function usePlatform() {
  const { notify, notifyError } = useWorkspace();
  const [schools, setSchools] = useState<SchoolSummary[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await platformService.listSchools();
      setSchools(list);
      if (list.length > 0) {
        setSelectedSchoolId((prev) => prev || list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const registerSchool = async (payload: RegisterSchoolPayload) => {
    const created = await platformService.registerSchool(payload);
    notify('success', `Registered "${created.name}" with initial School Admin ${payload.adminEmail}`);
    setSelectedSchoolId(created.id);
    await load();
  };

  const addSchoolAdmin = async (tenantId: string, payload: AddSchoolAdminPayload) => {
    await platformService.addSchoolAdmin(tenantId, payload);
    notify('success', `Added School Admin ${payload.email}`);
    await load();
  };

  const removeSchoolAdmin = async (tenantId: string, userId: string, email: string) => {
    await platformService.removeSchoolAdmin(tenantId, userId);
    notify('success', `Removed School Admin ${email}`);
    await load();
  };

  return {
    schools,
    selectedSchoolId,
    setSelectedSchoolId,
    loading,
    registerSchool,
    addSchoolAdmin,
    removeSchoolAdmin,
  };
}
