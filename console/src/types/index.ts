export type JobType = 'stt' | 'ocr' | 'tts';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Job {
  id: string;
  type: JobType;
  status: JobStatus;
  params: Record<string, any>;
  result?: {
    transcript?: string;
    textUrl?: string;
    tableUrls?: string[];
    summary?: string;
  };
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FileUploadResponse {
  fileId: string;
  uploadUrl: string;
  expiresIn: number;
}

export interface FileDownloadResponse {
  fileId: string;
  downloadUrl: string;
  expiresIn: number;
}

export interface ApiKeyInfo {
  id: string;
  name: string;
  key: string;
  createdAt: string;
}

export interface UsageStats {
  sttMinutes: number;
  ocrPages: number;
  ttsCharacters: number;
  summaryJobs: number;
  period: string;
}
