export interface StudentRowDto {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string | null;
  photoS3Key: string | null;
  status: string;
  enrollmentId: string | null;
  sectionId: string | null;
  sectionName: string | null;
  rollNumber: string | null;
}

export interface EnrollStudentPayload {
  admissionNo: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  academicYearId: string;
  sectionId: string;
  guardianEmail?: string;
  photoS3Key?: string;
}
