export interface ClassOption {
  id: string;
  label: string;
}

export interface AssignmentSummary {
  id: string;
  classId: string;
  className: string;
  subjectName: string;
  title: string;
  description: string | null;
  dueDate: string;
  assignedByName: string;
  createdByMe: boolean;
}

export interface AssignmentsOverview {
  assignments: AssignmentSummary[];
  classes: ClassOption[];
}

export interface CreateAssignmentPayload {
  classId: string;
  subjectName: string;
  title: string;
  description: string | null;
  dueDate: string;
}
