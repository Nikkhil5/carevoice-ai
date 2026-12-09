import { useCallback, useEffect, useRef, useState } from 'react';
import { MicVAD } from '@ricky0123/vad-web';

export type VadStatus = 'idle' | 'listening' | 'speech_detected' | 'error';

export const VAD_STATUS_LABELS: Record<VadStatus, string> = {
  idle: 'Idle',
  listening: 'Listening',
  speech_detected: 'Speech Detected',
  error: 'Microphone Error',
};

export interface UseVoiceActivityOptions {
  /** Minimum sustained speech duration (ms) before transitioning to Speech Detected. */
  speechStartDebounceMs?: number;
  /** Silence duration (ms) after speech stops before firing onSpeechEnd. */
  silenceHangoverMs?: number;
  /** Probability threshold (0-1) for Silero VAD positive speech detection. */
  positiveSpeechThreshold?: number;
  onSpeechStart?: () => void;
  onSpeechEnd?: (audio: Float32Array) => void;
  onError?: (message: string) => void;
}

export function useVoiceActivity(options: UseVoiceActivityOptions = {}) {
  const {
    speechStartDebounceMs = 250,
    silenceHangoverMs = 700,
    positiveSpeechThreshold = 0.75,
    onSpeechStart,
    onSpeechEnd,
    onError,
  } = options;

  const [status, setStatus] = useState<VadStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const vadRef = useRef<MicVAD | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const speechConfirmedRef = useRef(false);
  const mountedRef = useRef(true);

  const onSpeechStartRef = useRef(onSpeechStart);
  const onSpeechEndRef = useRef(onSpeechEnd);
  const onErrorRef = useRef(onError);
  onSpeechStartRef.current = onSpeechStart;
  onSpeechEndRef.current = onSpeechEnd;
  onErrorRef.current = onError;

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const cleanup = useCallback(async () => {
    clearDebounce();
    speechConfirmedRef.current = false;
    const vad = vadRef.current;
    vadRef.current = null;
    if (vad) {
      try {
        await vad.pause();
      } catch {
        // ignore pause errors during teardown
      }
      try {
        await vad.destroy();
      } catch {
        // ignore destroy errors during teardown
      }
    }
    stopTracks();
  }, [clearDebounce, stopTracks]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void cleanup();
    };
  }, [cleanup]);

  const start = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Microphone capture is not supported in this browser.';
      if (mountedRef.current) {
        setError(msg);
        setStatus('error');
      }
      onErrorRef.current?.(msg);
      return false;
    }

    await cleanup();
    if (mountedRef.current) {
      setError(null);
    }

    try {
      const vad = await MicVAD.new({
        startOnLoad: false,
        baseAssetPath: '/vad/',
        onnxWASMBasePath: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',
        positiveSpeechThreshold,
        redemptionMs: silenceHangoverMs,
        getStream: async () => {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
            },
          });
          streamRef.current = stream;
          return stream;
        },
        onSpeechStart: () => {
          clearDebounce();
          speechConfirmedRef.current = false;
          if (speechStartDebounceMs <= 0) {
            speechConfirmedRef.current = true;
            if (mountedRef.current) setStatus('speech_detected');
            onSpeechStartRef.current?.();
            return;
          }
          debounceTimerRef.current = window.setTimeout(() => {
            debounceTimerRef.current = null;
            speechConfirmedRef.current = true;
            if (mountedRef.current) setStatus('speech_detected');
            onSpeechStartRef.current?.();
          }, speechStartDebounceMs);
        },
        onVADMisfire: () => {
          clearDebounce();
          speechConfirmedRef.current = false;
          if (mountedRef.current) setStatus('listening');
        },
        onSpeechEnd: (audio: Float32Array) => {
          clearDebounce();
          const wasConfirmed = speechConfirmedRef.current;
          speechConfirmedRef.current = false;
          if (mountedRef.current) setStatus('listening');
          if (wasConfirmed) {
            onSpeechEndRef.current?.(audio);
          }
        },
      });

      if (!mountedRef.current) {
        await vad.destroy();
        stopTracks();
        return false;
      }

      vadRef.current = vad;
      await vad.start();
      if (mountedRef.current) {
        setStatus('listening');
      }
      return true;
    } catch (err) {
      await cleanup();
      const msg =
        err instanceof Error ? err.message : 'Failed to access microphone for VAD.';
      if (mountedRef.current) {
        setError(msg);
        setStatus('error');
      }
      onErrorRef.current?.(msg);
      return false;
    }
  }, [
    cleanup,
    clearDebounce,
    positiveSpeechThreshold,
    silenceHangoverMs,
    speechStartDebounceMs,
    stopTracks,
  ]);

  const stop = useCallback(async () => {
    await cleanup();
    if (mountedRef.current) {
      setStatus('idle');
    }
  }, [cleanup]);

  return {
    status,
    statusLabel: VAD_STATUS_LABELS[status],
    error,
    start,
    stop,
  };
}
