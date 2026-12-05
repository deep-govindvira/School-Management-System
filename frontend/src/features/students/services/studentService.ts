import { httpRequest } from '../../../services/api';
import type { PresignedDownloadResponse, PresignedUploadResponse } from '../../../types/api';
import type { EnrollStudentPayload, StudentRowDto } from '../types';

export const studentService = {
  listStudents: (sectionId?: string) =>
    httpRequest<StudentRowDto[]>(
      sectionId ? `/api/v1/students?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/students'
    ),

  enrollStudent: (payload: EnrollStudentPayload) =>
    httpRequest<StudentRowDto>('/api/v1/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  presignUpload: (module: 'students' | 'leave-requests' | 'assignments', fileName: string, contentType: string) =>
    httpRequest<PresignedUploadResponse>('/api/v1/documents/presign-upload', {
      method: 'POST',
      body: JSON.stringify({ module, fileName, contentType }),
    }),

  presignDownload: (objectKey: string) =>
    httpRequest<PresignedDownloadResponse>(
      `/api/v1/documents/presign-download?objectKey=${encodeURIComponent(objectKey)}`
    ),
};
