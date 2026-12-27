'use client';

import { useState } from 'react';

const STEPS = [
  {
    num: '01',
    title: 'Describe your idea',
    body: 'Enter one sentence, a product link, or pick a German regional opportunity.',
    previewTitle: 'Munich · Travel Accessories',
    previewRows: ['Market: Germany (EUR)', 'Category: Carry-on & Packing', 'Languages: EN · DE'],
    previewBtn: 'Draft generated',
  },
  {
    num: '02',
    title: 'Pick a style & edit',
    body: 'Switch between Premium, Playful, and Minimal stores. Edit directly or by command.',
    previewTitle: '3 Brand Directions',
    previewRows: ['Isarline Atelier · Editorial', 'Isarline Go · Bold Cards', 'Isarline · Airy Minimal'],
    previewBtn: 'Undo anytime',
  },
  {
    num: '03',
    title: 'Check & publish',
    body: 'Confirm supplier samples, German legal drafts, and pricing before going live.',
    previewTitle: 'Launch Readiness',
    previewRows: ['19% VAT included', 'Impressum & GDPR draft', 'LUCID / GPSR checked'],
    previewBtn: 'Ready for review',
  },
];

export function HowItWorksAccordion() {
  const [active, setActive] = useState(0);
  const current = STEPS[active];

  return (
    <div className="wm-how-grid">
      <div className="wm-how-preview">
        <div
          style={{
            background: '#fff',
            borderRadius: 18,
            padding: 24,
            border: '1px solid #dbeafe',
            boxShadow: '0 20px 44px -26px rgba(11, 31, 58, 0.25)',
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--wm-blue)', marginBottom: 6 }}>
            Step {current.num}
          </div>
          <div style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.45rem', color: 'var(--wm-navy)', marginBottom: 16 }}>
            {current.previewTitle}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {current.previewRows.map((row) => (
              <div
                key={row}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--wm-surface)',
                  border: '1px solid #e2e8f0',
                  fontSize: '0.86rem',
                  color: 'var(--wm-ink-2)',
                  fontWeight: 500,
                }}
              >
                {row}
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--wm-navy)',
              color: '#fff',
              padding: '9px 14px',
              borderRadius: 9,
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <span>{current.previewBtn}</span>
          </div>
        </div>
      </div>

      <div className="wm-acc-list">
        {STEPS.map((s, idx) => {
          const isOpen = idx === active;
          return (
            <button
              key={s.num}
              type="button"
              className="wm-acc-item"
              data-active={isOpen}
              onClick={() => setActive(idx)}
            >
              <div className="wm-acc-head">
                <div>
                  <span className="wm-acc-num">({s.num})</span>
                  {s.title}
                </div>
                <span aria-hidden="true" style={{ fontSize: '1.25rem', lineHeight: 1 }}>
                  {isOpen ? '−' : '+'}
                </span>
              </div>
              {isOpen && <p className="wm-acc-body">{s.body}</p>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
