export interface SubjectSummary {
  id: string;
  code: string;
  name: string;
}

export interface FeeTemplateSummary {
  id: string;
  title: string;
  amountMinor: number;
}

export interface CatalogOverview {
  subjects: SubjectSummary[];
  feeTemplates: FeeTemplateSummary[];
}

export interface CreateSubjectPayload {
  code: string;
  name: string;
}

export interface CreateFeeTemplatePayload {
  title: string;
  amountInr: number;
}
