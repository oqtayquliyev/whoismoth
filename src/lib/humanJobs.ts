// The Human Advantage job database: parses the compact industry seeds into full role records
// with every field from the research brief, plus rankings and career-entry guidance.
import { DATA_1 } from './humanJobsData1.ts';
import { DATA_2 } from './humanJobsData2.ts';
import { DATA_3 } from './humanJobsData3.ts';
import { DATA_4 } from './humanJobsData4.ts';
import { DATA_5 } from './humanJobsData5.ts';
import type { IndustrySeed } from './humanJobsTypes.ts';
import { LENSES, capName } from './humanJobsFramework.ts';

export type RoleType = 'Existing' | 'Evolved' | 'New';
export type Emergence = 'Already existing' | 'Emerging' | 'Speculative';
export type Demand = 'Low' | 'Medium' | 'High' | 'Very High';
export type Horizon = '2026–2027' | '2028–2030' | '2031+';
export type Level = 'Entry' | 'Intermediate' | 'Senior' | 'Specialist' | 'Manager' | 'Executive';
export type Confidence = 'High' | 'Medium' | 'Low';

export type Role = {
  id: number;
  industry: string;
  group: string;
  existing: string;
  proposed: string;
  label: string; // "Existing → Evolved" or the role name
  type: RoleType;
  emergence: Emergence;
  demand: Demand;
  demandN: number;
  horizon: Horizon;
  level: Level;
  caps: number[];
  ai: string;
  human: string;
  verify: string;
  daily: string;
  employer: string;
  skills: string;
  entry: string;
  evidence: string;
  confidence: Confidence;
  remote: boolean;
  freelance: boolean;
  changer: boolean;
  noDegree: boolean;
};

const SEEDS: IndustrySeed[] = [...DATA_1, ...DATA_2, ...DATA_3, ...DATA_4, ...DATA_5];

const TYPE: Record<string, RoleType> = { X: 'Existing', V: 'Evolved', N: 'New' };
const EMERGENCE: Record<string, Emergence> = { A: 'Already existing', E: 'Emerging', S: 'Speculative' };
const DEMAND: Demand[] = ['Low', 'Medium', 'High', 'Very High'];
const HORIZON: Horizon[] = ['2026–2027', '2028–2030', '2031+'];
const LEVEL: Record<string, Level> = { e: 'Entry', i: 'Intermediate', s: 'Senior', p: 'Specialist', m: 'Manager', x: 'Executive' };
const CONF: Record<Emergence, Confidence> = { 'Already existing': 'High', Emerging: 'Medium', Speculative: 'Low' };

function entryPath(r: Omit<Role, 'entry' | 'id'>): string {
  const from = r.existing !== '—' ? r.existing : 'an adjacent role in ' + r.industry.toLowerCase();
  const parts: string[] = [];
  if (r.type === 'Existing' && r.level !== 'Manager' && r.level !== 'Executive') {
    parts.push(`Qualify through the standard route (${r.skills}), then add working fluency with the AI tools now used in the job.`);
  } else switch (r.level) {
    case 'Entry':
      parts.push(`Start through an entry job, traineeship or apprenticeship; build basics in ${r.skills.toLowerCase()}.`);
      break;
    case 'Intermediate':
      parts.push(`Move across from ${from} after 2–4 years; add AI tooling and a verification habit.`);
      break;
    case 'Senior':
    case 'Specialist':
      parts.push(`Needs deep experience as ${from}; add formal credentials (${r.skills}) and working knowledge of AI governance.`);
      break;
    default:
      parts.push(`Leadership track from senior ${r.industry.toLowerCase()} roles; show you have run an accountable AI programme.`);
  }
  if (r.noDegree) parts.push('No degree required: a certificate, licence or portfolio is enough.');
  if (r.changer) parts.push('Open to career changers who bring domain knowledge.');
  if (r.freelance) parts.push('Can start as a freelancer or independent consultant.');
  return parts.join(' ');
}

