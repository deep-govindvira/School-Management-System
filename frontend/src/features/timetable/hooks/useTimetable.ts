import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { timetableService } from '../services/timetableService';
import type {
  ClassOption,
  CreateTimetableSlotPayload,
  TeacherOption,
  TimetableSlotSummary,
} from '../types';

export function useTimetable() {
  const { notify, notifyError } = useWorkspace();
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [slots, setSlots] = useState<TimetableSlotSummary[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [mySchedule, setMySchedule] = useState<TimetableSlotSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (classId?: string) => {
    setLoading(true);
    try {
      const overview = await timetableService.getTimetable(classId);
      setSelectedClassId(overview.selectedClassId ?? '');
      setSlots(overview.slots);
      setClasses(overview.classes);
      setTeachers(overview.teachers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const selectClass = async (classId: string) => {
    await load(classId || undefined).catch(notifyError);
  };

  const loadMySchedule = useCallback(async () => {
    const data = await timetableService.getMySchedule();
    setMySchedule(data);
  }, []);

  const createSlot = async (payload: CreateTimetableSlotPayload) => {
    const created = await timetableService.createSlot(payload);
    notify('success', `Added Period ${created.periodNo} (${created.subjectName}) on ${created.dayOfWeek}`);
    await load(payload.classId);
  };

  const deleteSlot = async (slotId: string, label: string, currentClassId: string) => {
    await timetableService.deleteSlot(slotId);
    notify('success', `Deleted timetable slot ${label}`);
    await load(currentClassId || undefined);
  };

  return {
    selectedClassId,
    slots,
    mySchedule,
    classes,
    teachers,
    loading,
    selectClass,
    loadMySchedule,
    createSlot,
    deleteSlot,
  };
}
