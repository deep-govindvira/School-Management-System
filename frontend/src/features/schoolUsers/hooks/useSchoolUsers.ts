import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { schoolUsersService } from '../services/schoolUsersService';
import type { CreateSchoolUserPayload, SchoolUserSummary } from '../types';

export function useSchoolUsers() {
  const { notify, notifyError } = useWorkspace();
  const [users, setUsers] = useState<SchoolUserSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await schoolUsersService.listUsers());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createUser = async (payload: CreateSchoolUserPayload) => {
    const created = await schoolUsersService.createUser(payload);
    notify('success', `Added ${created.fullName} (${created.roles.join(', ').replace('_', ' ')})`);
    await load();
  };

  const setUserStatus = async (userId: string, email: string, status: 'ACTIVE' | 'SUSPENDED') => {
    await schoolUsersService.updateUserStatus(userId, status);
    notify('success', status === 'SUSPENDED' ? `Suspended user ${email}` : `Activated user ${email}`);
    await load();
  };

  const removeUser = async (userId: string, email: string) => {
    await schoolUsersService.removeUser(userId);
    notify('success', `Removed user ${email}`);
    await load();
  };

  return {
    users,
    loading,
    createUser,
    setUserStatus,
    removeUser,
  };
}
