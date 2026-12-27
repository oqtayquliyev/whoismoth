import { NextRequest, NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { applyPlainEnglishCommand } from '@/lib/commerce/generator.ts';
import { evaluateReadiness } from '@/lib/commerce/readiness.ts';
import {
  deleteBusiness,
  getBusinessForOwner,
  getLatestJobForBusiness,
  getStoreFunnel,
  getSubscriptionForUser,
  listBusinessProducts,
  publishBusinessCheck,
  undoBusinessVersion,
  updateBusiness,
} from '@/lib/commerce/store.ts';
import type { BrandDirectionKey, LocaleCode } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const business = await getBusinessForOwner(id, owner);
  if (!business) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }
  const [products, job, funnel, subscription] = await Promise.all([
    listBusinessProducts(business.id, owner),
    getLatestJobForBusiness(business.id),
    getStoreFunnel(business.id, owner),
    getSubscriptionForUser(owner.userId),
  ]);
  const readiness = evaluateReadiness(business, products || [], { canPublishPlan: subscription.canPublish });
  return NextResponse.json({ business, products: products || [], job, funnel, readiness, subscription });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const existing = await getBusinessForOwner(id, owner);
  if (!existing) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.action === 'undo') {
    const undone = await undoBusinessVersion(existing.id, owner);
    if (!undone) return NextResponse.json({ error: 'No previous version available to undo.' }, { status: 400 });
    return NextResponse.json({ business: undone, summary: 'Reverted to previous version' });
  }

  if (body.action === 'publish') {
    const result = await publishBusinessCheck(existing.id, owner);
    if (!result.ok) {
      return NextResponse.json(result, { status: result.needsPlan ? 402 : 400 });
    }
    return NextResponse.json(result);
  }

  if (body.action === 'command' && typeof body.command === 'string') {
    const applied = applyPlainEnglishCommand(existing, body.command);
    const updated = await updateBusiness(existing.id, owner, applied.patch, `AI command: ${body.command.slice(0, 60)}`);
    return NextResponse.json({ business: updated, summary: applied.summary });
  }

  const patch: Parameters<typeof updateBusiness>[2] = {};
  if (typeof body.brand_name === 'string') patch.brand_name = body.brand_name.slice(0, 60);
  if (typeof body.tagline === 'string') patch.tagline = body.tagline.slice(0, 140);
  if (body.active_direction === 'premium' || body.active_direction === 'playful' || body.active_direction === 'minimal') {
    patch.active_direction = body.active_direction as BrandDirectionKey;
  }
  if (body.active_locale === 'en' || body.active_locale === 'de') {
    patch.active_locale = body.active_locale as LocaleCode;
  }
  if (body.directions_json && typeof body.directions_json === 'object') {
    patch.directions_json = body.directions_json as typeof existing.directions_json;
  }
  if (body.config_json && typeof body.config_json === 'object') {
    patch.config_json = body.config_json as typeof existing.config_json;
  }
  if (body.seo_json && typeof body.seo_json === 'object') {
    patch.seo_json = body.seo_json as typeof existing.seo_json;
  }
  if (body.legal_drafts_json && typeof body.legal_drafts_json === 'object') {
    patch.legal_drafts_json = body.legal_drafts_json as typeof existing.legal_drafts_json;
  }
  if (body.identity_json && typeof body.identity_json === 'object') {
    patch.identity_json = body.identity_json as typeof existing.identity_json;
  }
  if (body.payments_json && typeof body.payments_json === 'object') {
    patch.payments_json = body.payments_json as typeof existing.payments_json;
  }
  if (typeof body.custom_domain === 'string') {
    patch.custom_domain = body.custom_domain.trim().slice(0, 120);
  }

  const updated = await updateBusiness(
    existing.id,
    owner,
    patch,
    typeof body.summary === 'string' ? body.summary : 'Edited store settings',
  );
  const products = (await listBusinessProducts(existing.id, owner)) || [];
  const sub = await getSubscriptionForUser(owner.userId);
  const readiness = updated ? evaluateReadiness(updated, products, { canPublishPlan: sub.canPublish }) : null;
  return NextResponse.json({ business: updated, readiness });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const ok = await deleteBusiness(id, owner);
  if (!ok) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
