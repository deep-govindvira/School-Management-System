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
      setSelectedSchoolId((prev) => (list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ''));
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

  const renameSchool = async (tenantId: string, name: string) => {
    const updated = await platformService.renameSchool(tenantId, name);
    notify('success', `Renamed school to "${updated.name}"`);
    await load();
  };

  const deleteSchool = async (tenantId: string, schoolName: string) => {
    await platformService.deleteSchool(tenantId);
    notify('success', `Deleted school "${schoolName}"`);
    await load();
  };

  const setSchoolStatus = async (
    tenantId: string,
    schoolName: string,
    status: 'ACTIVE' | 'SUSPENDED'
  ) => {
    await platformService.updateSchoolStatus(tenantId, status);
    notify(
      'success',
      status === 'SUSPENDED' ? `Suspended school "${schoolName}"` : `Activated school "${schoolName}"`
    );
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

  const setSchoolAdminStatus = async (
    tenantId: string,
    userId: string,
    email: string,
    status: 'ACTIVE' | 'SUSPENDED'
  ) => {
    await platformService.updateSchoolAdminStatus(tenantId, userId, status);
    notify(
      'success',
      status === 'SUSPENDED' ? `Suspended School Admin ${email}` : `Activated School Admin ${email}`
    );
    await load();
  };

  const resetSchoolAdminPassword = async (
    tenantId: string,
    userId: string,
    email: string,
    password: string
  ) => {
    await platformService.resetSchoolAdminPassword(tenantId, userId, password);
    notify('success', `Updated temporary password for ${email}`);
  };

  return {
    schools,
    selectedSchoolId,
    setSelectedSchoolId,
    loading,
    registerSchool,
    renameSchool,
    deleteSchool,
    setSchoolStatus,
    addSchoolAdmin,
    removeSchoolAdmin,
    setSchoolAdminStatus,
    resetSchoolAdminPassword,
  };
}
