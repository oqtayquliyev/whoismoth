'use client';
// Shown once, right after sign-up, on top of the tables page: "publish a project" or "work as a professional",
// then one or two quick questions. Everything else is asked later, when it is needed.
import { useEffect, useRef, useState } from 'react';
import { GOALS, MAIN_ROLES, ROLES, ROLE_KEYS, type RoleKey } from '@/lib/roles.ts';
import { chooseIntentAction } from '@/app/actions/market.ts';
import { ActionForm, SubmitButton } from './FormKit.tsx';
import { RoleIcon, BriefcaseIcon } from './RoleIcon.tsx';

export function IntentModal({ name }: { name: string }) {
  const [open, setOpen] = useState(true);
  const [side, setSide] = useState<'client' | 'pro' | null>(null);
  const [roles, setRoles] = useState<RoleKey[]>([]);
  const [more, setMore] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);

  const shown = more ? ROLE_KEYS : MAIN_ROLES;
  const toggle = (r: RoleKey) => setRoles((p) => (p.includes(r) ? p.filter((x) => x !== r) : p.length >= 3 ? p : [...p, r]));

  return (
    <dialog ref={dialog} className="intent" aria-labelledby="intent-title" onClose={() => setOpen(false)}>
      <button type="button" className="intent-x" onClick={() => setOpen(false)} aria-label="Decide later">
        ×
      </button>
      <h2 id="intent-title" className="h2">
        Welcome, {name.split(' ')[0]}. What brings you here?
      </h2>
      <p className="muted small" style={{ marginTop: 6 }}>
        Pick one to finish your account. You can do the other any time.
      </p>

      <div className="intent-sides">
        <button type="button" className={`intent-side${side === 'client' ? ' on' : ''}`} onClick={() => setSide('client')} aria-pressed={side === 'client'}>
          <span className="intent-ic">
            <BriefcaseIcon />
          </span>
          <b>I have a project to publish</b>
          <span>Put your product on a table and hire 3 to 5 specialists to plan, design, build and test it. From $25, and you only pay for work you approve.</span>
          <i>Client · stays private</i>
        </button>
        <button type="button" className={`intent-side${side === 'pro' ? ' on' : ''}`} onClick={() => setSide('pro')} aria-pressed={side === 'pro'}>
          <span className="intent-ic">
            <RoleIcon role="designer" size={26} />
          </span>
          <b>I’m a professional, I want to work</b>
          <span>Take a seat at tables that need your skills: design, development, testing, strategy, writing. Get paid for every approved take.</span>
          <i>Professional · public profile</i>
        </button>
      </div>

      {side === 'client' ? (
        <ActionForm action={chooseIntentAction} className="intent-q">
          <input type="hidden" name="as" value="client" />
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">What do you want to find out first? (optional)</legend>
            <div className="chips" role="radiogroup">
              {GOALS.map((g) => (
                <label key={g.key} className="chip" style={{ cursor: 'pointer' }}>
                  <input type="radio" name="goal" value={g.key} style={{ accentColor: 'var(--ember)' }} />
                  {g.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span className="label">Company or project name (optional, never shown publicly)</span>
            <input className="input" name="company" maxLength={80} placeholder="Acme Studio" />
          </label>
          <div className="row row-wrap" style={{ ['--gap' as string]: '10px', marginTop: 16 }}>
            <SubmitButton className="btn btn-ember" pendingText="Saving…">
              Continue: put my product on the table
            </SubmitButton>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Browse tables first
            </button>
          </div>
        </ActionForm>
      ) : null}

      {side === 'pro' ? (
        <ActionForm action={chooseIntentAction} className="intent-q">
          <input type="hidden" name="as" value="pro" />
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">Your main roles (up to 3)</legend>
            <div className="chips">
              {shown.map((r) => (
                <label key={r} className="chip" style={{ cursor: 'pointer', ['--c' as string]: ROLES[r].color }} aria-pressed={roles.includes(r)}>
                  <input type="checkbox" name="roles" value={r} checked={roles.includes(r)} onChange={() => toggle(r)} disabled={!roles.includes(r) && roles.length >= 3} style={{ accentColor: ROLES[r].color }} />
                  {ROLES[r].name}
                </label>
              ))}
              {!more ? (
                <button type="button" className="chip" onClick={() => setMore(true)}>
                  More roles…
                </button>
              ) : null}
            </div>
          </fieldset>
          <label className="field">
            <span className="label">Your LinkedIn profile</span>
            <input className="input" name="linkedin" inputMode="url" maxLength={200} placeholder="linkedin.com/in/your-name" required />
            <span className="hint">Required. It sits next to your name so clients know you are real.</span>
          </label>
          <div className="row row-wrap" style={{ ['--gap' as string]: '10px', marginTop: 16 }}>
            <SubmitButton className="btn btn-ember" pendingText="Saving…">
              Continue: show me tables for my roles
            </SubmitButton>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Decide later
            </button>
          </div>
        </ActionForm>
      ) : null}
    </dialog>
  );
}
