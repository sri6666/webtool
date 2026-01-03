import axios, { AxiosInstance } from 'axios';
import type { Job, FileUploadResponse, FileDownloadResponse } from '../types';

class ApiService {
  private client: AxiosInstance;
  private apiKey: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_URL || 'https://api.voicedocai.com',
      timeout: 30000,
    });

    // Load API key from localStorage
    this.apiKey = localStorage.getItem('apiKey');
    if (this.apiKey) {
      this.setApiKey(this.apiKey);
    }
  }

  setApiKey(key: string) {
    this.apiKey = key;
    localStorage.setItem('apiKey', key);
    this.client.defaults.headers.common['X-Api-Key'] = key;
  }

  clearApiKey() {
    this.apiKey = null;
    localStorage.removeItem('apiKey');
    delete this.client.defaults.headers.common['X-Api-Key'];
  }

  getApiKey(): string | null {
    return this.apiKey;
  }

  // Files
  async requestFileUpload(kind: 'audio' | 'image' | 'pdf', fileName: string): Promise<FileUploadResponse> {
    const response = await this.client.post('/v1/files', {
      kind,
      fileName,
      contentType: this.getContentType(fileName),
    });
    return response.data;
  }

  async uploadFile(uploadUrl: string, file: File): Promise<void> {
    await axios.put(uploadUrl, file, {
      headers: {
        'Content-Type': file.type,
      },
    });
  }

  async requestFileDownload(fileId: string): Promise<FileDownloadResponse> {
    const response = await this.client.get(`/v1/files/${fileId}`);
    return response.data;
  }

  // Jobs
  async createJob(type: 'stt' | 'ocr' | 'tts', params: any, inputFileId?: string): Promise<Job> {
    const response = await this.client.post('/v1/jobs', {
      type,
      params,
      inputFileId,
    });
    return response.data;
  }

  async getJob(jobId: string): Promise<Job> {
    const response = await this.client.get(`/v1/jobs/${jobId}`);
    return response.data;
  }

  async listJobs(): Promise<Job[]> {
    const response = await this.client.get('/v1/jobs');
    return response.data;
  }

  // TTS
  async synthesizeSpeech(text: string, options?: { voiceId?: string; engine?: string }): Promise<{ fileId: string }> {
    const response = await this.client.post('/v1/tts', {
      text,
      ...options,
    });
    return response.data;
  }

  // Webhooks
  async registerWebhook(url: string): Promise<{ id: string; secret: string }> {
    const response = await this.client.post('/v1/webhooks', { url });
    return response.data;
  }

  private getContentType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const contentTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
      webm: 'audio/webm',
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
    };
    return contentTypes[ext || ''] || 'application/octet-stream';
  }
}

export const apiService = new ApiService();
