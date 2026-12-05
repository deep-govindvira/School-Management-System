export interface ProblemDetailError {
  title?: string;
  detail?: string;
  message?: string;
  status?: number;
}

export interface PresignedUploadResponse {
  url: string;
  objectKey: string;
  expiresInSeconds: number;
}

export interface PresignedDownloadResponse {
  url: string;
  objectKey: string;
}
