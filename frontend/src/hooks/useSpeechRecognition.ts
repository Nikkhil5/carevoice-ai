import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { MicPermissionState } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((ev: Event) => void) | null;
  onspeechstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseSpeechRecognitionOptions {
  lang?: string;
  disableSarvamRecorder?: boolean;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string, sttStartMs: number, sttEndMs: number) => void;
  onError?: (errorCode: string) => void;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions = {}) {
  const { lang = 'en-IN', disableSarvamRecorder = false, onInterim, onFinal, onError } = options;

  const isSupported = Boolean(getSpeechRecognitionCtor());
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [permission, setPermission] = useState<MicPermissionState>(
    isSupported ? 'prompt' : 'unsupported',
  );
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const recorderCleanupRef = useRef<(() => void) | null>(null);
  const useSarvamFallbackRef = useRef(false);
  const sttStartRef = useRef<number>(0);
  const lastFinalRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const mountedRef = useRef(true);

  const onInterimRef = useRef(onInterim);
  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);
  onInterimRef.current = onInterim;
  onFinalRef.current = onFinal;
  onErrorRef.current = onError;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimTranscript('');
    }
  }, []);

  const abort = useCallback(() => {
    recorderCleanupRef.current?.();
    recorderCleanupRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.ondataavailable = null;
      recorderRef.current.onstop = null;
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderStreamRef.current?.getTracks().forEach((t) => t.stop());
    recorderStreamRef.current = null;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimTranscript('');
    }
  }, []);

  const startSarvamRecorder = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      recorderStreamRef.current = stream;
      recorderChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recorderChunksRef.current.push(ev.data);
      };

      // Auto-stop recording after 1.3s of silence once speech has started
      let rafId = 0;
      let audioCtx: AudioContext | null = null;
      const cleanupAudioMonitor = () => {
        if (rafId) cancelAnimationFrame(rafId);
        if (audioCtx) {
          void audioCtx.close().catch(() => {});
          audioCtx = null;
        }
      };
      recorderCleanupRef.current = cleanupAudioMonitor;

      if (typeof AudioContext !== 'undefined') {
        try {
          audioCtx = new AudioContext();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const buf = new Float32Array(analyser.fftSize);
          let heardSpeech = false;
          let silenceSince = 0;
          const tick = () => {
            if (!recorderRef.current || recorderRef.current.state !== 'recording') return;
            analyser.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
            const rms = Math.sqrt(sum / buf.length);
            const now = performance.now();
            if (rms > 0.015) {
              heardSpeech = true;
              silenceSince = 0;
            } else if (heardSpeech) {
              if (!silenceSince) silenceSince = now;
              if (now - silenceSince >= 1300) {
                if (mountedRef.current) setIsListening(false);
                recorder.stop();
                return;
              }
            }
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        } catch {
          // ignore monitor setup failure; manual Stop still works
        }
      }

      recorder.onstop = async () => {
        cleanupAudioMonitor();
        recorderCleanupRef.current = null;
        stream.getTracks().forEach((t) => t.stop());
        recorderStreamRef.current = null;
        const rawMime = recorder.mimeType || 'audio/webm';
        const baseMime = rawMime.split(';')[0].trim().toLowerCase() || 'audio/webm';
        const ext = baseMime.includes('mp4') ? 'mp4' : baseMime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(recorderChunksRef.current, { type: baseMime });
        recorderChunksRef.current = [];
        if (blob.size < 500) return;
        const startMs = sttStartRef.current || performance.now();
        try {
          const transcript = await api.transcribeAudio(blob, `recording.${ext}`);
          const endMs = performance.now();
          if (transcript) {
            onFinalRef.current?.(transcript, startMs, endMs);
          }
        } catch {
          if (mountedRef.current) setError('Voice transcription failed. You can type below.');
        }
      };

      sttStartRef.current = performance.now();
      recorder.start();
      if (mountedRef.current) {
        setPermission('granted');
        setIsListening(true);
        setError(null);
      }
      return true;
    } catch {
      if (mountedRef.current) {
        setPermission('denied');
        setError('Microphone permission denied. You can type your message below.');
      }
      return false;
    }
  }, []);

  const start = useCallback(async () => {
    if (useSarvamFallbackRef.current) {
      if (disableSarvamRecorder) return false;
      return startSarvamRecorder();
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (!disableSarvamRecorder && typeof MediaRecorder !== 'undefined') {
        useSarvamFallbackRef.current = true;
        return startSarvamRecorder();
      }
      setPermission('unsupported');
      setError('Speech recognition is not supported in this browser.');
      return false;
    }

    setError(null);

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        if (mountedRef.current) setPermission('granted');
      } catch {
        if (mountedRef.current) {
          setPermission('denied');
          setError('Microphone permission denied. You can type your message below.');
        }
        onErrorRef.current?.('not-allowed');
        return false;
      }
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      sttStartRef.current = 0;
      if (mountedRef.current) {
        setIsListening(true);
        setInterimTranscript('');
      }
    };

    recognition.onspeechstart = () => {
      if (!sttStartRef.current) {
        sttStartRef.current = performance.now();
      }
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalText += text;
        } else {
          interim += text;
        }
      }

      if (interim && mountedRef.current) {
        if (!sttStartRef.current) {
          sttStartRef.current = performance.now();
        }
        setInterimTranscript(interim.trim());
        onInterimRef.current?.(interim.trim());
      }

      const cleanedFinal = finalText.trim();
      if (cleanedFinal) {
        const now = performance.now();
        // Duplicate event prevention within 1200ms
        if (
          cleanedFinal === lastFinalRef.current.text &&
          now - lastFinalRef.current.time < 1200
        ) {
          return;
        }
        lastFinalRef.current = { text: cleanedFinal, time: now };
        if (mountedRef.current) {
          setInterimTranscript('');
        }
        onFinalRef.current?.(cleanedFinal, sttStartRef.current || now, now);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (!mountedRef.current) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setPermission('denied');
        setError('Microphone access was blocked.');
      } else if (
        event.error === 'network' &&
        !disableSarvamRecorder &&
        typeof MediaRecorder !== 'undefined'
      ) {
        // Auto-switch to Sarvam STT MediaRecorder when browser SpeechRecognition cannot reach Google servers
        useSarvamFallbackRef.current = true;
        setError(null);
        void startSarvamRecorder();
        return;
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setError(`Speech recognition error: ${event.error}`);
      }
      setIsListening(false);
      onErrorRef.current?.(event.error);
    };

    recognition.onend = () => {
      if (mountedRef.current) {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      if (mountedRef.current) {
        setIsListening(false);
        setError('Could not start speech recognition.');
      }
      return false;
    }
  }, [disableSarvamRecorder, lang, startSarvamRecorder]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    permission,
    error,
    start,
    stop,
    abort,
  };
}