function parse(): Role[] {
  const out: Role[] = [];
  let id = 1;
  for (const s of SEEDS) {
    for (const line of s.rows.split('\n')) {
      const f = line.split('|').map((x) => x.trim());
      if (f.length < 10) continue;
      const [existing, proposedRaw, code, caps, ai, human, verify, daily, skills, flags] = f;
      const type = TYPE[code[0]];
      const emergence = EMERGENCE[code[1]];
      const demandN = Number(code[2]);
      const proposed = proposedRaw || existing;
      const fl = flags === '—' ? [] : flags.split(',');
      const base = {
        industry: s.name,
        group: s.group,
        existing,
        proposed,
        label: type === 'Evolved' && existing !== '—' && existing !== proposed ? `${existing} → ${proposed}` : proposed,
        type,
        emergence,
        demand: DEMAND[demandN - 1],
        demandN,
        // Horizon is bounded by evidence: established roles are now; emerging ones land by 2030; speculative ones are later.
        horizon: HORIZON[emergence === 'Already existing' ? 0 : emergence === 'Emerging' ? (code[3] === '3' || (code[0] === 'N' && code[3] !== '1') ? 1 : 0) : code[3] === '3' || demandN <= 2 ? 2 : 1],
        level: LEVEL[code[4]],
        caps: caps.split(',').map(Number).filter(Boolean),
        ai: ai === '—' ? 'Little direct AI execution; AI mainly supports scheduling, documentation and information.' : ai,
        human,
        verify: verify === '—' ? 'Mainly the outcome for the person served.' : verify,
        daily,
        employer: s.employers,
        skills,
        evidence:
          (type === 'Existing' || emergence === 'Already existing'
            ? 'Observed: established occupation/specialism. '
            : emergence === 'Emerging'
              ? 'Observed signals plus interpretation: title or duties appear in parts of the market but are not yet a mature occupation. '
              : 'Prediction: plausible from trends, no evidence of broad adoption yet. ') + `Basis: ${s.evidence}.`,
        confidence: CONF[emergence],
        remote: fl.includes('r'),
        freelance: fl.includes('f'),
        changer: fl.includes('c'),
        noDegree: fl.includes('d'),
      };
      out.push({ id: id++, ...base, entry: entryPath(base) });
    }
  }
  return out;
}

export const ROLES: Role[] = parse();
export const INDUSTRIES: { name: string; group: string; count: number }[] = SEEDS.map((s) => ({
  name: s.name,
  group: s.group,
  count: ROLES.filter((r) => r.industry === s.name).length,
}));
export const GROUPS = [...new Set(SEEDS.map((s) => s.group))];

const EMERGENCE_W: Record<Emergence, number> = { 'Already existing': 3, Emerging: 2, Speculative: 1 };

// Capability fit for a lens: share of the role's capabilities that fall in the lens, plus breadth of overlap.
export function lensScore(r: Role, caps: number[]): number {
  const hit = r.caps.filter((c) => caps.includes(c)).length;
  if (!hit) return 0;
  return hit * 10 + (hit / r.caps.length) * 10 + r.demandN;
}

export type Ranking = { key: string; name: string; why: string; roles: { role: Role; reason: string }[] };

