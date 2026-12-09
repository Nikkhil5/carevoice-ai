import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../services/api';
import type {
  BookingSummary,
  ChatMessage,
  ConversationState,
  HealthcareService,
  LatencyMetrics,
  TtsSpeaker,
} from '../types';
import { useAudioPlayer } from './useAudioPlayer';
import { useSpeechRecognition } from './useSpeechRecognition';
import { useSpeechSynthesis } from './useSpeechSynthesis';

const INITIAL_BOOKING: BookingSummary = {
  service: null,
  preferredSpecialist: null,
  patientName: null,
  preferredDate: null,
  preferredTime: null,
  confirmationStatus: 'Pending',
};

const INITIAL_METRICS: LatencyMetrics = {
  sttMs: null,
  backendRequestMs: null,
  mcpLatencyMs: null,
  ttsStartupMs: null,
  endToEndMs: null,
};

/**
 * Parses service, patient name (including standalone and assistant-acknowledged
 * full names), preferred date, and time from conversation turns without
 * fabricating confirmed hospital reservations.
 */
function extractBookingUpdates(
  text: string,
  prev: BookingSummary,
  role: 'user' | 'assistant' = 'user',
): BookingSummary {
  const lower = text.toLowerCase();
  let service: HealthcareService = prev.service;
  let preferredSpecialist: string | null = prev.preferredSpecialist ?? null;
  if (lower.includes('preventive health') || lower.includes('preventive')) {
    service = 'Preventive Health Consultation';
    preferredSpecialist = 'Dr. Meera Kapoor';
  } else if (lower.includes('fever') || lower.includes('cold') || lower.includes('cough')) {
    service = 'Fever, Cold & Cough Consultation';
    preferredSpecialist = 'Dr. Meera Kapoor';
  } else if (lower.includes('dental check-up') || lower.includes('dental checkup') || lower.includes('dental')) {
    service = 'Dental Check-up';
    preferredSpecialist = 'Dr. Arjun Malhotra';
  } else if (lower.includes('eye check-up') || lower.includes('eye checkup') || lower.includes('eye')) {
    service = 'Eye Check-up';
    preferredSpecialist = 'Dr. Sara Thomas';
  } else if (lower.includes('general consultation') || lower.includes('general')) {
    service = 'General Consultation';
    preferredSpecialist = 'Dr. Meera Kapoor';
  }

  if (lower.includes('meera kapoor')) {
    preferredSpecialist = 'Dr. Meera Kapoor';
  } else if (lower.includes('arjun malhotra')) {
    preferredSpecialist = 'Dr. Arjun Malhotra';
  } else if (lower.includes('sara thomas')) {
    preferredSpecialist = 'Dr. Sara Thomas';
  }

  let patientName = prev.patientName;
  const explicitNameMatch = text.match(
    /(?:my full name is|my name is|full name:|name:|i am|this is|name to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i,
  );
  const assistantAckMatch =
    role === 'assistant'
      ? text.match(/(?:thanks|thank you|got it),?\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})[.,!]/i)
      : null;
  const standaloneNameMatch =
    role === 'user' &&
    !/\b(general|dental|eye|checkup|consultation|book|appointment|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hello|hi|wait|sorry|yes|no)\b/i.test(
      text,
    )
      ? text.trim().match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\.?$/)
      : null;

  const matchedName =
    explicitNameMatch?.[1] ?? assistantAckMatch?.[1] ?? standaloneNameMatch?.[1];
  if (matchedName) {
    const cleaned = matchedName.trim();
    if (cleaned.split(/\s+/).length >= (prev.patientName ? 2 : 1)) {
      patientName = cleaned;
    } else if (!prev.patientName) {
      patientName = cleaned;
    }
  }

  let preferredDate = prev.preferredDate;
  const dateMatch = text.match(
    /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i,
  );
  if (dateMatch?.[1]) {
    preferredDate = dateMatch[1];
  }

  let preferredTime = prev.preferredTime;
  const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (timeMatch?.[1]) {
    preferredTime = timeMatch[1].toUpperCase();
  }

  const confirmationStatus =
    lower.includes('test booking') || lower.includes('test-only demo booking')
      ? 'Test Booking Prepared'
      : service || patientName || preferredDate || preferredTime
        ? 'In Progress'
        : prev.confirmationStatus;

  return {
    service,
    preferredSpecialist,
    patientName,
    preferredDate,
    preferredTime,
    confirmationStatus,
  };
}

