import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser, safeNext } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';
import { SpecializationsInput } from '@/components/SpecializationsInput.tsx';
import { proGaps, LANGUAGES } from '@/lib/pros.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { proProfileAction } from '@/app/actions/market.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { LinkedInIcon } from '@/components/ProBits.tsx';

export const metadata: Metadata = { title: 'Your professional profile', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function ProSetup({ searchParams }: { searchParams: Promise<{ next?: string; seat?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const user = await requireUser('/pro/setup');
  const p = (await getProfile(user.id))!;
  const gaps = proGaps(p);
  const langs = p.languages ? p.languages.split(',') : ['English'];
  return (
    <div className="wrap wrap-narrow section">
      <h1 className="h2">{sp.seat ? 'One step before your seat' : 'Your professional profile'}</h1>
      <p className="lead" style={{ marginTop: 8 }}>
        {sp.seat
          ? 'Clients see this next to your name when you sit at their table. It takes two minutes and you only do it once.'
          : 'This is your public profile, like on Upwork: clients find you in the directory and see it on every table you sit at.'}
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
          <span className="hint">One line about what you do best. Shown under your name.</span>
        </label>
        <label className="field">
          <span className="label row" style={{ ['--gap' as string]: '6px', display: 'inline-flex' }}>
            <LinkedInIcon size={16} /> LinkedIn profile
          </span>
          <input className="input" name="linkedin" defaultValue={p.linkedin_url} inputMode="url" maxLength={200} placeholder="linkedin.com/in/your-name" required />
          <span className="hint">Required for every professional. It shows as a LinkedIn badge next to your name.</span>
        </label>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
          <legend className="label">Roles you work as</legend>
          <div className="chips">
            {ROLE_KEYS.map((r) => (
              <label key={r} className="chip" style={{ cursor: 'pointer' }}>
                <input type="checkbox" name="roles" value={r} defaultChecked={p.skills.includes(r)} style={{ accentColor: ROLES[r].color }} />
                {ROLES[r].name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="row row-wrap" style={{ ['--gap' as string]: '12px', alignItems: 'flex-start' }}>
          <label className="field grow" style={{ minWidth: 200 }}>
            <span className="label">Country you work from</span>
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
            <span className="label">Usual fixed price ($)</span>
            <input className="input" name="rate" inputMode="decimal" defaultValue={p.rate_cents ? String(p.rate_cents / 100) : ''} placeholder="Optional" />
          </label>
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Your specialisations</span>
          <SpecializationsInput name="specializations" initial={p.specializations} specs={specializationTitles().map((x) => x.title)} />
          <span className="hint">Pick titles from the role market so clients find you, or type your own. Up to 12.</span>
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
          <legend className="label">Languages you work in</legend>
          <div className="chips">
            {LANGUAGES.map((l) => (
              <label key={l} className="chip" style={{ cursor: 'pointer' }}>
                <input type="checkbox" name="languages" value={l} defaultChecked={langs.includes(l)} />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <details open={!sp.seat}>
          <summary className="small strong" style={{ cursor: 'pointer', marginTop: 16 }}>
            About you and your work (optional)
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
            <span>Available for new tables now</span>
          </label>
        </details>
        <div style={{ marginTop: 20 }}>
          <SubmitButton className="btn btn-ember btn-lg" pendingText="Saving…">
            {sp.seat ? 'Save and go back to the seat' : 'Save profile'}
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
