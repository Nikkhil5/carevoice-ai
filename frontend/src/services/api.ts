import type {
  AgentInfoResponse,
  CreateSessionResponse,
  DemoBookingsResponse,
  HealthResponse,
  SendMessageResponse,
  TtsSpeaker,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';
const DEFAULT_TIMEOUT_MS = 50000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (body?.detail) detail = String(body.detail);
      } catch {
        // ignore JSON parse error
      }
      throw new ApiError(detail, res.status);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out or was cancelled', 408);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export const api = {
  getHealth: () => requestJson<HealthResponse>('/health', { method: 'GET' }, 10000),
  getAgentInfo: () => requestJson<AgentInfoResponse>('/api/agent/info', { method: 'GET' }, 15000),
  getBookings: () => requestJson<DemoBookingsResponse>('/api/bookings', { method: 'GET' }, 10000),
  createSession: () => requestJson<CreateSessionResponse>('/api/sessions', { method: 'POST' }, 20000),
  sendMessage: (sessionId: string, message: string, signal?: AbortSignal) =>
    requestJson<SendMessageResponse>(
      `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
        signal,
      },
    ),
  streamTts: async (
    text: string,
    speaker: TtsSpeaker = 'aparna_hi_customer',
    signal?: AbortSignal,
  ): Promise<Blob> => {
    const timeoutController = new AbortController();
    const timer = window.setTimeout(() => timeoutController.abort(), 6000);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutController.signal])
      : timeoutController.signal;
    try {
      const res = await fetch(`${API_BASE}/api/tts/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, speaker }),
        signal: combinedSignal,
      });
      if (!res.ok) {
        throw new ApiError(`TTS stream failed (${res.status})`, res.status);
      }
      return await res.blob();
    } finally {
      window.clearTimeout(timer);
    }
  },
  transcribeAudio: async (audioBlob: Blob, filename = 'recording.webm'): Promise<string> => {
    const form = new FormData();
    form.append('file', audioBlob, filename);
    const res = await fetch(`${API_BASE}/api/stt`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      throw new ApiError(`STT failed (${res.status})`, res.status);
    }
    const data = (await res.json()) as { transcript?: string };
    return (data.transcript ?? '').trim();
  },
};
