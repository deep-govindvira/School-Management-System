import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { MarksEntryTable } from '../components/MarksEntryTable';
import { MyScoresTable } from '../components/MyScoresTable';
import { ReportCardsTable } from '../components/ReportCardsTable';
import { useGradebook } from '../hooks/useGradebook';

export function GradebookPage() {
  const { me, hasPerm } = useAuth();
  const { notifyError } = useWorkspace();
  const {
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
  } = useGradebook();

  if (!me) return null;

  return (
    <>
      <Loader loading={loading} message="Loading gradebook & report cards..." />

      {(hasPerm('GRADEBOOK_WRITE') || hasPerm('SCHOOL_REPORTS_READ')) && (
        <MarksEntryTable
          assessments={assessments}
          selectedAssessmentId={selectedAssessmentId}
          scores={scores}
          canWrite={hasPerm('GRADEBOOK_WRITE')}
          canPublish={hasPerm('GRADEBOOK_PUBLISH')}
          onSelectAssessment={setSelectedAssessmentId}
          onChangeScores={setScores}
          onSaveScores={() => saveScores().catch(notifyError)}
          onGenerateReportCards={() => generateReportCards().catch(notifyError)}
        />
      )}

      {(me.roles.includes('STUDENT') || me.roles.includes('PARENT')) && (
        <MyScoresTable myScores={myScores} />
      )}

      <ReportCardsTable
        reportCards={reportCards}
        onRefresh={() => void refreshReportCards().catch(notifyError)}
      />
    </>
  );
}
