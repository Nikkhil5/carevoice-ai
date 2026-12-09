import { useCallback, useEffect, useRef, useState } from 'react';
import { utils } from '@ricky0123/vad-web';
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
import { useVoiceActivity } from './useVoiceActivity';

const INITIAL_BOOKING: BookingSummary = {
  service: null,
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
    patientName = matchedName.trim();
  }

  let preferredDate = prev.preferredDate;
  const dateMatch = text.match(
    /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i,
  );
  if (dateMatch?.[1]) preferredDate = dateMatch[1];

  let preferredTime = prev.preferredTime;
  const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (timeMatch?.[1]) preferredTime = timeMatch[1].toUpperCase();

  const confirmationStatus =
    lower.includes('test booking') || lower.includes('test-only demo booking')
      ? 'Test Booking Prepared'
      : service || patientName || preferredDate || preferredTime
        ? 'In Progress'
        : prev.confirmationStatus;

  return { service, preferredSpecialist, patientName, preferredDate, preferredTime, confirmationStatus };
}

/**
 * Phase C full-duplex VAD + Web Audio orchestrator for ?mode=vad.
 */
export function useVadConversationManager() {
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
  const turnIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speechActiveRef = useRef(false);
  const nudgedThisTurnRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const pendingUtteranceRef = useRef<{ text: string; startMs?: number; endMs?: number } | null>(
    null,
  );

  const player = useAudioPlayer();
  const fallbackTts = useSpeechSynthesis({ rate: 1.0, pitch: 1.0 });

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopAllAudioAndRequests = useCallback(() => {
    clearSilenceTimer();
    turnIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    player.stopAllTts();
    fallbackTts.cancel();
  }, [clearSilenceTimer, fallbackTts, player]);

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

      nudgedThisTurnRef.current = false;
      stopAllAudioAndRequests();
      const currentTurn = turnIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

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

        // Discard stale response if user interrupted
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

        const onDone = () => {
          if (turnIdRef.current !== currentTurn) return;
          setState(vadRef.current.status === 'idle' ? 'IDLE' : 'LISTENING');
        };

        const ttsController = new AbortController();
        ttsAbortRef.current = ttsController;

        try {
          const blob = await api.streamTts(speechText, ttsSpeaker, ttsController.signal);
          if (turnIdRef.current !== currentTurn) return;
          const buf = await blob.arrayBuffer();
          if (turnIdRef.current !== currentTurn) return;

          setActiveTtsProvider('sarvam');
          await player.play(buf, {
            onStart: () => recordTtsStart(performance.now()),
            onEnd: onDone,
            onError: onDone,
          });
        } catch {
          if (turnIdRef.current !== currentTurn) return;
          setActiveTtsProvider('browser');
          fallbackTts.speak(speechText, {
            onStart: recordTtsStart,
            onEnd: onDone,
            onError: onDone,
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
      }
    },
    [ensureSession, fallbackTts, player, stopAllAudioAndRequests, ttsSpeaker],
  );

  const stt = useSpeechRecognition({
    lang: 'en-IN',
    disableSarvamRecorder: true,
    onFinal: (transcript, startMs, endMs) => {
      if (speechActiveRef.current) {
        // Wait for VAD onSpeechEnd before submitting
        pendingUtteranceRef.current = { text: transcript, startMs, endMs };
        return;
      }
      void submitMessage(transcript, startMs, endMs);
    },
  });

  const vad = useVoiceActivity({
    speechStartDebounceMs: 250,
    silenceHangoverMs: 700,
    onSpeechStart: () => {
      speechActiveRef.current = true;
      pendingUtteranceRef.current = null;
      // Immediate barge-in: stop all assistant audio & cancel in-flight requests
      nudgedThisTurnRef.current = false;
      stopAllAudioAndRequests();
      setState('LISTENING');
      if (!stt.isListening) {
        void stt.start();
      }
    },
    onSpeechEnd: async (audio: Float32Array) => {
      speechActiveRef.current = false;
      const pending = pendingUtteranceRef.current;
      pendingUtteranceRef.current = null;
      if (pending?.text) {
        void submitMessage(pending.text, pending.startMs, pending.endMs);
        return;
      }
      stt.abort();
      // Fallback to Sarvam STT when browser SpeechRecognition is unavailable or hit network error
      if (audio && audio.length > 0) {
        const sttStart = performance.now();
        setState('PROCESSING');
        try {
          const wavBuffer = utils.encodeWAV(audio);
          const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' });
          const transcript = await api.transcribeAudio(wavBlob, 'vad.wav');
          const sttEnd = performance.now();
          if (transcript) {
            void submitMessage(transcript, sttStart, sttEnd);
          } else {
            setState(vadRef.current.status === 'idle' ? 'IDLE' : 'LISTENING');
          }
        } catch {
          setState(vadRef.current.status === 'idle' ? 'IDLE' : 'LISTENING');
        }
      }
    },
  });

  const vadRef = useRef(vad);
  vadRef.current = vad;

  // 5-second human-like silence check-in when listening and user hasn't spoken
  useEffect(() => {
    clearSilenceTimer();
    if (state !== 'LISTENING' || speechActiveRef.current || nudgedThisTurnRef.current) {
      return;
    }

    silenceTimerRef.current = window.setTimeout(async () => {
      if (speechActiveRef.current || nudgedThisTurnRef.current) return;
      nudgedThisTurnRef.current = true;
      const nudgeText = "I'm still here, take your time. Whenever you're ready, just go ahead.";
      const currentTurn = turnIdRef.current;

      setMessages((prev) => [
        ...prev,
        {
          id: `nudge-${Date.now()}`,
          role: 'assistant',
          content: nudgeText,
          timestamp: new Date().toISOString(),
        },
      ]);
      setState('SPEAKING');

      const done = () => {
        if (turnIdRef.current === currentTurn) {
          setState(vadRef.current.status === 'idle' ? 'IDLE' : 'LISTENING');
        }
      };

      if (ttsSpeaker === 'fast_browser') {
        fallbackTts.speak(nudgeText, { onEnd: done, onError: done });
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      try {
        const blob = await api.streamTts(nudgeText, ttsSpeaker, controller.signal);
        if (turnIdRef.current !== currentTurn) return;
        const buf = await blob.arrayBuffer();
        if (turnIdRef.current !== currentTurn) return;
        await player.play(buf, { onEnd: done, onError: done });
      } catch {
        if (turnIdRef.current !== currentTurn) return;
        fallbackTts.speak(nudgeText, { onEnd: done, onError: done });
      }
    }, 5000);

    return clearSilenceTimer;
  }, [clearSilenceTimer, fallbackTts, player, state, ttsSpeaker]);

  const startConversation = useCallback(async () => {
    setErrorMessage(null);
    try {
      await ensureSession();
      const vadOk = await vad.start();
      if (vadOk) {
        await stt.start();
        setState('LISTENING');
      } else {
        setState('ERROR');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start VAD session');
      setState('ERROR');
    }
  }, [ensureSession, stt, vad]);

  const stopConversation = useCallback(() => {
    speechActiveRef.current = false;
    nudgedThisTurnRef.current = false;
    pendingUtteranceRef.current = null;
    stopAllAudioAndRequests();
    stt.abort();
    void vad.stop();
    setState('IDLE');
  }, [stopAllAudioAndRequests, stt, vad]);

  return {
    state,
    sessionId,
    messages,
    booking,
    metrics,
    errorMessage: errorMessage ?? vad.error,
    isBackendConnected,
    isAgentConnected,
    ttsSpeaker,
    setTtsSpeaker,
    activeTtsProvider,
    vadStatus: vad.statusLabel,
    stt,
    player,
    startConversation,
    stopConversation,
    interruptAndSpeak: stopAllAudioAndRequests,
    submitMessage,
  };
}
