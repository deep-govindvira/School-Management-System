import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { gradebookService } from '../../gradebook/services/gradebookService';
import type { StudentPerformanceDto } from '../../gradebook/types';
import { platformService } from '../../platform/services/platformService';
import type { CampusDto, UserSummaryDto } from '../../platform/types';
import { useWorkspace } from '../../../store/workspaceStore';
import { academicService } from '../services/academicService';
import type { AllocationDto, HomeworkDto, SubjectDto, TimetableSlotDto } from '../types';

export function useSchoolSetup() {
  const { notifyError } = useWorkspace();
  const [campuses, setCampuses] = useState<CampusDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [subjects, setSubjects] = useState<SubjectDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, u, sub, alloc] = await Promise.all([
        platformService.listCampuses(),
        platformService.listUsers(),
        academicService.listSubjects(),
        academicService.listAllocations(),
      ]);
      setCampuses(c);
      setUsers(u);
      setSubjects(sub);
      setAllocations(alloc);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  return { campuses, users, subjects, allocations, loading, reload: load };
}

export function useTimetableHomework() {
  const { hasPerm } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const [slots, setSlots] = useState<TimetableSlotDto[]>([]);
  const [homeworks, setHomeworks] = useState<HomeworkDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);
  const [performance, setPerformance] = useState<StudentPerformanceDto[]>([]);
  const [allocId, setAllocId] = useState('');
  const [loading, setLoading] = useState(true);

  const canWriteHw = hasPerm('HOMEWORK_WRITE');
  const canPerf = hasPerm('GRADEBOOK_WRITE') || hasPerm('SCHOOL_REPORTS_READ');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tt, hw, al] = await Promise.all([
        hasPerm('TIMETABLE_READ') ? academicService.listTimetable() : Promise.resolve([]),
        hasPerm('HOMEWORK_READ') ? academicService.listHomework() : Promise.resolve([]),
        academicService.listAllocations(),
      ]);
      setSlots(tt);
      setHomeworks(hw);
      setAllocations(al);
      if (al.length > 0) {
        setAllocId((prev) => prev || al[0].id);
      }
      if (canPerf) {
        setPerformance(await gradebookService.getStudentPerformance());
      }
    } finally {
      setLoading(false);
    }
  }, [hasPerm, canPerf]);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const assignHomework = async (title: string, description: string, dueDate: string) => {
    await academicService.createHomework(allocId, title, description, dueDate);
    notify('success', 'Homework assigned');
    setHomeworks(await academicService.listHomework());
  };

  return {
    slots,
    homeworks,
    allocations,
    performance,
    allocId,
    setAllocId,
    loading,
    canWriteHw,
    canPerf,
    assignHomework,
  };
}
