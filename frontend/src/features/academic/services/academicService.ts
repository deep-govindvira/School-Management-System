import { httpRequest } from '../../../services/api';
import type {
  AcademicYearDto,
  AllocationDto,
  GradeLevelDto,
  HomeworkDto,
  SectionDto,
  SubjectDto,
  TermDto,
  TimetableSlotDto,
} from '../types';

export const academicService = {
  listAcademicYears: () => httpRequest<AcademicYearDto[]>('/api/v1/academic/years'),
  createAcademicYear: (campusId: string, name: string, startDate: string, endDate: string) =>
    httpRequest<AcademicYearDto>('/api/v1/academic/years', {
      method: 'POST',
      body: JSON.stringify({ campusId, name, startDate, endDate }),
    }),
  activateAcademicYear: (yearId: string) =>
    httpRequest<AcademicYearDto>(`/api/v1/academic/years/${yearId}/activate`, { method: 'POST' }),

  listTerms: () => httpRequest<TermDto[]>('/api/v1/academic/terms'),
  toggleTermLock: (termId: string, locked: boolean) =>
    httpRequest<TermDto>(`/api/v1/academic/terms/${termId}/lock?locked=${locked}`, { method: 'POST' }),

  listGrades: () => httpRequest<GradeLevelDto[]>('/api/v1/academic/grades'),
  listSections: () => httpRequest<SectionDto[]>('/api/v1/academic/sections'),
  createSection: (academicYearId: string, gradeLevelId: string, name: string, capacity: number) =>
    httpRequest<SectionDto>('/api/v1/academic/sections', {
      method: 'POST',
      body: JSON.stringify({ academicYearId, gradeLevelId, name, capacity }),
    }),

  listSubjects: () => httpRequest<SubjectDto[]>('/api/v1/academic/subjects'),
  createSubject: (code: string, name: string, isElective = false) =>
    httpRequest<SubjectDto>('/api/v1/academic/subjects', {
      method: 'POST',
      body: JSON.stringify({ code, name, isElective }),
    }),

  listAllocations: () => httpRequest<AllocationDto[]>('/api/v1/academic/allocations'),
  assignTeacher: (academicYearId: string, sectionId: string, subjectId: string, teacherId: string) =>
    httpRequest<AllocationDto>('/api/v1/academic/allocations', {
      method: 'POST',
      body: JSON.stringify({ academicYearId, sectionId, subjectId, teacherId }),
    }),

  listTimetable: (sectionId?: string) =>
    httpRequest<TimetableSlotDto[]>(
      sectionId ? `/api/v1/academic/timetable?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/academic/timetable'
    ),
  upsertTimetableSlot: (payload: {
    sectionId: string;
    subjectId: string;
    teacherId: string;
    dayOfWeek: string;
    periodNo: number;
    startTime: string;
    endTime: string;
    room?: string;
  }) =>
    httpRequest<TimetableSlotDto>('/api/v1/academic/timetable', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listHomework: () => httpRequest<HomeworkDto[]>('/api/v1/academic/homework'),
  createHomework: (sectionSubjectId: string, title: string, description: string, dueDate: string) =>
    httpRequest<HomeworkDto>('/api/v1/academic/homework', {
      method: 'POST',
      body: JSON.stringify({ sectionSubjectId, title, description, dueDate }),
    }),
};
