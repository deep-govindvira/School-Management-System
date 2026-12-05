import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { studentService } from '../services/studentService';
import type { StudentRowDto } from '../types';

export function useStudents() {
  const { hasPerm } = useAuth();
  const { years, selectedSectionId, notify, notifyError } = useWorkspace();
  const [students, setStudents] = useState<StudentRowDto[]>([]);
  const [loading, setLoading] = useState(false);

  const loadStudents = useCallback(async () => {
    if (!hasPerm('STUDENT_READ')) {
      setStudents([]);
      return;
    }
    setLoading(true);
    try {
      const list = await studentService.listStudents();
      setStudents(list);
    } finally {
      setLoading(false);
    }
  }, [hasPerm]);

  useEffect(() => {
    void loadStudents().catch(notifyError);
  }, [loadStudents, notifyError]);

  const enrollStudent = async (params: {
    admissionNo: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    sectionId: string;
    guardianEmail: string;
    photoFile: File | null;
  }) => {
    const activeSectionId = params.sectionId || selectedSectionId;
    if (!years[0] || !activeSectionId) return;

    let photoS3Key: string | undefined;
    if (params.photoFile) {
      const presigned = await studentService.presignUpload(
        'students',
        params.photoFile.name,
        params.photoFile.type || 'application/octet-stream'
      );
      await fetch(presigned.url, {
        method: 'PUT',
        headers: { 'Content-Type': params.photoFile.type || 'application/octet-stream' },
        body: params.photoFile,
      });
      photoS3Key = presigned.objectKey;
    }

    await studentService.enrollStudent({
      admissionNo: params.admissionNo,
      firstName: params.firstName,
      lastName: params.lastName,
      dateOfBirth: params.dateOfBirth,
      academicYearId: years[0].id,
      sectionId: activeSectionId,
      guardianEmail: params.guardianEmail || undefined,
      photoS3Key,
    });

    notify('success', 'Student enrolled successfully');
    await loadStudents();
  };

  const openDocument = async (objectKey: string) => {
    const res = await studentService.presignDownload(objectKey);
    window.open(res.url, '_blank');
  };

  return { students, loading, loadStudents, enrollStudent, openDocument };
}
