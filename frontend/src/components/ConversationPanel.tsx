import { Fragment, useEffect, useRef, useState } from 'react';
import type { ChatMessage, ConversationState } from '../types';

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function MarkdownMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span aria-hidden="true">•</span>
              <span>{renderInlineMarkdown(trimmed.slice(2))}</span>
            </div>
          );
        }
        return trimmed ? (
          <p key={idx}>{renderInlineMarkdown(line)}</p>
        ) : (
          <div key={idx} className="h-1" />
        );
      })}
    </div>
  );
}

interface ConversationPanelProps {
  messages: ChatMessage[];
  state: ConversationState;
  interimTranscript?: string;
  errorMessage: string | null;
  onSendText: (text: string) => void;
}

export function ConversationPanel({
  messages,
  state,
  interimTranscript = '',
  errorMessage,
  onSendText,
}: ConversationPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimTranscript]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    onSendText(trimmed);
  };

  return (
    <section className="flex h-[540px] flex-col justify-between rounded-2xl border border-black/10 bg-[#dfeae7]/60 p-6 dark:border-white/10 dark:bg-[#0c1b1e]">
      <div className="flex-1 space-y-5 overflow-y-auto pr-1" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-[#5b7378] dark:text-[#8aa5a8]">
            Tap &ldquo;Start talking&rdquo; or type a message below to begin.
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const timeLabel = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            });
            return isUser ? (
              <div key={msg.id} className="flex flex-col items-end">
                <div className="max-w-[80%] rounded-[18px_18px_4px_18px] bg-[#12292e] px-4 py-2.5 text-sm text-[#eef5f3] dark:bg-[#e6f1ee] dark:text-[#0c1b1e]">
                  {msg.content}
                </div>
                <small className="mt-1.5 text-[11px] text-[#5b7378] dark:text-[#8aa5a8]">
                  You, {timeLabel}
                </small>
              </div>
            ) : (
              <div key={msg.id} className="max-w-[34em]">
                <div className="text-lg font-medium leading-snug tracking-tight text-[#12292e] sm:text-xl dark:text-[#e6f1ee]">
                  <MarkdownMessage content={msg.content} />
                </div>
                <small className="mt-1.5 block text-[11px] text-[#5b7378] dark:text-[#8aa5a8]">
                  Luna, {timeLabel}
                </small>
              </div>
            );
          })
        )}

        {interimTranscript && (
          <div className="flex flex-col items-end">
            <div className="max-w-[80%] rounded-[18px_18px_4px_18px] border border-dashed border-[#16645f] bg-white/60 px-4 py-2.5 text-sm italic text-[#12292e] dark:border-[#4cc2b6] dark:bg-white/10 dark:text-[#e6f1ee]">
              {interimTranscript}
            </div>
            <small className="mt-1 text-[11px] text-[#16645f] dark:text-[#4cc2b6]">
              Live Transcription…
            </small>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="border-l-[3px] border-[#f0b43c] py-1 pl-3 text-sm text-[#5b7378] dark:text-[#8aa5a8]"
          >
            {errorMessage}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex items-center gap-2.5 border-t border-[#bcd0cc] pt-4 dark:border-[#244045]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
          aria-label="Message input"
          className="flex-1 rounded-[10px] border border-[#bcd0cc] bg-[#eef5f3] px-3.5 py-2.5 text-sm text-[#12292e] outline-none focus:border-[#16645f] dark:border-[#244045] dark:bg-[#12272b] dark:text-[#e6f1ee]"
        />
        <button
          type="submit"
          disabled={!input.trim() || state === 'PROCESSING'}
          aria-label="Send message"
          className="rounded-[10px] bg-[#12292e] px-5 py-2.5 text-sm font-medium text-[#eef5f3] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#e6f1ee] dark:text-[#0c1b1e]"
        >
          Send
        </button>
      </form>
    </section>
  );
}
