import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { isRole, money } from '@/lib/roles.ts';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { HowItWorksArt } from '@/components/HowItWorksArt.tsx';
import { CompanyLogo } from '@/components/CompanyLogo.tsx';
import { TrustStrip } from '@/components/TrustStrip.tsx';
import { getProfile } from '@/lib/users.ts';
import { promotedVacancies } from '@/lib/workspace.ts';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const searching = Boolean(sp.q || sp.cat || isRole(sp.role) || sp.min || sp.ends || sp.mine);
  const vacancies = searching ? [] : await promotedVacancies(8);

  return (
    <>
      {!searching ? (
        <section className="hiw">
          <div className="wrap">
            <p className="hiw-kicker">Projects, roles and the people on them</p>
            <h1 className="hiw-title">A team of real people around your project. You see who is working, and pay for approved work.</h1>
            <div className="hiw-frame">
              <HowItWorksArt />
            </div>
            <div className="hiw-cta">
              <Link href="/submit" className="btn btn-ember btn-lg">
                I need human professionals
              </Link>
              <Link href="/tables" className="btn btn-lg">
                I’m looking for a project
              </Link>
            </div>
            <TrustStrip />
          </div>
        </section>
      ) : null}

      {vacancies.length ? (
        <section className="wrap section" aria-labelledby="vac-title" style={{ paddingBottom: 0 }}>
          <h2 id="vac-title" className="list-title" style={{ marginBottom: 10 }}>
            Open roles clients are promoting
          </h2>
          <div className="vac-grid">
            {vacancies.map((v) => (
              <Link key={v.seatId} href={`/p/${v.slug}#table`} className="vac">
                <CompanyLogo logoId={v.logoId} name={v.company || v.product} size={30} />
                <span className="vac-t">
                  <b>{v.role}</b>
                  <span>
                    {v.company ? `${v.company} · ` : ''}
                    {v.product}
                  </span>
                </span>
                <span className="vac-pay">{v.hourlyCents ? `${money(v.hourlyCents)}/h` : money(v.cents)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="wrap section">
        <TableBrowser sp={sp} basePath="/" userId={user?.id ?? null} myRoles={profile?.skills ?? []} heading={searching ? undefined : 'Projects on the table'} />
      </div>
    </>
  );
}
