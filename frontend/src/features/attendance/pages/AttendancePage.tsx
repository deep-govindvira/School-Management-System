import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { AttendanceHistory } from '../components/AttendanceHistory';
import { AttendanceMarker } from '../components/AttendanceMarker';
import { useAttendance } from '../hooks/useAttendance';

export function AttendancePage() {
  const { me, hasPerm } = useAuth();
  const { sections, selectedSectionId, setSelectedSectionId, notifyError } = useWorkspace();
  const {
    attendanceDate,
    setAttendanceDate,
    attendanceRows,
    setAttendanceRows,
    myAttendance,
    saveAttendance,
  } = useAttendance();

  if (!me) return null;

  return (
    <>
      {hasPerm('ATTENDANCE_MARK') && (
        <AttendanceMarker
          sections={sections}
          selectedSectionId={selectedSectionId}
          attendanceDate={attendanceDate}
          attendanceRows={attendanceRows}
          onChangeSection={setSelectedSectionId}
          onChangeDate={setAttendanceDate}
          onChangeRows={setAttendanceRows}
          onSave={() => saveAttendance().catch(notifyError)}
        />
      )}

      {(me.roles.includes('STUDENT') || me.roles.includes('PARENT')) && (
        <AttendanceHistory records={myAttendance} />
      )}
    </>
  );
}
