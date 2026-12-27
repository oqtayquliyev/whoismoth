'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import type { EntryMode } from '@/lib/commerce/types.ts';
import { GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';
import { Mascot } from '@/components/Mascot.tsx';
import { AnimatedTabs, ButtonToProgress } from '@/components/motion/MotionPrimitives.tsx';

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
      <div className="wm-container" style={{ position: 'relative' }}>
        {/* Side Mascot Guides on Wide Screens */}
        <div
          aria-hidden="true"
          className="wm-hero-mascot-left"
          style={{
            position: 'absolute',
            left: '2%',
            top: 26,
            pointerEvents: 'none',
          }}
        >
          <Mascot pose={5} size={118} float alt="" />
        </div>
        <div
          aria-hidden="true"
          className="wm-hero-mascot-right"
          style={{
            position: 'absolute',
            right: '2%',
            top: 44,
            pointerEvents: 'none',
          }}
        >
          <Mascot pose={1} size={108} float alt="" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }} className="wm-hero-mascot-mobile">
          <Mascot pose={5} size={78} float />
        </div>

        <h1>
          Build a store for
          <br />
          any country, any idea.
        </h1>

        <p className="wm-hero-sub">
          Research real opportunities, shape a distinct brand, and edit every section of your online store in minutes.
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
                {m.country}
              </option>
            ))}
          </select>

          <ButtonToProgress
            type="submit"
            loading={loading}
            loadingLabel="Building…"
            className="wm-btn wm-btn-primary"
            label={
              <>
                <span>{mode === 'discover' && !prompt.trim() ? 'Explore' : 'Create store'}</span>
                <span className="wm-btn-arrow">
                  <ArrowRight size={13} strokeWidth={2} />
                </span>
              </>
            }
          />
        </form>

        {error && (
          <p role="alert" style={{ color: '#fda4af', fontSize: '0.84rem', marginTop: 12 }}>
            {error}
          </p>
        )}

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'center' }}>
          <AnimatedTabs
            tone="dark"
            value={mode}
            onChange={setMode}
            items={[
              { key: 'discover', label: 'Discover ideas' },
              { key: 'product', label: 'Bring a product' },
              { key: 'build', label: 'Describe a store' },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
