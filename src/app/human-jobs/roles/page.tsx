import type { Metadata } from "next";
import Link from "next/link";
import { HxSlow } from "@/components/human/HxSlow.tsx";
import {
  ActiveFilters,
  CompareBox,
  CompareProvider,
  Pager,
} from "@/components/human/RoleFilters.tsx";
import {
  MarketRoots,
  type RootItem,
  type RootNode,
} from "@/components/human/MarketRoots.tsx";
import {
  ExposureBand,
  OutlookTrend,
} from "@/components/human/MarketCharts.tsx";
import {
  budget,
  hxIndex,
  industryList,
  marketFacets,
  roleGrowth,
  searchRoles,
} from "@/lib/human/store.ts";
import { parseRoleFilters } from "@/lib/human/params.ts";
import {
  CLASS_LABEL,
  OUTLOOK_LABEL,
  TIMELINE_LABEL,
  type Outlook,
} from "@/lib/human/mapping.ts";
import { HORIZONS } from "@/lib/human/futureSeed.ts";
import { IMPORTANCE } from "@/lib/human/families.ts";

export const metadata: Metadata = {
  title: "Role market",
  alternates: { canonical: "/human-jobs/roles" },
};
export const dynamic = "force-dynamic";

const LABELS = {
  out: OUTLOOK_LABEL,
  cls: CLASS_LABEL,
  tl: TIMELINE_LABEL,
  ai: {
    low: "Low AI exposure",
    medium: "Medium AI exposure",
    high: "High AI exposure",
    automation: "High task automation",
    accountability: "High human accountability",
    physical: "Significant physical intervention",
  },
  imp: {
    essential: "Essential",
    valuable: "Highly valuable",
    complementary: "Complementary",
  },
  edu: { nodegree: "No degree required", degree: "Degree or licence typical" },
} as Record<string, Record<string, string>>;

const tone = (o: Outlook): RootItem["tone"] =>
  o === "growing" || o === "specialized"
    ? "up"
    : o === "shrinking" || o === "displaced"
      ? "down"
      : "flat";
