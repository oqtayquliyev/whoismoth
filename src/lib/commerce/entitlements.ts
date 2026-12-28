// Server-only freemium entitlement & subscription gating helpers.
// All sensitive capabilities (supplier URLs, competitor reports, bulk export, publishing, custom domains)
// are enforced strictly on the server — never trusted from client state.
import { getSubscriptionForUser } from './store.ts';
import type { PlanKey } from './types.ts';

export type AccessTier = 'anon' | PlanKey;

export interface Entitlements {
  tier: AccessTier;
  isSignedIn: boolean;
  isTrialing: boolean;
  trialDaysLeft: number;
  maxDiscoverResults: number;
  maxTrendResults: number;
  maxPreviewStores: number;
  canViewSupplierLinks: boolean;
  canViewCompetitorReport: boolean;
  canViewFullProfitModel: boolean;
  canBulkExport: boolean;
  canSaveOpportunities: boolean;
  canPublish: boolean;
  canCustomDomain: boolean;
  upgradePrompt: string;
}

export async function getEntitlementsForUser(userId: string | null): Promise<Entitlements> {
  if (!userId) {
    return {
      tier: 'anon',
      isSignedIn: false,
      isTrialing: false,
      trialDaysLeft: 0,
      maxDiscoverResults: 12,
      maxTrendResults: 10,
      maxPreviewStores: 1,
      canViewSupplierLinks: false,
      canViewCompetitorReport: false,
      canViewFullProfitModel: false,
      canBulkExport: false,
      canSaveOpportunities: false,
      canPublish: false,
      canCustomDomain: false,
      upgradePrompt: 'Start your 3-day free trial to unlock supplier channels, full profit modeling, and store generation.',
    };
  }

  const sub = await getSubscriptionForUser(userId);
  const activePaid = sub.status === 'active' && sub.plan !== 'free';
  const activeTrial = sub.isTrialing && sub.trialDaysLeft > 0;

  if (sub.plan === 'agency' && (activePaid || activeTrial)) {
    return {
      tier: 'agency',
      isSignedIn: true,
      isTrialing: sub.isTrialing,
      trialDaysLeft: sub.trialDaysLeft,
      maxDiscoverResults: 200,
      maxTrendResults: 200,
      maxPreviewStores: 10,
      canViewSupplierLinks: true,
      canViewCompetitorReport: true,
      canViewFullProfitModel: true,
      canBulkExport: true,
      canSaveOpportunities: true,
      canPublish: sub.canPublish,
      canCustomDomain: true,
      upgradePrompt: '',
    };
  }

  if (sub.plan === 'growth' && (activePaid || activeTrial)) {
    return {
      tier: 'growth',
      isSignedIn: true,
      isTrialing: sub.isTrialing,
      trialDaysLeft: sub.trialDaysLeft,
      maxDiscoverResults: 100,
      maxTrendResults: 100,
      maxPreviewStores: 3,
      canViewSupplierLinks: true,
      canViewCompetitorReport: true,
      canViewFullProfitModel: true,
      canBulkExport: false,
      canSaveOpportunities: true,
      canPublish: sub.canPublish,
      canCustomDomain: true,
      upgradePrompt: 'Upgrade to Agency for bulk CSV/JSON exports and up to 10 storefronts.',
    };
  }

  if (sub.plan === 'starter' && (activePaid || activeTrial)) {
    return {
      tier: 'starter',
      isSignedIn: true,
      isTrialing: sub.isTrialing,
      trialDaysLeft: sub.trialDaysLeft,
      maxDiscoverResults: 40,
      maxTrendResults: 40,
      maxPreviewStores: 1,
      canViewSupplierLinks: true,
      canViewCompetitorReport: true,
      canViewFullProfitModel: true,
      canBulkExport: false,
      canSaveOpportunities: true,
      canPublish: sub.canPublish,
      canCustomDomain: true,
      upgradePrompt: 'Upgrade to Growth ($1/mo for 3 months, then $69/mo) for up to 3 stores and advanced SEO tools.',
    };
  }

  // Signed-in free / expired trial
  return {
    tier: 'free',
    isSignedIn: true,
    isTrialing: false,
    trialDaysLeft: 0,
    maxDiscoverResults: 20,
    maxTrendResults: 18,
    maxPreviewStores: 1,
    canViewSupplierLinks: false,
    canViewCompetitorReport: false,
    canViewFullProfitModel: true,
    canBulkExport: false,
    canSaveOpportunities: true,
    canPublish: false,
    canCustomDomain: false,
    upgradePrompt: 'Activate Starter ($1/mo for 3 months, then $29/mo) to publish live, connect a domain, and unlock supplier links.',
  };
}

export function sanitizePublicEntitlements(e: Entitlements) {
  return {
    tier: e.tier,
    isSignedIn: e.isSignedIn,
    isTrialing: e.isTrialing,
    trialDaysLeft: e.trialDaysLeft,
    maxDiscoverResults: e.maxDiscoverResults,
    maxTrendResults: e.maxTrendResults,
    canViewSupplierLinks: e.canViewSupplierLinks,
    canViewCompetitorReport: e.canViewCompetitorReport,
    canViewFullProfitModel: e.canViewFullProfitModel,
    canBulkExport: e.canBulkExport,
    canSaveOpportunities: e.canSaveOpportunities,
    canPublish: e.canPublish,
    canCustomDomain: e.canCustomDomain,
    upgradePrompt: e.upgradePrompt,
  };
}
