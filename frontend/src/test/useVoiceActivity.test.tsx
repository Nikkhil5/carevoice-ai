import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VadStatusPanel } from '../components/VadStatusPanel';

const mockStart = vi.fn(async () => {});
const mockPause = vi.fn(async () => {});
const mockDestroy = vi.fn(async () => {});

let capturedVadOptions: Record<string, unknown> | null = null;

vi.mock('@ricky0123/vad-web', () => ({
  MicVAD: {
    new: vi.fn(async (opts: Record<string, unknown>) => {
      capturedVadOptions = opts;
      if (typeof opts.getStream === 'function') {
        await (opts.getStream as () => Promise<MediaStream>)();
      }
      return {
        start: mockStart,
        pause: mockPause,
        destroy: mockDestroy,
      };
    }),
  },
}));

describe('Phase A — useVoiceActivity & VadStatusPanel (Silero VAD)', () => {
  const mockStopTrack = vi.fn();
  const mockGetUserMedia = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    capturedVadOptions = null;

    mockGetUserMedia.mockResolvedValue({
      getTracks: () => [{ stop: mockStopTrack }],
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: mockGetUserMedia },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('requests microphone with echoCancellation & noiseSuppression and configures silence hangover', async () => {
    const user = userEvent.setup();
    render(<VadStatusPanel speechStartDebounceMs={250} silenceHangoverMs={850} />);

    expect(screen.getByRole('status')).toHaveTextContent('Idle');
    await user.click(screen.getByRole('button', { name: /Start VAD/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Listening');
    });

    expect(mockGetUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    expect(capturedVadOptions?.redemptionMs).toBe(850);
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('transitions to Speech Detected after speechStartDebounceMs and back to Listening on speech end', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(<VadStatusPanel speechStartDebounceMs={250} silenceHangoverMs={700} />);
    await user.click(screen.getByRole('button', { name: /Start VAD/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Listening');
    });

    act(() => {
      (capturedVadOptions?.onSpeechStart as () => void)();
    });

    // Not yet past 250ms debounce
    expect(screen.getByRole('status')).toHaveTextContent('Listening');

    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Speech Detected');

    act(() => {
      (capturedVadOptions?.onSpeechEnd as (a: Float32Array) => void)(new Float32Array([0.1]));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Listening');
  });

  it('prevents false Speech Detected when onVADMisfire occurs before debounce', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(<VadStatusPanel speechStartDebounceMs={300} />);
    await user.click(screen.getByRole('button', { name: /Start VAD/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Listening');
    });

    act(() => {
      (capturedVadOptions?.onSpeechStart as () => void)();
      vi.advanceTimersByTime(100);
      (capturedVadOptions?.onVADMisfire as () => void)();
      vi.advanceTimersByTime(300);
    });

    expect(screen.getByRole('status')).toHaveTextContent('Listening');
  });

  it('shows Microphone Error when permission is denied', async () => {
    mockGetUserMedia.mockRejectedValueOnce(new Error('Permission denied'));
    const user = userEvent.setup();

    render(<VadStatusPanel />);
    await user.click(screen.getByRole('button', { name: /Start VAD/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Microphone Error');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Permission denied');
  });

  it('cleans up MediaStream tracks and VAD instance on stop and unmount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<VadStatusPanel />);

    await user.click(screen.getByRole('button', { name: /Start VAD/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Listening');
    });

    await user.click(screen.getByRole('button', { name: /Stop VAD/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Idle');
    });

    expect(mockPause).toHaveBeenCalled();
    expect(mockDestroy).toHaveBeenCalled();
    expect(mockStopTrack).toHaveBeenCalled();

    unmount();
  });
});