/**
 * Orchestrates the custom voice pipeline (?mode=custom):
 * - Reuses one FastAPI/Agentplace session per conversation
 * - Prevents duplicate in-flight message submissions
 * - Streams Sarvam Bulbul v4 Flash MP3 audio with Browser SpeechSynthesis fallback
 * - Supports immediate interruption via AbortController + turnIdRef gating
 */
export function useConversationManager() {
  const [state, setState] = useState<ConversationState>('IDLE');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [booking, setBooking] = useState<BookingSummary>(INITIAL_BOOKING);
  const [metrics, setMetrics] = useState<LatencyMetrics>(INITIAL_METRICS);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean | null>(null);
  const [isAgentConnected, setIsAgentConnected] = useState<boolean | null>(null);
  const [ttsSpeaker, setTtsSpeaker] = useState<TtsSpeaker>('aparna_hi_customer');
  const [activeTtsProvider, setActiveTtsProvider] = useState<'sarvam' | 'browser' | null>(null);

  const sessionIdRef = useRef<string | null>(null);
  const activeConversationRef = useRef(false);
  const turnIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const inFlightTextRef = useRef<string | null>(null);

  const tts = useSpeechSynthesis({ rate: 1.0, pitch: 1.0 });
  const player = useAudioPlayer();

  const stopAllTts = useCallback(() => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    player.stopAllTts();
    tts.cancel();
  }, [player, tts]);

  // Health check on mount
  const checkHealth = useCallback(async () => {
    try {
      const health = await api.getHealth();
      setIsBackendConnected(health.database === 'ok');
      setIsAgentConnected(health.agentplace_mcp === 'ok');
    } catch {
      setIsBackendConnected(false);
      setIsAgentConnected(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const ensureSession = useCallback(async (): Promise<string> => {
    if (sessionIdRef.current) return sessionIdRef.current;
    const created = await api.createSession();
    sessionIdRef.current = created.session_id;
    setSessionId(created.session_id);
    return created.session_id;
  }, []);

  const submitMessage = useCallback(
    async (text: string, sttStartMs?: number, sttEndMs?: number) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      // Prevent duplicate submission of identical in-flight message
      if (inFlightTextRef.current === trimmed) return;

      inFlightTextRef.current = trimmed;
      const currentTurn = ++turnIdRef.current;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Cancel any ongoing TTS before processing
      stopAllTts();
      setErrorMessage(null);
      setState('PROCESSING');

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${currentTurn}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setBooking((prev) => extractBookingUpdates(trimmed, prev, 'user'));

      const sttDuration =
        sttStartMs !== undefined && sttEndMs !== undefined
          ? Math.round((sttEndMs - sttStartMs) * 100) / 100
          : null;
      const reqStart = performance.now();

      try {
        const sid = await ensureSession();
        const res = await api.sendMessage(sid, trimmed, controller.signal);

        // Ignore stale response if user interrupted
        if (turnIdRef.current !== currentTurn) return;

        const reqEnd = performance.now();
        const backendRequestMs = Math.round((reqEnd - reqStart) * 100) / 100;

        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}-${currentTurn}`,
          role: 'assistant',
          content: res.reply,
          timestamp: res.timestamp,
          mcpLatencyMs: res.mcp_latency_ms,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setBooking((prev) => extractBookingUpdates(res.reply, prev, 'assistant'));

        const speechText = res.spoken_reply || res.reply;
        setState('SPEAKING');

        const recordTtsStart = (ttsStartMs: number) => {
          if (turnIdRef.current !== currentTurn) return;
          const ttsStartupMs = Math.round((ttsStartMs - reqEnd) * 100) / 100;
          const e2eOrigin = sttEndMs ?? reqStart;
          const endToEndMs = Math.round((ttsStartMs - e2eOrigin) * 100) / 100;
          setMetrics({
            sttMs: sttDuration,
            backendRequestMs,
            mcpLatencyMs: res.mcp_latency_ms,
            ttsStartupMs,
            endToEndMs,
          });
        };

        const onSpeechDone = () => {
          if (turnIdRef.current !== currentTurn) return;
          if (activeConversationRef.current) {
            setState('LISTENING');
            void sttRef.current.start();
          } else {
            setState('IDLE');
          }
        };

        const ttsController = new AbortController();
        ttsAbortRef.current = ttsController;

        if (ttsSpeaker === 'fast_browser') {
          setActiveTtsProvider('browser');
          tts.speak(speechText, {
            onStart: recordTtsStart,
            onEnd: onSpeechDone,
            onError: onSpeechDone,
          });
          return;
        }

        // Split into first sentence + remaining text so Sentence 1 plays immediately
        // (~1s) while the rest downloads sequentially without Sarvam concurrency contention.
        const sentences = speechText
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const chunks =
          sentences.length > 1
            ? [sentences[0], sentences.slice(1).join(' ')]
            : [speechText];

        try {
          const seqId = player.beginSequence();
          setActiveTtsProvider('sarvam');

          for (let i = 0; i < chunks.length; i += 1) {
            const blob = await api.streamTts(chunks[i], ttsSpeaker, ttsController.signal);
            if (turnIdRef.current !== currentTurn) return;
            const buf = await blob.arrayBuffer();
            if (turnIdRef.current !== currentTurn) return;

            const ok = await player.enqueue(seqId, buf, {
              isFirst: i === 0,
              isLast: i === chunks.length - 1,
              onStart: () => recordTtsStart(performance.now()),
              onEnd: onSpeechDone,
              onError: onSpeechDone,
            });
            if (!ok) {
              throw new Error('Web Audio playback failed');
            }
          }
        } catch {
          if (turnIdRef.current !== currentTurn) return;
          player.stopAllTts();
          setActiveTtsProvider('browser');
          tts.speak(speechText, {
            onStart: recordTtsStart,
            onEnd: onSpeechDone,
            onError: onSpeechDone,
          });
        }
      } catch (err) {
        if (turnIdRef.current !== currentTurn) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to reach CareVoice backend. Please try again.';
        setErrorMessage(msg);
        setState('ERROR');
      } finally {
        if (inFlightTextRef.current === trimmed) {
          inFlightTextRef.current = null;
        }
      }
    },
    [ensureSession, player, stopAllTts, tts, ttsSpeaker],
  );

  const stt = useSpeechRecognition({
    lang: 'en-IN',
    onFinal: (transcript, startMs, endMs) => {
      void submitMessage(transcript, startMs, endMs);
    },
    onError: (code) => {
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        activeConversationRef.current = false;
        setState('IDLE');
      }
    },
  });

  const sttRef = useRef(stt);
  sttRef.current = stt;

  const startConversation = useCallback(async () => {
    activeConversationRef.current = true;
    setErrorMessage(null);
    try {
      await ensureSession();
      const started = await stt.start();
      if (started) {
        setState('LISTENING');
      } else {
        activeConversationRef.current = false;
        setState('IDLE');
      }
    } catch (err) {
      activeConversationRef.current = false;
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start session');
      setState('ERROR');
    }
  }, [ensureSession, stt]);

  const stopConversation = useCallback(() => {
    activeConversationRef.current = false;
    turnIdRef.current += 1;
    abortControllerRef.current?.abort();
    stt.abort();
    stopAllTts();
    setState('IDLE');
  }, [stopAllTts, stt]);

  const interruptAndSpeak = useCallback(async () => {
    turnIdRef.current += 1;
    abortControllerRef.current?.abort();
    stopAllTts();
    activeConversationRef.current = true;
    const started = await stt.start();
    setState(started ? 'LISTENING' : 'IDLE');
  }, [stopAllTts, stt]);

  return {
    state,
    sessionId,
    messages,
    booking,
    metrics,
    errorMessage,
    isBackendConnected,
    isAgentConnected,
    ttsSpeaker,
    setTtsSpeaker,
    activeTtsProvider,
    stt,
    tts,
    startConversation,
    stopConversation,
    interruptAndSpeak,
    submitMessage,
    checkHealth,
  };
}
