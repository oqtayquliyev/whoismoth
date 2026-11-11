import type { Metadata } from "next";
import Link from "next/link";
import { HxSlow } from "@/components/human/HxSlow.tsx";
import {
  ActiveFilters,
  CompareBox,
  CompareProvider,
  Pager,
} from "@/components/human/RoleFilters.tsx";
import { ExploreGraph } from "@/components/human/ExploreGraph.tsx";
import { graphView, type GKind } from "@/lib/human/graph.ts";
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

const tone = (o: Outlook): "up" | "flat" | "down" =>
  o === "growing" || o === "specialized"
    ? "up"
    : o === "shrinking" || o === "displaced"
      ? "down"
      : "flat";
export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const f = parseRoleFilters(sp);
  // The explorer starts from what the filters point at: one industry, capability or family on its own becomes the
  // focus; anything else is "this selection" of the market. From there it can be walked in place.
  const keys = Object.entries(sp).filter(([k, v]) => v && !["page", "sort"].includes(k));
  const only = keys.length === 1 ? keys[0] : null;
  const single = only && !String(only[1]).includes(",") ? only : null;
  const start: { kind: GKind; id: string } =
    single?.[0] === "ind"
      ? { kind: "industry", id: String(single[1]) }
      : single?.[0] === "c"
        ? { kind: "capability", id: String(single[1]) }
        : single?.[0] === "fam"
          ? { kind: "family", id: String(single[1]) }
          : { kind: "market", id: new URLSearchParams(keys.map(([k, v]) => [k, String(v)]).sort()).toString() };
  const data = await budget(
    "role market",
    Promise.all([
      hxIndex(),
      industryList(),
      searchRoles({ ...f, size: 20 }),
      marketFacets(f),
      graphView(start.kind, start.id).catch(() => null),
    ]),
    9000,
  );
  if (!data) return <HxSlow href="/human-jobs/roles" />;
  const [idx, inds, res, facets, graph] = data;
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
        <ExploreGraph
          key={`${start.kind}.${start.id}`}
          initial={graph}
          start={start}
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
