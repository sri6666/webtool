export type JobType = 'stt' | 'ocr' | 'tts';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type FileKind = 'audio' | 'image' | 'pdf' | 'text' | 'audio_tts';
export type UserRole = 'owner' | 'admin' | 'member';

export interface Job {
  id: string;
  orgId: string;
  type: JobType;
  status: JobStatus;
  inputFileId?: string;
  outputFileId?: string;
  params: Record<string, any>;
  result?: Record<string, any>;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface File {
  id: string;
  orgId: string;
  kind: FileKind;
  s3Bucket: string;
  s3Key: string;
  bytes: number;
  sha256?: Buffer;
  createdAt: Date;
}

export interface Organization {
  id: string;
  name: string;
  createdAt: Date;
}

export interface User {
  id: string;
  orgId: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface ApiKey {
  id: string;
  orgId: string;
  name: string;
  keyHash: Buffer;
  rateLimitPerMin: number;
  createdAt: Date;
  revokedAt?: Date;
}

export interface Webhook {
  id: string;
  orgId: string;
  url: string;
  secret: Buffer;
  createdAt: Date;
}

export interface WebhookPayload {
  id: string;
  type: JobType;
  status: JobStatus;
  output?: Record<string, any>;
  timestamp: string;
  signature: string;
}
