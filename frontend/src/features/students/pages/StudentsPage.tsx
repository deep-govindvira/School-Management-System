import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { EnrollStudentForm } from '../components/EnrollStudentForm';
import { StudentTable } from '../components/StudentTable';
import { useStudents } from '../hooks/useStudents';

export function StudentsPage() {
  const { hasPerm } = useAuth();
  const { sections, selectedSectionId, setSelectedSectionId, notifyError } = useWorkspace();
  const { students, enrollStudent, openDocument } = useStudents();

  return (
    <>
      {hasPerm('STUDENT_WRITE') && (
        <EnrollStudentForm
          sections={sections}
          selectedSectionId={selectedSectionId}
          onChangeSection={setSelectedSectionId}
          onEnroll={(payload) => enrollStudent(payload).catch(notifyError)}
        />
      )}
      <StudentTable
        students={students}
        onViewDocument={(key) => void openDocument(key).catch(notifyError)}
      />
    </>
  );
}
