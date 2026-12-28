// Client-safe button & surface token adapter.
// Adapts the single selected design recipe to a store's brand palette without
// ever loading the 400-component hidden library into public bundles.
import type { CSSProperties } from 'react';
import type { AssembledDesignRecipe, BrandDirection } from './types.ts';

export function buildButtonTokenStyle(
  palette: BrandDirection['palette'],
  shape: AssembledDesignRecipe['buttonShape'] = 'pill',
  effect: AssembledDesignRecipe['buttonEffect'] = 'solid-clean',
): CSSProperties {
  const radius =
    shape === 'pill' || shape === 'capsule'
      ? '999px'
      : shape === 'sharp'
        ? '0px'
        : shape === 'organic'
          ? '18px 8px 18px 8px'
          : shape === 'split'
            ? '6px'
            : '10px';

  const base: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: shape === 'capsule' ? '12px 26px' : '11px 22px',
    borderRadius: radius,
    fontSize: '0.86rem',
    fontWeight: 500,
    cursor: 'pointer',
    border: '1px solid transparent',
    transition: 'transform 160ms ease, box-shadow 180ms ease, filter 160ms ease, background 180ms ease',
    textDecoration: 'none',
    letterSpacing: effect === 'underline' ? '0.02em' : '-0.005em',
  };

  switch (effect) {
    case 'glass':
      return {
        ...base,
        background: `color-mix(in srgb, ${palette.accent} 24%, rgba(255,255,255,0.16))`,
        color: palette.ink,
        borderColor: `color-mix(in srgb, ${palette.accent} 45%, rgba(255,255,255,0.35))`,
        backdropFilter: 'blur(14px)',
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.45), 0 8px 24px color-mix(in srgb, ${palette.accent} 18%, transparent)`,
      };
    case 'frosted':
      return {
        ...base,
        background: 'rgba(255,255,255,0.68)',
        color: palette.ink,
        borderColor: palette.border,
        backdropFilter: 'blur(12px)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
      };
    case 'gradient-capsule':
    case 'liquid':
      return {
        ...base,
        background: `linear-gradient(135deg, ${palette.accent}, color-mix(in srgb, ${palette.accent} 62%, ${palette.ink}))`,
        color: palette.accentInk,
        boxShadow: `0 10px 26px color-mix(in srgb, ${palette.accent} 32%, transparent), inset 0 1px 0 rgba(255,255,255,0.3)`,
      };
    case 'neon-border':
    case 'outline-glow':
      return {
        ...base,
        background: `color-mix(in srgb, ${palette.bg} 85%, ${palette.accent})`,
        color: palette.accent,
        borderColor: palette.accent,
        boxShadow: `0 0 0 1px color-mix(in srgb, ${palette.accent} 35%, transparent), 0 0 18px color-mix(in srgb, ${palette.accent} 30%, transparent)`,
      };
    case 'metallic':
    case 'chrome':
      return {
        ...base,
        background: `linear-gradient(180deg, color-mix(in srgb, ${palette.surface} 82%, #ffffff) 0%, color-mix(in srgb, ${palette.accent} 25%, ${palette.surface}) 55%, color-mix(in srgb, ${palette.ink} 18%, ${palette.surface}) 100%)`,
        color: palette.ink,
        borderColor: `color-mix(in srgb, ${palette.ink} 22%, transparent)`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75), 0 6px 18px rgba(0,0,0,0.12)',
      };
    case 'soft-3d':
      return {
        ...base,
        background: palette.accent,
        color: palette.accentInk,
        boxShadow: `0 4px 0 color-mix(in srgb, ${palette.accent} 65%, #000000), 0 10px 22px color-mix(in srgb, ${palette.accent} 24%, transparent)`,
      };
    case 'soft-shadow':
      return {
        ...base,
        background: palette.accent,
        color: palette.accentInk,
        boxShadow: `0 12px 28px color-mix(in srgb, ${palette.accent} 34%, transparent)`,
      };
    case 'underline':
      return {
        ...base,
        background: 'transparent',
        color: palette.ink,
        padding: '8px 2px',
        borderRadius: '0px',
        border: 'none',
        borderBottom: `1.5px solid ${palette.accent}`,
      };
    case 'split-color':
      return {
        ...base,
        background: `linear-gradient(90deg, ${palette.ink} 0%, ${palette.ink} 72%, ${palette.accent} 72%, ${palette.accent} 100%)`,
        color: palette.surface,
        paddingRight: 18,
      };
    case 'sweep':
      return {
        ...base,
        background: `linear-gradient(120deg, ${palette.ink} 0%, color-mix(in srgb, ${palette.ink} 70%, ${palette.accent}) 100%)`,
        color: palette.surface,
        boxShadow: `0 6px 18px color-mix(in srgb, ${palette.ink} 18%, transparent)`,
      };
    case 'floating-arrow':
    case 'solid-clean':
    default:
      return {
        ...base,
        background: palette.accent,
        color: palette.accentInk,
      };
  }
}
