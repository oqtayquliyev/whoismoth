'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EntryMode } from '@/lib/commerce/types.ts';
import { GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';
import { MagneticButton } from '@/components/motion/MotionPrimitives.tsx';

function ArrowIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const MODE_PLACEHOLDERS: Record<EntryMode, string> = {
  build: 'Describe any store or product idea…',
  discover: 'Find product ideas for any country or city…',
  product: 'Paste a product name or link…',
};

export function HeroGenerator() {
  const router = useRouter();
  const [mode, setMode] = useState<EntryMode>('build');
  const [prompt, setPrompt] = useState('');
  const [countryCode, setCountryCode] = useState('WW');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'discover' && !prompt.trim()) {
      router.push('/discover');
      return;
    }
    const market = GLOBAL_MARKETS.find((m) => m.code === countryCode) || GLOBAL_MARKETS[0];
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim() || `Modern online store for ${market.country}`,
          entryMode: mode,
          country: market.code,
          region: market.region,
          city: market.city,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.business?.id) {
        setError(data.error || 'Could not create your store preview.');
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
        <h1>
          Build a store for
          <br />
          any country, any idea.
        </h1>

        <p className="wm-hero-sub">
          Describe what you want to sell. Get a complete brand, catalog, and ready-to-edit online store in minutes.
        </p>

        <form
          onSubmit={handleGenerate}
          className="wm-prompt-box wm-elastic-wrap"
          data-focused={focused}
          data-typing={prompt.length > 0}
          aria-label="Create a store"
        >
          <input
            className="wm-prompt-input"
            type="text"
            value={prompt}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={MODE_PLACEHOLDERS[mode]}
            aria-label="Describe your store or product"
          />

          <select
            className="wm-prompt-country"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            aria-label="Target country"
          >
            {GLOBAL_MARKETS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.flag} {m.country}
              </option>
            ))}
          </select>

          <MagneticButton type="submit" className="wm-btn wm-btn-primary" disabled={loading}>
            <span>{loading ? 'Creating…' : mode === 'discover' && !prompt.trim() ? 'Explore' : 'Create store'}</span>
            <span className="wm-btn-arrow">
              <ArrowIcon />
            </span>
          </MagneticButton>
        </form>

        {error && (
          <p role="alert" style={{ color: '#fda4af', fontSize: '0.84rem', marginTop: 12 }}>
            {error}
          </p>
        )}

        <div className="wm-hero-modes" role="group" aria-label="Start mode">
          <button type="button" className="wm-mode-link" aria-pressed={mode === 'discover'} onClick={() => setMode('discover')}>
            Discover ideas
          </button>
          <button type="button" className="wm-mode-link" aria-pressed={mode === 'product'} onClick={() => setMode('product')}>
            Bring a product
          </button>
          <button type="button" className="wm-mode-link" aria-pressed={mode === 'build'} onClick={() => setMode('build')}>
            Describe a store
          </button>
        </div>
      </div>
    </section>
  );
}
