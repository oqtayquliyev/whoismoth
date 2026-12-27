'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, PackagePlus, TrendingUp } from 'lucide-react';
import { GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';
import { LocationPicker } from '@/components/commerce/LocationPicker.tsx';
import { Mascot } from '@/components/Mascot.tsx';
import { ButtonToProgress } from '@/components/motion/MotionPrimitives.tsx';

export function HeroGenerator() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [countryCode, setCountryCode] = useState('WW');
  const [mode, setMode] = useState<'discover' | 'product'>('discover');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const market = GLOBAL_MARKETS.find((m) => m.code === countryCode) || GLOBAL_MARKETS[0];

  const mascotWhisper = loading
    ? mode === 'product'
      ? 'Preparing your store draft…'
      : `Scanning ${market.country}…`
    : mode === 'product'
      ? 'Paste a product and I’ll structure a store around it.'
      : countryCode === 'WW'
        ? "Choose a market and I'll find opportunities."
        : `Ready to explore ${market.country}.`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (mode === 'discover') {
      setLoading(true);
      const params = new URLSearchParams();
      if (countryCode !== 'WW') params.set('country', countryCode);
      if (prompt.trim()) params.set('q', prompt.trim());
      router.push(`/opportunities${params.toString() ? `?${params.toString()}` : ''}`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim() || `Online store for ${market.country}`,
          entryMode: 'product',
          country: market.code,
          region: market.region,
          city: market.city,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.business?.id) {
        setError(data.error || 'Could not create your store draft.');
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
    <section className="wm-hero" aria-label="Discover and launch an online store">
      <div className="wm-hero-bg-layer" aria-hidden="true" />

      <div className="wm-container" style={{ position: 'relative', zIndex: 2 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            alignItems: 'center',
            position: 'relative',
          }}
        >
          {/* Single contextual mascot guide on desktop right */}
          <div
            className="wm-hero-mascot-single wm-mascot-guide"
            aria-live="polite"
            style={{
              position: 'absolute',
              right: 0,
              top: '50%',
              transform: 'translateY(-50%)',
            }}
          >
            <Mascot pose={mode === 'product' ? 3 : countryCode === 'WW' ? 5 : 9} size={102} float alt="" />
            <div className="wm-mascot-whisper">{mascotWhisper}</div>
          </div>

          <div style={{ maxWidth: 700, margin: '0 auto', width: '100%' }}>
            <h1>
              Find a trend. Build a store.
              <br />
              Start selling.
            </h1>

            <p className="wm-hero-sub" style={{ maxWidth: 500, marginBottom: 28 }}>
              Discover products with market potential and turn them into a ready to customize online business.
            </p>

            <form
              onSubmit={handleSubmit}
              className="wm-prompt-box"
              style={{ overflow: 'visible', position: 'relative', zIndex: 30 }}
              aria-label="Find opportunities or start a store"
            >
              <input
                className="wm-prompt-input"
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 'product'
                    ? 'e.g. Foldable insulated travel bottle...'
                    : 'e.g. Find profitable travel accessories in Germany...'
                }
                aria-label="Describe a product or market"
              />

              <div style={{ flexShrink: 0 }}>
                <LocationPicker value={countryCode} onChange={setCountryCode} tone="light" />
              </div>

              <ButtonToProgress
                type="submit"
                loading={loading}
                loadingLabel={mode === 'product' ? 'Building…' : 'Opening…'}
                className="wm-cta-solid"
                style={{ height: 42, padding: '0 22px' }}
                label={
                  <>
                    <span>{mode === 'product' ? 'Build store' : 'Find opportunities'}</span>
                    <ArrowRight size={14} strokeWidth={2} />
                  </>
                }
              />
            </form>

            {error && (
              <p role="alert" style={{ color: '#fda4af', fontSize: '0.84rem', marginTop: 12 }}>
                {error}
              </p>
            )}

            <div
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 20,
                flexWrap: 'wrap',
              }}
            >
              <Link href="/discover?tab=trends" className="wm-mode-link" style={{ color: 'rgba(255,255,255,0.74)' }}>
                <TrendingUp size={14} strokeWidth={1.75} />
                <span>Explore trends</span>
              </Link>
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'product' ? 'discover' : 'product'))}
                className="wm-mode-link"
                aria-pressed={mode === 'product'}
                style={{ color: mode === 'product' ? '#b8ff00' : 'rgba(255,255,255,0.74)' }}
              >
                <PackagePlus size={14} strokeWidth={1.75} />
                <span>{mode === 'product' ? 'Switch to opportunity search' : 'Bring my product'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
