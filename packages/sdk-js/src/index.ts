import WebSocket from 'ws';

export interface VoiceDocAIConfig {
  apiKey: string;
  apiEndpoint?: string;
  wsEndpoint?: string;
}

export interface Job {
  id: string;
  type: 'stt' | 'ocr' | 'tts';
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  result?: any;
  error?: string;
}

export class VoiceDocAIClient {
  private apiKey: string;
  private apiEndpoint: string;
  private wsEndpoint: string;

  constructor(config: VoiceDocAIConfig) {
    this.apiKey = config.apiKey;
    this.apiEndpoint = config.apiEndpoint || 'https://api.voicedocai.com';
    this.wsEndpoint = config.wsEndpoint || 'wss://stream.voicedocai.com';
  }

  async createJob(type: 'stt' | 'ocr' | 'tts', params: any, inputFileId?: string): Promise<Job> {
    const response = await fetch(`${this.apiEndpoint}/v1/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({ type, params, inputFileId }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    return response.json();
  }

  async getJob(jobId: string): Promise<Job> {
    const response = await fetch(`${this.apiEndpoint}/v1/jobs/${jobId}`, {
      headers: {
        'X-Api-Key': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    return response.json();
  }

  async uploadFile(kind: 'audio' | 'image' | 'pdf', file: Buffer, fileName: string): Promise<string> {
    // Request presigned upload URL
    const response = await fetch(`${this.apiEndpoint}/v1/files`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        kind,
        fileName,
        contentType: getContentType(fileName),
      }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const { fileId, uploadUrl } = await response.json();

    // Upload file to S3
    await fetch(uploadUrl, {
      method: 'PUT',
      body: file,
      headers: {
        'Content-Type': getContentType(fileName),
      },
    });

    return fileId;
  }

  async downloadFile(fileId: string): Promise<string> {
    const response = await fetch(`${this.apiEndpoint}/v1/files/${fileId}`, {
      headers: {
        'X-Api-Key': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const { downloadUrl } = await response.json();
    return downloadUrl;
  }

  async synthesizeSpeech(text: string, options?: { voiceId?: string; engine?: string }): Promise<string> {
    const response = await fetch(`${this.apiEndpoint}/v1/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({
        text,
        ...options,
      }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const { fileId } = await response.json();
    return fileId;
  }

  async registerWebhook(url: string): Promise<{ id: string; secret: string }> {
    const response = await fetch(`${this.apiEndpoint}/v1/webhooks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({ url }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    return response.json();
  }

  connectRealtime(options?: { language?: string; sampleRate?: number }): RealtimeSession {
    return new RealtimeSession(this.wsEndpoint, this.apiKey, options);
  }
}

export class RealtimeSession {
  private ws: WebSocket;
  private handlers: Map<string, Function[]> = new Map();

  constructor(wsEndpoint: string, apiKey: string, options?: { language?: string; sampleRate?: number }) {
    this.ws = new WebSocket(`${wsEndpoint}?api_key=${apiKey}`);

    this.ws.on('open', () => {
      this.emit('connected', {});
      if (options) {
        this.send({ type: 'start', ...options });
      }
    });

    this.ws.on('message', (data: WebSocket.Data) => {
      const message = JSON.parse(data.toString());
      this.emit(message.type, message);
    });

    this.ws.on('error', (error) => {
      this.emit('error', error);
    });

    this.ws.on('close', () => {
      this.emit('close', {});
    });
  }

  on(event: string, handler: Function) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);
  }

  private emit(event: string, data: any) {
    const handlers = this.handlers.get(event) || [];
    handlers.forEach((handler) => handler(data));
  }

  sendAudio(audioData: Buffer) {
    this.ws.send(audioData);
  }

  send(message: any) {
    this.ws.send(JSON.stringify(message));
  }

  stop() {
    this.send({ type: 'stop' });
  }

  close() {
    this.ws.close();
  }
}

function getContentType(fileName: string): string {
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
