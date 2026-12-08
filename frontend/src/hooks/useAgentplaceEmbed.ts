import { useEffect, useState } from 'react';

const EMBED_SCRIPT_SRC = 'https://agentplace.io/admin/embed/v1.js';
const AGENT_URL = 'https://rgbl7wz46hca.run.agentplace.io/';

export type EmbedLoadState = 'loading' | 'loaded' | 'error';

let scriptInjected = false;

/**
 * Loads the official Agentplace voice embed script exactly once across
 * React re-renders and StrictMode double-invocations.
 */
export function useAgentplaceEmbed(): EmbedLoadState {
  const [status, setStatus] = useState<EmbedLoadState>(() => {
    if (typeof document === 'undefined') return 'loading';
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${EMBED_SCRIPT_SRC}"]`,
    );
    return existing?.dataset.loaded === 'true' ? 'loaded' : 'loading';
  });

  useEffect(() => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${EMBED_SCRIPT_SRC}"]`,
    );

    if (existing) {
      if (existing.dataset.loaded === 'true') {
        setStatus('loaded');
        return;
      }
      const onLoad = () => setStatus('loaded');
      const onError = () => setStatus('error');
      existing.addEventListener('load', onLoad);
      existing.addEventListener('error', onError);
      return () => {
        existing.removeEventListener('load', onLoad);
        existing.removeEventListener('error', onError);
      };
    }

    if (scriptInjected) return;
    scriptInjected = true;

    const script = document.createElement('script');
    script.src = EMBED_SCRIPT_SRC;
    script.async = true;
    script.dataset.agentUrl = AGENT_URL;
    script.dataset.controls = 'voice';
    script.dataset.agentplaceEmbed = 'true';

    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      setStatus('loaded');
    });
    script.addEventListener('error', () => {
      setStatus('error');
    });

    document.body.appendChild(script);
  }, []);

  return status;
}
