import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser, safeNext } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';
import { SpecializationsInput, TagPicker } from '@/components/SpecializationsInput.tsx';
import { proGaps, LANGUAGES } from '@/lib/pros.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { AppShell } from '@/components/AppShell.tsx';
import { PortfolioPicker } from '@/components/PortfolioPicker.tsx';
import { portfolioImages } from '@/lib/portfolio.ts';
import { suggestRoles } from '@/lib/roleMarket.ts';
import { proProfileAction } from '@/app/actions/market.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { LinkedInIcon } from '@/components/ProBits.tsx';

export const metadata: Metadata = { title: 'Your professional profile', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ProSetup({ searchParams }: { searchParams: Promise<{ next?: string; seat?: string; welcome?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const user = await requireUser('/pro/setup');
  const p = (await getProfile(user.id))!;
  const gaps = proGaps(p);
  const langs = p.languages ? p.languages.split(',') : ['English'];
  const myTitles = p.specializations.length ? p.specializations : p.skills.map((r) => ROLES[r].name);
  const seen = new Set<string>();
  const roleTitles = [...ROLE_KEYS.map((k) => ROLES[k].name), ...specializationTitles().map((x) => x.title)]
    .filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true)))
    .sort((a, b) => a.localeCompare(b));
  return (
    <AppShell active="profile">
    <div className="wrap wrap-narrow section pro-setup">
      <h1 className="h2">{sp.seat ? 'One step before you apply' : sp.welcome ? 'Set up your professional profile' : 'Edit profile'}</h1>
      <p className="lead" style={{ marginTop: 8 }}>
        {sp.seat
          ? 'Clients see this when you apply.'
          : sp.welcome
            ? 'Fill in the highlighted boxes and you go straight to Find work. It takes two minutes.'
            : 'Shown on your public profile.'}
      </p>
      {gaps.length ? (
        <p className="notice notice-ember small" style={{ marginTop: 14 }}>
          Still needed: {gaps.join(', ')}.
        </p>
      ) : (
        <p className="small muted" style={{ marginTop: 10 }}>
          Your profile is complete. <Link className="link" href={`/u/${p.handle}`}>See it as clients do</Link>.
        </p>
      )}
      <ActionForm action={proProfileAction} className="card stack" id="pro-form">
        <input type="hidden" name="next" value={next} />
        <label className="field">
          <span className="label">Headline</span>
          <input className="input" name="headline" defaultValue={p.headline} maxLength={90} placeholder="Product designer for B2B SaaS onboarding" required />
        </label>
        <label className="field">
          <span className="label row" style={{ ['--gap' as string]: '6px', display: 'inline-flex' }}>
            <LinkedInIcon size={16} /> LinkedIn profile
          </span>
          <input className="input" name="linkedin" defaultValue={p.linkedin_url} inputMode="url" maxLength={200} placeholder="linkedin.com/in/your-name" required />
        </label>
        <div className="row row-wrap" style={{ ['--gap' as string]: '12px', alignItems: 'flex-start' }}>
          <label className="field grow" style={{ minWidth: 200 }}>
            <span className="label">Country</span>
            <select className="select" name="country" defaultValue={p.country ?? ''} required>
              <option value="">Choose…</option>
              {COUNTRIES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ width: 170 }}>
            <span className="label">Years of experience</span>
            <input className="input" name="years" type="number" min={0} max={60} defaultValue={p.years_experience ?? ''} required />
          </label>
          <label className="field" style={{ width: 170 }}>
            <span className="label">Hourly rate ($/h)</span>
            <input className="input" name="hourly" inputMode="decimal" defaultValue={p.hourly_rate_cents ? String(p.hourly_rate_cents / 100) : ''} placeholder="e.g. 45" />
          </label>
          <label className="field" style={{ width: 170 }}>
            <span className="label">From, fixed ($)</span>
            <input className="input" name="rate" inputMode="decimal" defaultValue={p.rate_cents ? String(p.rate_cents / 100) : ''} placeholder="Optional" />
          </label>
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Roles you work as</span>
          <SpecializationsInput name="specializations" initial={myTitles} specs={roleTitles} suggestions={suggestRoles(myTitles)} />
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Portfolio images</span>
          <PortfolioPicker initial={await portfolioImages(user.id)} />
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Languages</span>
          <TagPicker name="languages" initial={langs} options={[...LANGUAGES]} max={8} placeholder="Add a language" />
        </div>
        <details open={!sp.seat}>
          <summary className="small strong" style={{ cursor: 'pointer', marginTop: 16 }}>
            About and portfolio
          </summary>
          <label className="field">
            <span className="label">Overview</span>
            <textarea className="textarea" name="bio" defaultValue={p.bio} maxLength={1200} style={{ minHeight: 120 }} placeholder="What you are great at, the kind of products you have worked on, and how you like to work." />
          </label>
          <label className="field">
            <span className="label">Portfolio link</span>
            <input className="input" name="portfolioUrl" defaultValue={p.portfolio_url ?? ''} maxLength={300} placeholder="https://" />
          </label>
          <label className="check" style={{ marginTop: 14 }}>
            <input type="checkbox" name="available" defaultChecked={Boolean(p.available)} />
            <span>Available for work</span>
          </label>
        </details>
        <div style={{ marginTop: 20 }}>
          <SubmitButton className="btn btn-ember btn-lg" pendingText="Saving…">
            {sp.seat ? 'Save and go back to the seat' : 'Save profile'}
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
    </AppShell>
  );
}
