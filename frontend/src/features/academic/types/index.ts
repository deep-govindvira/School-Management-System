export interface AcademicYearDto {
  id: string;
  campusId: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface TermDto {
  id: string;
  academicYearId: string;
  name: string;
  sequenceOrder: number;
  startDate: string;
  endDate: string;
  isLocked: boolean;
}

export interface GradeLevelDto {
  id: string;
  campusId: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface SectionDto {
  id: string;
  academicYearId: string;
  gradeLevelId: string;
  gradeName: string;
  name: string;
  capacity: number;
  homeroomTeacher: string | null;
}

export interface SubjectDto {
  id: string;
  code: string;
  name: string;
  isElective: boolean;
}

export interface AllocationDto {
  id: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
}

export interface TimetableSlotDto {
  id: string;
  sectionId: string;
  sectionName: string;
  subjectName: string;
  teacherName: string;
  dayOfWeek: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  room: string | null;
}

export interface HomeworkDto {
  id: string;
  sectionSubjectId: string;
  sectionName: string;
  subjectName: string;
  title: string;
  description: string;
  dueDate: string;
  assignedBy: string;
}
