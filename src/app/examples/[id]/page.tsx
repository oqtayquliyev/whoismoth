import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JOBS, STATE_CLASS, usd } from '@/components/Showcase.tsx';
import { RoundTableSvg } from '@/components/RoundTable.tsx';
import { ProductArt } from '@/components/ProductArt.tsx';
import { Portrait } from '@/components/Portrait.tsx';
import { hasPhoto, productPhoto } from '@/lib/photos.ts';
import { COUNTRY_OF } from '@/lib/people.ts';
import { ROLES, ROLE_ORDER, inWorkingOrder } from '@/lib/roles.ts';

export function generateStaticParams() {
  return JOBS.map((j) => ({ id: j.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const j = JOBS.find((x) => x.id === id);
  return j ? { title: `${j.name} (example table)`, description: j.brief } : { title: 'Example not found' };
}

export default async function ExamplePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = JOBS.find((x) => x.id === id);
  if (!job) notFound();
  const rows = inWorkingOrder(job.rows);
  const pool = rows.reduce((a, r) => a + r.cents, 0);
  const open = rows.filter((r) => r.state === 'Open').length;
  return (
    <div className="wrap section">
      <p className="notice small" style={{ marginBottom: 24 }}>
        This is an example table that shows how a real one works. <Link className="link" href="/submit">Put your own product on the table</Link> to get the same page.
      </p>
      <header className="row row-wrap pg-head" style={{ ['--gap' as string]: '20px', alignItems: 'flex-start', marginBottom: 36 }}>
        <ProductArt kind={job.art} size={96} photo={productPhoto(job.id)} />
        <div className="grow" style={{ minWidth: 240 }}>
          <h1 className="h2 pg-title">{job.name}</h1>
          <p className="lead" style={{ marginTop: 4 }}>{job.brief}</p>
          <div className="tags" style={{ marginTop: 10 }}>
            <span className="pill pill-ok">Open</span>
            <span>{job.kind}</span>
            <span className="sep" />
            <span>by {job.owner}</span>
          </div>
        </div>
      </header>

      <div className="stack" style={{ ['--gap' as string]: '44px' }}>
        <section aria-labelledby="t">
          <h2 id="t" className="h2" style={{ marginBottom: 6 }}>The table</h2>
          <p className="muted small" style={{ marginBottom: 8 }}>{open} of {job.rows.length} seats open · {usd(pool)} in seats</p>
          <RoundTableSvg
            seats={rows.map((r, i) => ({ id: `${job.id}-${i}`, role: r.role, open: r.state === 'Open', judgeName: r.state === 'Open' ? null : r.person, rewardCents: r.cents, person: r.state === 'Open' ? undefined : r.person, photo: hasPhoto(r.person) }))}
            rotation={18}
            lit={null}
            portraits
            idPrefix={`ex-${job.id}`}
            label={`${job.name} table`}
            centerTitle={job.name}
            centerSub={usd(pool)}
          />
        </section>

        <section aria-labelledby="p">
          <h2 id="p" className="h2" style={{ marginBottom: 14 }}>Who is at the table</h2>
          <div className="pp-grid">
            {rows.map((r) => (
              <div key={r.role + r.person} className={`pp${r.state === 'Open' ? ' pp-open' : ''}`} style={{ ['--c' as string]: ROLES[r.role].color }}>
                {r.state === 'Open' ? (
                  <span className="pp-av pp-ghost" aria-hidden="true">+</span>
                ) : (
                  <span className="pp-av"><Portrait name={r.person} size={44} photo={hasPhoto(r.person)} flag={COUNTRY_OF[r.person]} /></span>
                )}
                <div className="pp-t">
                  <b>{r.state === 'Open' ? 'Open seat' : r.person}</b>
                  <span>{ROLES[r.role].name} · {ROLE_ORDER[r.role].step}</span>
                </div>
                <span className="pp-price num">{usd(r.cents)}</span>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="s">
          <h2 id="s" className="h2" style={{ marginBottom: 14 }}>Seats and takes</h2>
          <div className="stack" style={{ ['--gap' as string]: '12px' }}>
            {rows.map((r, i) => (
              <article className="seat" key={r.role + r.person}>
                <div className="seat-head">
                  <span className="pj-stepn">Step {i + 1}</span>
                  <div className="grow">
                    <p className="seat-name">{ROLES[r.role].name}</p>
                    <p className="tiny muted">{r.state === 'Open' ? 'Nobody yet' : r.person}</p>
                  </div>
                  <span className={STATE_CLASS[r.state]}>{r.state}</span>
                </div>
                <p className="seat-asks">{ROLES[r.role].asks}</p>
                {r.take ? <p className="small showcase-take" style={{ marginTop: 10 }}>“{r.take}”</p> : null}
                <div className="seat-foot"><b className="num">{usd(r.cents)}</b></div>
              </article>
            ))}
          </div>
        </section>

        <div className="card card-mist stack" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="h3">Want a table like this?</h2>
          <p className="small muted">Pick the roles you need, set your budget, and share a link or a screenshot. Each approved take is paid the price you set.</p>
          <div className="row row-wrap" style={{ ['--gap' as string]: '10px' }}>
            <Link className="btn btn-ember" href="/submit">Put your product on the table</Link>
            <Link className="btn" href="/spin">Spin for a seat</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
