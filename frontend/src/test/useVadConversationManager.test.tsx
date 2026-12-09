import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useVadConversationManager } from '../hooks/useVadConversationManager';
import { api } from '../services/api';

const mockStopAllTts = vi.fn();
const mockPlay = vi.fn(async () => true);
const mockVadStart = vi.fn(async () => true);
const mockVadStop = vi.fn(async () => {});
const mockSttStart = vi.fn(async () => true);
const mockSttAbort = vi.fn();

let vadCallbacks: {
  onSpeechStart?: () => void;
  onSpeechEnd?: (audio: Float32Array) => void;
} = {};

let sttCallbacks: {
  onFinal?: (text: string, startMs: number, endMs: number) => void;
} = {};

vi.mock('../hooks/useAudioPlayer', () => ({
  useAudioPlayer: () => ({
    status: 'idle',
    isPlaying: false,
    error: null,
    play: mockPlay,
    stopAllTts: mockStopAllTts,
  }),
}));

vi.mock('../hooks/useVoiceActivity', () => ({
  useVoiceActivity: (opts: typeof vadCallbacks) => {
    vadCallbacks = opts;
    return {
      status: 'listening',
      statusLabel: 'Listening',
      error: null,
      start: mockVadStart,
      stop: mockVadStop,
    };
  },
}));

vi.mock('../hooks/useSpeechRecognition', () => ({
  useSpeechRecognition: (opts: typeof sttCallbacks) => {
    sttCallbacks = opts;
    return {
      isSupported: true,
      isListening: true,
      interimTranscript: '',
      permission: 'granted',
      error: null,
      start: mockSttStart,
      stop: vi.fn(),
      abort: mockSttAbort,
    };
  },
}));

vi.mock('../hooks/useSpeechSynthesis', () => ({
  useSpeechSynthesis: () => ({
    isSupported: true,
    voices: [],
    selectedVoice: null,
    setSelectedVoice: vi.fn(),
    isSpeaking: false,
    speak: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
  }),
}));

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    api: {
      getHealth: vi.fn(),
      getAgentInfo: vi.fn(),
      createSession: vi.fn(),
      sendMessage: vi.fn(),
      streamTts: vi.fn(),
    },
  };
});

describe('Phase C — useVadConversationManager (?mode=vad)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vadCallbacks = {};
    sttCallbacks = {};

    vi.mocked(api.getHealth).mockResolvedValue({
      status: 'ok',
      database: 'ok',
      agentplace_mcp: 'ok',
      mcp_latency_ms: 35,
    });
    vi.mocked(api.createSession).mockResolvedValue({
      session_id: 'vad-sess-1',
      status: 'active',
      created_at: new Date().toISOString(),
    });
    vi.mocked(api.streamTts).mockResolvedValue({
      arrayBuffer: async () => new ArrayBuffer(8),
    } as unknown as Blob);
  });

  it('calls stopAllTts on VAD speechStart, waits for speechEnd before submitting, and plays response', async () => {
    vi.mocked(api.sendMessage).mockResolvedValueOnce({
      session_id: 'vad-sess-1',
      reply: 'Sure, which date for Dental Checkup?',
      spoken_reply: 'Sure, which date for Dental Checkup?',
      mcp_latency_ms: 900,
      total_latency_ms: 910,
      timestamp: new Date().toISOString(),
    });

    const { result } = renderHook(() => useVadConversationManager());

    await act(async () => {
      await result.current.startConversation();
    });

    // User starts speaking -> immediate stopAllTts()
    act(() => {
      vadCallbacks.onSpeechStart?.();
    });
    expect(mockStopAllTts).toHaveBeenCalledTimes(1);

    // STT emits final while VAD speech is still active -> must NOT submit yet
    act(() => {
      sttCallbacks.onFinal?.('I want a Dental Checkup', 100, 300);
    });
    expect(api.sendMessage).not.toHaveBeenCalled();

    // VAD speechEnd fires -> now submits complete utterance
    await act(async () => {
      vadCallbacks.onSpeechEnd?.(new Float32Array([0.1]));
    });

    await waitFor(() => {
      expect(api.sendMessage).toHaveBeenCalledWith(
        'vad-sess-1',
        'I want a Dental Checkup',
        expect.any(AbortSignal),
      );
    });
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(result.current.booking.service).toBe('Dental Check-up');
  });

  it('discards stale responses on repeated interruptions while preserving session and booking state', async () => {
    let resolveTurn1!: (v: Awaited<ReturnType<typeof api.sendMessage>>) => void;
    vi.mocked(api.sendMessage)
      .mockImplementationOnce(
        () =>
          new Promise((res) => {
            resolveTurn1 = res;
          }),
      )
      .mockResolvedValueOnce({
        session_id: 'vad-sess-1',
        reply: 'Switched to Eye Checkup.',
        spoken_reply: 'Switched to Eye Checkup.',
        mcp_latency_ms: 850,
        total_latency_ms: 860,
        timestamp: new Date().toISOString(),
      });

    const { result } = renderHook(() => useVadConversationManager());
    await act(async () => {
      await result.current.startConversation();
    });

    // Turn 1 starts processing
    act(() => {
      vadCallbacks.onSpeechStart?.();
      sttCallbacks.onFinal?.('Book Dental Checkup', 100, 250);
      vadCallbacks.onSpeechEnd?.(new Float32Array([0.1]));
    });

    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1));

    // Repeated interruption before Turn 1 finishes
    act(() => {
      vadCallbacks.onSpeechStart?.();
      sttCallbacks.onFinal?.('Wait, Eye Checkup instead', 300, 500);
    });
    await act(async () => {
      vadCallbacks.onSpeechEnd?.(new Float32Array([0.1]));
    });

    // Resolve stale Turn 1 -> must be ignored
    await act(async () => {
      resolveTurn1({
        session_id: 'vad-sess-1',
        reply: 'STALE DENTAL REPLY',
        spoken_reply: 'STALE DENTAL REPLY',
        mcp_latency_ms: 1500,
        total_latency_ms: 1510,
        timestamp: new Date().toISOString(),
      });
    });

    expect(result.current.messages.some((m) => m.content === 'STALE DENTAL REPLY')).toBe(false);
    expect(result.current.messages.some((m) => m.content === 'Switched to Eye Checkup.')).toBe(true);
    expect(result.current.booking.service).toBe('Eye Check-up');
    expect(result.current.sessionId).toBe('vad-sess-1');
    expect(mockStopAllTts.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('asks politely after 5 seconds of silence in LISTENING state and stops if user speaks', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result } = renderHook(() => useVadConversationManager());

    await act(async () => {
      await result.current.startConversation();
    });

    await act(async () => {
      vi.advanceTimersByTime(5100);
    });

    await waitFor(() => {
      expect(
        result.current.messages.some((m) => m.content.includes("I'm still here")),
      ).toBe(true);
    });
    expect(mockPlay).toHaveBeenCalledTimes(1);

    // User interrupts the nudge -> stopAllTts called immediately
    act(() => {
      vadCallbacks.onSpeechStart?.();
    });
    expect(mockStopAllTts).toHaveBeenCalled();

    vi.useRealTimers();
  });
});
