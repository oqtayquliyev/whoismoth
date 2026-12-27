import type { BrandDirectionKey, CommerceBusiness } from './types.ts';

export interface OriginalityBreakdown {
  overallScore: number;
  structureScore: number;
  paletteScore: number;
  typographyScore: number;
  label: 'High distinction' | 'Distinct' | 'Moderate similarity';
  notes: string[];
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function colorDistance(a: string, b: string): number {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return 0;
  return Math.sqrt(
    (ra[0] - rb[0]) ** 2 +
    (ra[1] - rb[1]) ** 2 +
    (ra[2] - rb[2]) ** 2,
  );
}

/**
 * Evaluates how structurally and visually distinct a store's active direction is
 * compared to its alternative brand directions and any other stores in the workspace.
 */
export function computeOriginalityScore(
  business: CommerceBusiness,
  allBusinesses: CommerceBusiness[] = [],
): OriginalityBreakdown {
  const dirs = business.directions_json;
  const keys: BrandDirectionKey[] = ['premium', 'playful', 'minimal'];
  const active = dirs[business.active_direction] || dirs.minimal;
  const activeAccent = business.config_json.customColors?.accent || active.palette.accent;
  const activeBg = business.config_json.customColors?.bg || active.palette.bg;

  // 1. Structure variety across the 3 generated directions
  const layoutSet = new Set(keys.map((k) => dirs[k]?.layoutStyle).filter(Boolean));
  const radiusSet = new Set(keys.map((k) => dirs[k]?.typography?.radius).filter(Boolean));
  let structureScore = Math.min(100, Math.round(((layoutSet.size / 3) * 70) + ((radiusSet.size / 3) * 30)));

  // 2. Palette distance between active direction and the other two + custom overrides
  const otherKeys = keys.filter((k) => k !== business.active_direction);
  const avgDist =
    otherKeys.reduce((sum, k) => {
      const other = dirs[k];
      if (!other) return sum;
      return sum + colorDistance(activeAccent, other.palette.accent) + colorDistance(activeBg, other.palette.bg) * 0.5;
    }, 0) / Math.max(1, otherKeys.length);
  let paletteScore = Math.max(42, Math.min(100, Math.round((avgDist / 260) * 100)));

  // 3. Typography distinction (display + body pairings)
  const fontPairs = new Set(
    keys.map((k) => `${dirs[k]?.typography?.displayFont || ''}|${dirs[k]?.typography?.bodyFont || ''}`),
  );
  const typographyScore = Math.min(100, Math.round((fontPairs.size / 3) * 78 + (business.brand_name ? 22 : 0)));

  const notes: string[] = [
    `${layoutSet.size} of 3 structural layouts active across directions (${active.layoutStyle}).`,
    `Font pairing uses ${active.typography.displayFont.split(',')[0].replace(/'/g, '')} display / ${active.typography.bodyFont.split(',')[0].replace(/'/g, '')} body.`,
  ];

  // Penalize slightly if sibling stores share the exact same accent + layout
  const siblings = allBusinesses.filter((b) => b.id !== business.id);
  if (siblings.length > 0) {
    const exactMatches = siblings.filter((s) => {
      const sd = s.directions_json[s.active_direction];
      const sAccent = s.config_json.customColors?.accent || sd?.palette.accent;
      return sAccent?.toLowerCase() === activeAccent.toLowerCase() && sd?.layoutStyle === active.layoutStyle;
    }).length;
    if (exactMatches > 0) {
      structureScore = Math.max(55, structureScore - exactMatches * 10);
      paletteScore = Math.max(45, paletteScore - exactMatches * 12);
      notes.push(`${exactMatches} sibling store(s) share this accent and layout. Try switching direction or accent.`);
    } else {
      notes.push(`Distinct from ${siblings.length} other workspace store(s).`);
    }
  }

  const overallScore = Math.round(structureScore * 0.4 + paletteScore * 0.35 + typographyScore * 0.25);
  const label: OriginalityBreakdown['label'] =
    overallScore >= 82 ? 'High distinction' : overallScore >= 65 ? 'Distinct' : 'Moderate similarity';

  return { overallScore, structureScore, paletteScore, typographyScore, label, notes };
}