const level = (o: Outlook) =>
  o === "growing"
    ? 3
    : o === "specialized"
      ? 3
      : o === "stable" || o === "unclear"
        ? 2
        : 1;

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const f = parseRoleFilters(sp);
  // Growing roles are looked up on their own (not taken from this page of results), so the branch is never empty
  // when the count says there are some.
  const up = (
    f.outlook?.length
      ? f.outlook.filter((o) => o === "growing" || o === "specialized")
      : ["growing", "specialized"]
  ) as typeof f.outlook;
  const data = await budget(
    "role market",
    Promise.all([
      hxIndex(),
      industryList(),
      searchRoles({ ...f, size: 20 }),
      marketFacets(f),
      up?.length
        ? searchRoles({ ...f, outlook: up, page: 1, sort: "growth", size: 16 })
        : Promise.resolve(null),
    ]),
    9000,
  );
  if (!data) return <HxSlow href="/human-jobs/roles" />;
  const [idx, inds, res, facets, growingRes] = data;
  const capNames = Object.fromEntries(
    (f.caps ?? []).map((c) => [c, idx.caps.get(c)?.name ?? c]),
  );
  const famName = Object.fromEntries(idx.families.map((x) => [x.id, x.name]));
  const indName = Object.fromEntries(
    inds.map((i) => [i.industry_slug, i.industry]),
  );
  const labels = { ...LABELS, c: capNames, fam: famName, ind: indName };

  // URL helpers that keep the current filters.
  const href = (set: Record<string, string>) => {
    const p = new URLSearchParams(
      Object.entries(sp).filter((e): e is [string, string] => Boolean(e[1])),
    );
    p.delete("page");
    for (const [k, v] of Object.entries(set)) v ? p.set(k, v) : p.delete(k);
    return `/human-jobs/roles${p.toString() ? `?${p}` : ""}`;
  };
  const addCap = (id: string) =>
    href({ c: [...new Set([...(f.caps ?? []), id])].join(",") });

  // The focus: whatever the person narrowed down to.
  const caps = f.caps ?? [];
  const focus =
    f.industry?.length === 1
      ? { eyebrow: "Industry", title: indName[f.industry[0]] ?? "Industry" }
      : caps.length
        ? {
            eyebrow: caps.length > 1 ? "Capabilities" : "Capability",
            title:
              caps
                .slice(0, 3)
                .map((c) => capNames[c])
                .join(" + ") + (caps.length > 3 ? ` +${caps.length - 3}` : ""),
          }
        : f.family?.length === 1
          ? { eyebrow: "Capability family", title: famName[f.family[0]] }
          : f.q
            ? { eyebrow: "Search", title: `“${f.q}”` }
            : f.outlook?.length === 1
              ? { eyebrow: "Outlook", title: OUTLOOK_LABEL[f.outlook[0]] }
              : { eyebrow: "Role market", title: "All roles" };

  const growingRoles = growingRes?.items ?? [];
  const roleItem = (r: (typeof res.items)[number]): RootItem => {
    const g = roleGrowth(r.id);
    return {
      label: r.title,
      href: `/human-jobs?role=${r.id}`,
      meta: `${g > 0 ? "+" : ""}${g}%`,
      tone: tone(r.outlook),
      level: level(r.outlook),
    };
  };
  const nodes: RootNode[] = [
    {
      key: "roles",
      label: facets.total === 1 ? "Role" : "Roles",
      count: facets.total,
      icon: "briefcase",
      items: res.items.slice(0, 16).map(roleItem),
    },
    {
      key: "industries",
      label: facets.industryCount === 1 ? "Industry" : "Industries",
      count: facets.industryCount,
      icon: "layers",
      items: facets.industries.map((i) => ({
        label: i.name,
        href: href({ ind: i.slug }),
        meta: `${i.n} ${i.n === 1 ? "role" : "roles"}`,
        tone: i.growing ? "up" : "flat",
        level: Math.max(1, Math.min(3, Math.ceil((i.growing / i.n) * 3))),
      })),
    },
    {
      key: "caps",
      label: "Capabilities",
      count: facets.capCount,
      icon: "heart",
      items: facets.caps.map((c) => ({
        label: c.name,
        href: addCap(c.id),
        meta: `${c.n} ${c.n === 1 ? "role" : "roles"}`,
        tone: c.essential ? "up" : "flat",
        level: Math.max(
          1,
          Math.min(3, Math.ceil((c.essential / Math.max(1, c.n)) * 3)),
        ),
      })),
    },
    {
      key: "growing",
      label: "Growing",
      count: facets.growing,
      icon: "barChart",
      items: growingRoles.slice(0, 16).map(roleItem),
    },
    {
      key: "future",
      label: "Future jobs",
      count: facets.futures.length,
      icon: "telescope",
      items: facets.futures.map((x) => ({
        label: x.title,
        href: `/human-jobs/future/${x.id}`,
        meta: HORIZONS.find((h) => h.key === x.horizon)?.label ?? x.horizon,
        tone: "spec",
        level: Math.min(3, x.n),
      })),
    },
  ];
  const pages = Math.max(1, Math.ceil(res.total / res.size));

  return (
    <>
      <header className="mk-head">
        <p className="mk-eyebrow">{focus.eyebrow}</p>
        <h1 className="mk-title">{focus.title}</h1>
        <p className="mk-meta">
          <span>
            {facets.total.toLocaleString("en-US")}{" "}
            {facets.total === 1 ? "role" : "roles"}
          </span>
          <span>
            {facets.industryCount}{" "}
            {facets.industryCount === 1 ? "industry" : "industries"}
          </span>
          <span className="up">
            {facets.total
              ? Math.round((facets.growing / facets.total) * 100)
              : 0}
            % growing
          </span>
        </p>
      </header>

      {facets.total ? (
        <MarketRoots
          eyebrow={focus.eyebrow}
          title={focus.title}
          total={facets.total}
          nodes={nodes}
          initial={f.industry?.length === 1 ? "caps" : "roles"}
        />
      ) : null}

      {facets.total ? (
        <div className="mk-charts">
          <ExposureBand
            total={facets.total}
            growing={facets.growing}
            exposure={facets.exposure}
          />
          <OutlookTrend trend={facets.trend} />
        </div>
      ) : null}

      <section aria-label="Roles" className="mk-results">
        <ActiveFilters labels={labels} total={res.total} />
        <CompareProvider>
          {!res.items.length ? (
            <div className="ha-empty">
              No role matches every filter.{" "}
              <Link className="ha-link" href="/human-jobs/roles">
                Clear all
              </Link>
            </div>
          ) : null}
          <div className="mk-rows">
            {res.items.map((r) => {
              const g = roleGrowth(r.id);
              const t = tone(r.outlook);
              return (
                <article key={r.id} className="mk-row">
                  <div className="mk-row-t">
                    <Link href={`/human-jobs?role=${r.id}`}>{r.title}</Link>
                    <span>
                      {r.industry} · {r.level}
                      {Number(r.remote) ? " · Remote" : ""}
                    </span>
                  </div>
                  <ul
                    className="hsk-chips hsk-xs mk-row-caps"
                    aria-label="Human capabilities"
                  >
                    {[
                      ...r.caps.filter((c) => c.picked),
                      ...r.caps.filter((c) => !c.picked),
                    ]
                      .slice(0, 3)
                      .map((c) => (
                        <li key={c.id} className={c.picked ? "picked" : ""}>
                          <Link
                            href={`/human-jobs/capabilities/${c.id}`}
                            title={IMPORTANCE[c.importance].label}
                          >
                            {c.name}
                          </Link>
                        </li>
                      ))}
                  </ul>
                  <span className={`mk-growth ${t}`}>
                    {g > 0 ? "+" : ""}
                    {g}%
                  </span>
                  <span className={`ha-pill ${t === "flat" ? "" : t}`}>
                    {OUTLOOK_LABEL[r.outlook]}
                  </span>
                  <CompareBox id={r.id} title={r.title} />
                </article>
              );
            })}
          </div>
          <Pager page={res.page} pages={pages} />
        </CompareProvider>
      </section>
    </>
  );
}
