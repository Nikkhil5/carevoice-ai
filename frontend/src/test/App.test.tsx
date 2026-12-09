import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { api, ApiError } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    api: {
      getHealth: vi.fn(),
      getAgentInfo: vi.fn(),
      getBookings: vi.fn(),
      createSession: vi.fn(),
      sendMessage: vi.fn(),
      streamTts: vi.fn(),
    },
  };
});

class MockSpeechSynthesisUtterance {
  text: string;
  lang = 'en-IN';
  rate = 1;
  pitch = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((ev: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

describe('CareVoice AI — Native Agentplace Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/');
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.mocked(api.getBookings).mockResolvedValue({
      simulated_demo: true,
      disclosure: 'Simulated demo bookings',
      bookings: [],
    });
    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });
    document
      .querySelectorAll('script[data-agentplace-embed="true"]')
      .forEach((el) => el.remove());
  });

  it('loads the official Agentplace embed script once and does not call FastAPI/MCP', () => {
    const { rerender } = render(<App />);
    rerender(<App />);

    const scripts = document.querySelectorAll(
      'script[src="https://agentplace.io/admin/embed/v1.js"]',
    );
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute('data-agent-url')).toBe(
      'https://rgbl7wz46hca.run.agentplace.io/',
    );
    expect(scripts[0].getAttribute('data-controls')).toBe('voice');

    expect(api.getHealth).not.toHaveBeenCalled();
    expect(api.createSession).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect(api.streamTts).not.toHaveBeenCalled();

    expect(screen.getByText(/Your AI Healthcare Receptionist/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Live booking sync is unavailable in Native Embed mode/i),
    ).toBeInTheDocument();
  });

  it('supports service selection and collapsible diagnostics in native mode', async () => {
    const user = userEvent.setup();
    render(<App />);

    const dentalBtns = screen.getAllByRole('button', { name: /Dental Checkup/i });
    await user.click(dentalBtns[dentalBtns.length - 1]);
    expect(dentalBtns[dentalBtns.length - 1]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Ready to book a Dental Checkup\?/i)).toBeInTheDocument();

    const diagBtn = screen.getByRole('button', { name: /Latency & Diagnostics/i });
    expect(diagBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(diagBtn);
    expect(diagBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText('Not available').length).toBeGreaterThanOrEqual(5);
  });

  it('toggles light and dark theme in native mode', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByLabelText('Switch to dark mode'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(screen.getByLabelText('Switch to light mode'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

describe('CareVoice AI — Custom Rollback Mode (?mode=custom)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/?mode=custom');
    window.HTMLElement.prototype.scrollIntoView = vi.fn();

    vi.mocked(api.getHealth).mockResolvedValue({
      status: 'ok',
      database: 'ok',
      agentplace_mcp: 'ok',
      mcp_latency_ms: 42,
    });
    vi.mocked(api.createSession).mockResolvedValue({
      session_id: 'sess-123',
      status: 'active',
      created_at: new Date().toISOString(),
    });
    vi.mocked(api.sendMessage).mockResolvedValue({
      session_id: 'sess-123',
      reply: 'Hello! I can help you book a Dental Checkup.',
      spoken_reply: 'Hello! I can help you book a Dental Checkup.',
      mcp_latency_ms: 1200,
      total_latency_ms: 1210,
      timestamp: new Date().toISOString(),
    });
    vi.mocked(api.streamTts).mockRejectedValue(new ApiError('Sarvam TTS is not configured', 503));

    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      writable: true,
      value: MockSpeechSynthesisUtterance,
    });

    Object.defineProperty(window, 'speechSynthesis', {
      writable: true,
      value: {
        getVoices: () => [],
        speak: vi.fn((utt: MockSpeechSynthesisUtterance) => {
          utt.onstart?.();
          utt.onend?.();
        }),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        onvoiceschanged: null,
      },
    });
  });

  it('renders initial state and connection badges', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'CareVoice AI' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ready');
    await waitFor(() => {
      expect(api.getHealth).toHaveBeenCalledTimes(1);
    });
  });

  it('creates session, submits typed message, and displays Luna response', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Message input');
    await user.type(input, 'Book Dental Checkup');
    await user.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      expect(api.createSession).toHaveBeenCalledTimes(1);
      expect(api.sendMessage).toHaveBeenCalledWith(
        'sess-123',
        'Book Dental Checkup',
        expect.any(AbortSignal),
      );
    });

    expect(await screen.findByText('Hello! I can help you book a Dental Checkup.')).toBeInTheDocument();
    expect(screen.getAllByText('Dental Check-up').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Preventive Health Consultation')).toBeInTheDocument();
    expect(screen.getByText('Fever, Cold & Cough Consultation')).toBeInTheDocument();
  });

  it('prevents duplicate in-flight message submissions', async () => {
    let resolveMsg!: (v: Awaited<ReturnType<typeof api.sendMessage>>) => void;
    vi.mocked(api.sendMessage).mockImplementation(
      () =>
        new Promise((res) => {
          resolveMsg = res;
        }),
    );

    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Message input');
    await user.type(input, 'Hello Luna');
    await user.click(screen.getByLabelText('Send message'));

    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Send message')).toBeDisabled();

    resolveMsg({
      session_id: 'sess-123',
      reply: 'Hi there!',
      mcp_latency_ms: 500,
      total_latency_ms: 510,
      timestamp: new Date().toISOString(),
    });

    expect(await screen.findByText('Hi there!')).toBeInTheDocument();
  });

  it('handles backend errors gracefully', async () => {
    vi.mocked(api.sendMessage).mockRejectedValue(new ApiError('Agentplace MCP unavailable', 502));
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Message input'), 'Hello');
    await user.click(screen.getByLabelText('Send message'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Agentplace MCP unavailable');
    expect(screen.getByRole('status')).toHaveTextContent('Error');
  });

  it('updates booking summary when customer corrects full name', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Message input');
    await user.type(input, 'My name is Nikhil.');
    await user.click(screen.getByLabelText('Send message'));
    expect(await screen.findByText('Nikhil')).toBeInTheDocument();

    await user.type(input, 'Sorry, my full name is Nikhil Dehal.');
    await user.click(screen.getByLabelText('Send message'));
    expect(await screen.findByText('Nikhil Dehal')).toBeInTheDocument();
  });

  it('extracts standalone full name like Nikhil Dey and renders markdown bold cleanly', async () => {
    vi.mocked(api.sendMessage).mockResolvedValueOnce({
      session_id: 'sess-123',
      reply: 'Thanks, **Nikhil Dey**. What date would you prefer?',
      spoken_reply: 'Thanks, Nikhil Dey. What date would you prefer?',
      mcp_latency_ms: 1100,
      total_latency_ms: 1110,
      timestamp: new Date().toISOString(),
    });

    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Message input');
    await user.type(input, 'Nikhil Dey');
    await user.click(screen.getByLabelText('Send message'));

    await waitFor(() => {
      const matches = screen.getAllByText('Nikhil Dey');
      expect(matches.length).toBeGreaterThanOrEqual(2);
    });
  });
});
