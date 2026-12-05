import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { gradebookService } from '../services/gradebookService';
import type { AssessmentDto, ReportCardDto, ScoreRowDto, StudentScoreDetailDto } from '../types';

export function useGradebook() {
  const { me, hasPerm } = useAuth();
  const { terms, notify, notifyError } = useWorkspace();
  const [assessments, setAssessments] = useState<AssessmentDto[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [scores, setScores] = useState<ScoreRowDto[]>([]);
  const [myScores, setMyScores] = useState<StudentScoreDetailDto[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardDto[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshReportCards = useCallback(async () => {
    const list = await gradebookService.listReportCards();
    setReportCards(list);
  }, []);

  useEffect(() => {
    if (!me || !hasPerm('GRADEBOOK_READ')) return;
    let cancelled = false;
    setLoading(true);
    const tasks: Promise<void>[] = [];
    if (hasPerm('GRADEBOOK_WRITE') || hasPerm('SCHOOL_REPORTS_READ')) {
      tasks.push(
        gradebookService.listAssessments().then((list) => {
          if (cancelled) return;
          setAssessments(list);
          if (list.length > 0) {
            setSelectedAssessmentId((prev) => prev || list[0].id);
          }
        })
      );
    }
    if (me.roles.includes('STUDENT') || me.roles.includes('PARENT')) {
      tasks.push(
        gradebookService.getMyScores().then((s) => {
          if (!cancelled) setMyScores(s);
        })
      );
    }
    tasks.push(refreshReportCards());

    Promise.all(tasks)
      .catch(notifyError)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [me, hasPerm, refreshReportCards, notifyError]);

  useEffect(() => {
    if (selectedAssessmentId) {
      void gradebookService.getAssessmentScores(selectedAssessmentId).then(setScores).catch(notifyError);
    }
  }, [selectedAssessmentId, notifyError]);

  const saveScores = async () => {
    if (!selectedAssessmentId) return;
    const res = await gradebookService.saveScoresBulk(
      selectedAssessmentId,
      scores.map((s) => ({
        enrollmentId: s.enrollmentId,
        marksObtained: s.marksObtained,
        isAbsent: s.isAbsent,
        remarks: s.remarks ?? undefined,
      }))
    );
    notify('success', `Saved ${res.savedCount} student scores`);
  };

  const generateReportCards = async () => {
    if (!terms[0]) return;
    const res = await gradebookService.generateReportCards(terms[0].id);
    notify('success', `Queued ${res.queuedCount} report card PDFs for generation. Refresh shortly to download.`);
    window.setTimeout(() => void refreshReportCards(), 2000);
  };

  return {
    assessments,
    selectedAssessmentId,
    setSelectedAssessmentId,
    scores,
    setScores,
    myScores,
    reportCards,
    loading,
    saveScores,
    generateReportCards,
    refreshReportCards,
  };
}
