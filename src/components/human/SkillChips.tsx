// Human skills shown next to a specialization: compact chips, or an expandable "Human skills" row with an arrow.
// Server-safe (no hooks). Each chip links to the capability page so the skill is explained, not just named.
import Link from 'next/link';
import { HxIcon } from './HxIcon.tsx';

export interface SkillChip {
  id: string;
  name: string;
}

export function SkillChips({ skills, max = 4, size = 'sm', link = true }: { skills: SkillChip[]; max?: number; size?: 'xs' | 'sm'; link?: boolean }) {
  if (!skills.length) return null;
  const shown = skills.slice(0, max);
  const more = skills.length - shown.length;
  return (
    <ul className={`hsk-chips hsk-${size}`} aria-label="Human skills">
      {shown.map((s) => (
        <li key={s.id}>
          {link ? (
            <Link href={`/human-jobs/capabilities/${s.id}`} title={`What ${s.name.toLowerCase()} means and where it matters`}>
              {s.name}
            </Link>
          ) : (
            <span>{s.name}</span>
          )}
        </li>
      ))}
      {more > 0 ? <li className="hsk-more">+{more}</li> : null}
    </ul>
  );
}

/** "Human skills ▾" under a specialization: closed by default, opens to the chips. */
export function SkillExpand({ skills, label = 'Human skills', open = false }: { skills: SkillChip[]; label?: string; open?: boolean }) {
  if (!skills.length) return null;
  return (
    <details className="hsk-x" open={open}>
      <summary>
        <HxIcon name="sparkles" size={13} />
        <span>{label}</span>
        <i>{skills.length}</i>
        <HxIcon name="chevronDown" size={13} className="hsk-x-arrow" />
      </summary>
      <SkillChips skills={skills} max={12} size="xs" />
    </details>
  );
}

/** For a whole team: "Human skills · N ▾" opening to one row per role (role name, then its chips). */
export function RoleSkillsExpand({ roles, label = 'Human skills this team needs' }: { roles: { name: string; skills: SkillChip[] }[]; label?: string }) {
  const withSkills = roles.filter((r) => r.skills.length);
  if (!withSkills.length) return null;
  const total = new Set(withSkills.flatMap((r) => r.skills.map((s) => s.id))).size;
  return (
    <details className="hsk-x hsk-team">
      <summary>
        <HxIcon name="sparkles" size={13} />
        <span>{label}</span>
        <i>{total}</i>
        <HxIcon name="chevronDown" size={13} className="hsk-x-arrow" />
      </summary>
      <div className="hsk-team-rows">
        {withSkills.map((r, i) => (
          <div key={`${r.name}-${i}`}>
            <b>{r.name}</b>
            <SkillChips skills={r.skills} max={5} size="xs" />
          </div>
        ))}
      </div>
    </details>
  );
}
