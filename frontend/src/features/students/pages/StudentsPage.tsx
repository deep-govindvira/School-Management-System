import { useState } from 'react';
import { Button } from '../../../components/common/Button';
import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { EnrollStudentForm } from '../components/EnrollStudentForm';
import { StudentTable } from '../components/StudentTable';
import { useStudents } from '../hooks/useStudents';

export function StudentsPage() {
  const { hasPerm } = useAuth();
  const { sections, selectedSectionId, setSelectedSectionId, notifyError } = useWorkspace();
  const { students, loading, enrollStudent, openDocument } = useStudents();
  const [showEnrollForm, setShowEnrollForm] = useState(false);

  return (
    <>
      <Loader loading={loading} message="Loading students..." />

      {hasPerm('STUDENT_WRITE') && (
        <div className="d-flex justify-content-end mb-3">
          <Button
            variant={showEnrollForm ? 'default' : 'primary'}
            onClick={() => setShowEnrollForm((v) => !v)}
          >
            {showEnrollForm ? 'Hide Admission Form' : '+ Add New Student'}
          </Button>
        </div>
      )}

      {hasPerm('STUDENT_WRITE') && showEnrollForm && (
        <EnrollStudentForm
          sections={sections}
          selectedSectionId={selectedSectionId}
          onChangeSection={setSelectedSectionId}
          onEnroll={async (payload) => {
            try {
              await enrollStudent(payload);
              setShowEnrollForm(false);
            } catch (err) {
              notifyError(err);
            }
          }}
        />
      )}

      <StudentTable
        students={students}
        onViewDocument={(key) => void openDocument(key).catch(notifyError)}
      />
    </>
  );
}
