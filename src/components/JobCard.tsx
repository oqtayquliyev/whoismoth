// A project as a compact job listing (Upwork Find Work): details on the left, budget, table and apply on the right.
import Link from 'next/link';
import type { JobView } from '@/lib/jobView.ts';
import { money } from '@/lib/roles.ts';
import { countryName } from '@/lib/pros.ts';
import { CONNECTS_PER_APPLICATION } from '@/lib/connects.ts';
import { MiniTable, seatColor } from './MiniTable.tsx';
import { IPin, IStar, IVerified } from './Icons.tsx';

const k = (cents: number) => {
  const d = cents / 100;
  if (d >= 1000) return `$${(d / 1000).toFixed(d % 1000 >= 100 ? 1 : 0)}k`;
  return `$${Math.round(d)}`;
};

export function JobCard({ job, applyHref }: { job: JobView; applyHref?: string }) {
  const open = job.roles.filter((r) => r.open).length;
  const hourly = job.roles.some((r) => r.hourly);
  const fixed = job.roles.some((r) => !r.hourly);
  const pricing = hourly && fixed ? 'Fixed + hourly' : hourly ? 'Hourly' : 'Fixed-price';
  const c = job.client;
  return (
    <article className="jc">
      <div className="jc-main">
        <p className="jc-meta">
          {job.example ? <span className="jc-ex">Example</span> : null}
          Posted {job.posted}
          <span aria-hidden="true">·</span>
          <span className="jc-cat">{job.category}</span>
        </p>
        <h3 className="jc-title">
          <Link href={job.href}>{job.title}</Link>
        </h3>
        <p className="jc-facts">
          <span>{pricing}</span>
          <span>{job.roles.length} roles</span>
          <span>{job.sequential ? 'In order' : 'Flexible order'}</span>
          {job.duration ? <span>{job.duration}</span> : null}
        </p>
        <p className="jc-desc">{job.description}</p>
        <ul className="jc-roles" aria-label="Roles">
          {job.roles.map((r, i) => (
            <li key={i} className={r.open ? 'open' : r.working ? 'working' : 'filled'}>
              <i className="jc-dot" style={{ background: seatColor({ name: r.name }) }} />
              <span className="jc-role-n">{r.name}</span>
              <b>
                {money(r.cents)}
                {r.hourly ? ' max' : ''}
              </b>
              {!r.open ? <i>{r.working ? 'Working' : 'Filled'}</i> : null}
            </li>
          ))}
        </ul>
        {job.tags.length ? (
          <ul className="jc-tags" aria-label="Skills">
            {job.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : null}
        <p className="jc-client">
          {c.paymentVerified ? (
            <span>
              <IVerified size={15} /> Payment verified
            </span>
          ) : (
            <span className="muted">Payment unverified</span>
          )}
          {c.rating !== null ? (
            <span>
              <IStar size={15} /> {c.rating.toFixed(1)}
            </span>
          ) : null}
          {c.spentCents ? <span>{k(c.spentCents)} spent</span> : null}
          {c.hireRate !== undefined && c.hireRate !== null ? <span className={c.hireRate >= 0.6 ? 'good' : 'bad'}>{Math.round(c.hireRate * 100)}% hire rate</span> : null}
          {c.cancelled ? <span className="bad">{c.cancelled} cancelled</span> : null}
          {c.country ? (
            <span>
              <IPin size={15} /> {countryName(c.country)}
            </span>
          ) : null}
        </p>
      </div>
      <aside className="jc-side">
        <div className="jc-budget">
          <span>Budget</span>
          <b>{money(job.budgetCents)}</b>
          <i>{pricing}</i>
        </div>
        <div className="jc-table">
          <MiniTable seats={job.roles.map((r) => ({ name: r.name, cents: r.cents, open: r.open, working: r.working }))} size={104} />
          <span>
            <b>{open}</b> of {job.roles.length} roles open
          </span>
        </div>
        {open && !applyHref && !job.example ? (
          <a className="btn btn-ink btn-sm jc-apply" href={`${job.href}/apply`} target="_blank" rel="noopener">
            Apply
          </a>
        ) : (
          <Link className="btn btn-ink btn-sm jc-apply" href={applyHref ?? job.href}>
            {open ? 'Apply' : 'View project'}
          </Link>
        )}
        {open ? <span className="jc-connects">{CONNECTS_PER_APPLICATION} Connect to apply</span> : null}
      </aside>
    </article>
  );
}
