import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { examsService } from '../services/examsService';
import type {
  MarksSheetOverview,
  ReportCardOverview,
  SaveMarksSheetPayload,
} from '../types';

export function useExams(canEdit: boolean) {
  const { notify, notifyError } = useWorkspace();
  const [reportCards, setReportCards] = useState<ReportCardOverview | null>(null);
  const [sheet, setSheet] = useState<MarksSheetOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReportCards = useCallback(async (classId?: string, examName?: string) => {
    const data = await examsService.getReportCards(classId, examName);
    setReportCards(data);
  }, []);

  const loadSheet = useCallback(
    async (classId?: string, examName?: string, subjectName?: string) => {
      if (!canEdit) return;
      const data = await examsService.getSheet(classId, examName, subjectName);
      setSheet(data);
    },
    [canEdit]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([loadReportCards(), canEdit ? loadSheet() : Promise.resolve()])
      .catch(notifyError)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canEdit, loadReportCards, loadSheet, notifyError]);

  const saveMarksSheet = async (payload: SaveMarksSheetPayload) => {
    const res = await examsService.saveSheet(payload);
    notify('success', `Saved ${res.savedCount} mark entries for ${payload.examName} · ${payload.subjectName}`);
    await Promise.all([
      loadSheet(payload.classId, payload.examName, payload.subjectName),
      loadReportCards(),
    ]);
  };

  const deleteMark = async (markId: string, label: string) => {
    await examsService.deleteMark(markId);
    notify('success', `Deleted mark entry for ${label}`);
    await loadReportCards();
  };

  return {
    reportCards,
    sheet,
    loading,
    loadReportCards,
    loadSheet,
    saveMarksSheet,
    deleteMark,
  };
}
