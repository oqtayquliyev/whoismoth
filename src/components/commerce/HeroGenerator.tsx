'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EntryMode } from '@/lib/commerce/types.ts';
import { MagneticButton } from '@/components/motion/MotionPrimitives.tsx';

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const MODE_PLACEHOLDERS: Record<EntryMode, string> = {
  build: 'Affordable premium travel accessories in Munich',
  discover: 'Explore travel accessories across Germany (EUR)',
  product: 'Paste a product name or supplier link…',
};

export function HeroGenerator() {
  const router = useRouter();
  const [mode, setMode] = useState<EntryMode>('build');
  const [prompt, setPrompt] = useState('');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'discover' && !prompt.trim()) {
      router.push('/discover');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim() || 'Affordable premium travel accessories in Munich',
          entryMode: mode,
          country: 'DE',
          region: 'Bavaria',
          city: 'Munich',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.business?.id) {
        setError(data.error || 'Could not create preview.');
        setLoading(false);
        return;
      }
      router.push(`/studio/${data.business.id}`);
    } catch {
      setError('Connection error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <section className="wm-hero">
      <div className="wm-container">
        <div className="wm-hero-eyebrow">
          <span className="wm-hero-eyebrow-dot" />
          <span>Germany v1 · Travel Accessories · Free preview</span>
        </div>

        <h1>
          One idea.
          <br />
          One complete business.
        </h1>

        <p className="wm-hero-sub">
          Turn a single product or market sentence into a researched, localized, launch-ready online store.
        </p>

        <form
          onSubmit={handleGenerate}
          className="wm-prompt-box wm-elastic-wrap"
          data-focused={focused}
          data-typing={prompt.length > 0}
          aria-label="Generate a business"
        >
          <input
            className="wm-prompt-input"
            type="text"
            value={prompt}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={MODE_PLACEHOLDERS[mode]}
            aria-label="Describe your business or product idea"
          />
          <MagneticButton type="submit" className="wm-btn wm-btn-primary" disabled={loading}>
            <span>{loading ? 'Building store…' : mode === 'discover' && !prompt.trim() ? 'Explore markets' : 'Build my store'}</span>
            <span className="wm-btn-arrow">
              <ArrowIcon />
            </span>
          </MagneticButton>
        </form>

        {error && (
          <p role="alert" style={{ color: '#fda4af', fontSize: '0.86rem', marginTop: 14 }}>
            {error}
          </p>
        )}

        <div className="wm-hero-modes" role="group" aria-label="Start mode">
          <button
            type="button"
            className="wm-mode-link"
            aria-pressed={mode === 'discover'}
            onClick={() => setMode('discover')}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            Discover
          </button>
          <button
            type="button"
            className="wm-mode-link"
            aria-pressed={mode === 'product'}
            onClick={() => setMode('product')}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2.5" y="3" width="11" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M2.5 6.5h11" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            Bring product
          </button>
          <button
            type="button"
            className="wm-mode-link"
            aria-pressed={mode === 'build'}
            onClick={() => setMode('build')}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="m8 2 1.6 4.2L14 8l-4.4 1.8L8 14l-1.6-4.2L2 8l4.4-1.8L8 2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            Describe idea
          </button>
          <span className="wm-mode-link" style={{ cursor: 'default' }}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="m3 8.5 3.2 3.2L13 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            No card needed
          </span>
        </div>
      </div>
    </section>
  );
}