const top = (list: Role[], score: (r: Role) => number, reason: (r: Role) => string, n = 50) =>
  list
    .map((r) => ({ r, s: score(r) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.r.proposed.localeCompare(b.r.proposed))
    .slice(0, n)
    .map((x) => ({ role: x.r, reason: reason(x.r) }));

const capsIn = (r: Role, caps: number[]) => r.caps.filter((c) => caps.includes(c)).map(capName).join(', ');

export function rankings(): Ranking[] {
  const lensRanks: Ranking[] = LENSES.map((l) => ({
    key: l.key,
    name: `Top 50: ${l.name}`,
    why: l.why + ' Ranked by capability overlap, then demand. Human involvement is not the same as pay or demand.',
    roles: top(ROLES, (r) => lensScore(r, l.caps), (r) => `Core capabilities: ${capsIn(r, l.caps)}. Human must own: ${r.human}`),
  }));
  return [
    ...lensRanks,
    {
      key: 'new',
      name: 'Top 50: newly emerging professions',
      why: 'New roles, ranked by evidence of emergence first, then demand outlook.',
      roles: top(ROLES.filter((r) => r.type === 'New'), (r) => EMERGENCE_W[r.emergence] * 10 + r.demandN * 2 + (r.horizon === '2026–2027' ? 2 : 0), (r) => `${r.emergence}. Solves: ${r.human}`),
    },
    {
      key: 'evolved',
      name: 'Top 50: evolved professions',
      why: 'Existing jobs whose human core grows as AI takes execution. Ranked by demand, then evidence.',
      roles: top(ROLES.filter((r) => r.type === 'Evolved'), (r) => r.demandN * 10 + EMERGENCE_W[r.emergence] * 3, (r) => `AI takes: ${r.ai}. Human value moves to: ${r.human}`),
    },
    {
      key: 'freelance',
      name: 'Top 50: freelancers and independents',
      why: 'Roles that can be sold as a service or consultancy. Ranked by demand and evidence.',
      roles: top(ROLES.filter((r) => r.freelance), (r) => r.demandN * 10 + EMERGENCE_W[r.emergence] * 3 + (r.remote ? 2 : 0), (r) => `Sellable service: ${r.daily}${r.remote ? ' Remote possible.' : ''}`),
    },
    {
      key: 'changers',
      name: 'Top 50: accessible to career changers',
      why: 'Roles that reward domain knowledge from another career. No-degree routes get extra weight.',
      roles: top(ROLES.filter((r) => r.changer), (r) => r.demandN * 10 + EMERGENCE_W[r.emergence] * 3 + (r.noDegree ? 4 : 0) + (r.level === 'Entry' ? 2 : 0), (r) => `${r.noDegree ? 'No degree needed. ' : ''}Bring: ${r.skills}`),
    },
  ];
}

// Top 100 profile list: demand, evidence and breadth of human capability.
export function top100(): Role[] {
  return [...ROLES]
    .sort((a, b) => b.demandN * 10 + EMERGENCE_W[b.emergence] * 4 + b.caps.length - (a.demandN * 10 + EMERGENCE_W[a.emergence] * 4 + a.caps.length) || a.id - b.id)
    .slice(0, 100);
}

export type Profile = {
  who: string;
  transitions: string;
  tools: string;
  strengthen: string;
  credentials: string;
  remote: string;
  freelance: string;
  consultant: string;
  portfolio: string;
  plan: string[];
};

export function profile(r: Role): Profile {
  const from = r.existing !== '—' ? r.existing : `people in ${r.industry.toLowerCase()}`;
  return {
    who: `People who enjoy ${r.caps.slice(0, 3).map(capName).join(', ').toLowerCase()} and want to own outcomes rather than produce volume.`,
    transitions: `${from}; adjacent roles in ${r.industry.toLowerCase()}; ${r.group.toLowerCase()} professionals with domain depth.`,
    tools: `AI assistants that do: ${r.ai.toLowerCase()} Plus evaluation, logging and documentation tools used to check that work.`,
    strengthen: r.caps.map(capName).join(', '),
    credentials: `${r.skills}. ${r.type !== 'Existing' ? 'Add a recognised AI literacy or governance course (e.g. vendor AI fundamentals, IAPP AIGP or ISO/IEC 42001 training where relevant).' : ''}`,
    remote: r.remote ? 'Yes, largely or partly remote.' : 'Mostly on site or in person.',
    freelance: r.freelance ? 'Yes.' : 'Usually employed; freelancing is limited.',
    consultant: r.freelance && r.level !== 'Entry' ? 'Yes, once you have a track record.' : 'Possible later, after employed experience.',
    portfolio: `Take a real sample of ${r.verify.toLowerCase().replace(/\.$/, '')}, run it through current AI tools, then publish a short case study: what the AI got right, what you caught, and the decision you would sign off.`,
    plan: [
      `Days 1–7: learn the workflow. Map the tasks in this role and mark which ones AI does: ${r.ai.toLowerCase()}`,
      `Days 8–14: practise with the tools on public or sample data, and keep an error log.`,
      `Days 15–23: build the portfolio project and write up the human judgment you applied.`,
      `Days 24–30: talk to 5 people who do this work (${r.employer.split(',')[0].toLowerCase()} and others), get feedback, and apply or pitch a pilot.`,
    ],
  };
}

export const STATS = {
  roles: ROLES.length,
  industries: SEEDS.length,
  evolved: ROLES.filter((r) => r.type === 'Evolved').length,
  newRoles: ROLES.filter((r) => r.type === 'New').length,
  existing: ROLES.filter((r) => r.type === 'Existing').length,
};
