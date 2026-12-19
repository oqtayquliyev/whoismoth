import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';
import {
  analyzeTeamComposition,
  enrichRoleIntelligence,
  generateProjectPlan,
  getProjectPlan,
  listProjectBlueprints,
  type ProjectPlanResponse,
} from '@/lib/human/projectIntelligence.ts';
import { ProjectPlannerWorkspace } from '@/components/human/ProjectPlannerWorkspace.tsx';

export const metadata: Metadata = {
  title: 'Project Requirements Infographic & Team Planner',
  description:
    'Map every professional role, specialization, tiered human capability, and collaboration connection your project needs—then launch an interactive project table.',
  alternates: { canonical: '/project-planner' },
};

export const dynamic = 'force-dynamic';

export default async function ProjectPlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; type?: string; role?: string }>;
}) {
  const sp = await searchParams;
  const [user, blueprints] = await Promise.all([currentUser(), listProjectBlueprints()]);

  let initialPlan: ProjectPlanResponse | null = null;

  if (sp.plan) {
    const saved = await getProjectPlan(sp.plan);
    if (saved) {
      const bp = blueprints.find((b) => b.slug === saved.blueprintSlug);
      const analysis = analyzeTeamComposition(saved.roles, bp, `${saved.objectives.join(' ')} ${saved.outcomes.join(' ')} ${saved.brief}`);
      initialPlan = {
        planId: saved.id,
        blueprintSlug: saved.blueprintSlug,
        title: saved.title,
        projectType: saved.projectType,
        category: saved.category,
        summary: bp?.summary ?? 'Custom interactive project team workspace.',
        workOrder: saved.workOrder,
        objectives: saved.objectives,
        outcomes: saved.outcomes,
        brief: saved.brief,
        totalBudgetCents: saved.roles.reduce((s, r) => s + (Number(r.budgetCents) || 0), 0),
        roles: saved.roles,
        edges: saved.edges,
        ...analysis,
      };
    }
  }

  if (!initialPlan) {
    initialPlan = await generateProjectPlan({
      blueprintSlug: sp.type || 'saas-product',
    });
    // If opened from a specific profession (e.g. "Hire role" or "Plan a project with this role"), ensure that role is in the plan.
    if (sp.role && sp.role.trim()) {
      const want = sp.role.trim();
      if (!initialPlan.roles.some((r) => r.title.toLowerCase() === want.toLowerCase())) {
        const extra = await enrichRoleIntelligence({ title: want });
        const nextRoles = [extra, ...initialPlan.roles.slice(0, 4)];
        const bp = blueprints.find((b) => b.slug === initialPlan!.blueprintSlug);
        const analysis = analyzeTeamComposition(nextRoles, bp, want);
        initialPlan = {
          ...initialPlan,
          title: `${want} Project Team`,
          roles: nextRoles,
          totalBudgetCents: nextRoles.reduce((s, r) => s + r.budgetCents, 0),
          edges: [
            ...(nextRoles[1]
              ? [{ fromUid: extra.uid, toUid: nextRoles[1].uid, fromTitle: extra.title, toTitle: nextRoles[1].title, label: 'Core collaboration', kind: 'collaborates' as const }]
              : []),
            ...initialPlan.edges.filter((e) => nextRoles.some((r) => r.uid === e.fromUid) && nextRoles.some((r) => r.uid === e.toUid)),
          ],
          ...analysis,
        };
      }
    }
  }

  const allRoleTitles = specializationTitles().map((x) => x.title);

  return (
    <ProjectPlannerWorkspace
      initialPlan={initialPlan}
      blueprints={blueprints.map((b) => ({
        slug: b.slug,
        name: b.name,
        category: b.category,
        summary: b.summary,
        roleCount: b.roles.length,
      }))}
      allRoleTitles={allRoleTitles}
      signedIn={Boolean(user)}
    />
  );
}
