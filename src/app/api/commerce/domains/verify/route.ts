import dns from 'node:dns/promises';
import { NextRequest, NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getEntitlementsForUser } from '@/lib/commerce/entitlements.ts';
import { getBusinessForOwner, updateBusiness } from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

const DOMAIN_RE = /^(?=.{4,120}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

function isBlockedHostname(host: string): boolean {
  const lower = host.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) return true;
  return false;
}

export async function POST(req: NextRequest) {
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const businessId = typeof body.businessId === 'string' ? body.businessId.trim() : '';
  const rawDomain = typeof body.domain === 'string' ? body.domain.trim().toLowerCase() : '';
  const cleaned = rawDomain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '');

  if (!businessId) {
    return NextResponse.json({ error: 'businessId is required.' }, { status: 400 });
  }

  const business = await getBusinessForOwner(businessId, owner);
  if (!business) {
    return NextResponse.json({ error: 'Store not found or access denied.' }, { status: 404 });
  }

  if (!cleaned || isBlockedHostname(cleaned) || !DOMAIN_RE.test(cleaned)) {
    return NextResponse.json({ error: 'Enter a valid public domain name (e.g. shop.yourbrand.com).' }, { status: 400 });
  }

  const entitlements = await getEntitlementsForUser(owner.userId);
  if (!entitlements.canCustomDomain) {
    return NextResponse.json(
      {
        error: 'Custom domains require an active Starter, Growth, or Agency plan.',
        needsPlan: true,
        domain: cleaned,
        status: 'plan_required',
      },
      { status: 402 },
    );
  }

  const expectedCname = 'shops.whoismoth.com';
  const expectedTxt = `whoismoth-verify=${business.id}`;
  let cnameFound: string[] = [];
  let txtFound: string[] = [];

  try {
    cnameFound = await dns.resolveCname(cleaned);
  } catch {
    cnameFound = [];
  }
  try {
    const records = await dns.resolveTxt(cleaned);
    txtFound = records.map((parts) => parts.join(''));
  } catch {
    txtFound = [];
  }

  const cnameOk = cnameFound.some((v) => v.toLowerCase().replace(/\.$/, '') === expectedCname);
  const txtOk = txtFound.some((v) => v.includes(expectedTxt));
  const verified = cnameOk && txtOk;

  await updateBusiness(
    business.id,
    owner,
    {
      custom_domain: cleaned,
      config_json: {
        ...business.config_json,
        domainCheckNote: verified
          ? `DNS verified on ${new Date().toISOString().slice(0, 10)}`
          : `Pending DNS records for ${cleaned}`,
      },
    },
    verified ? `Verified domain ${cleaned}` : `Saved custom domain ${cleaned} (awaiting DNS)`,
  );

  return NextResponse.json({
    domain: cleaned,
    status: verified ? 'verified' : 'pending_dns',
    verified,
    checks: {
      cname: { ok: cnameOk, host: cleaned, expected: expectedCname, found: cnameFound.slice(0, 4) },
      txt: { ok: txtOk, host: cleaned, expected: expectedTxt, foundCount: txtFound.length },
    },
    instructions: [
      { type: 'CNAME', name: cleaned, value: expectedCname },
      { type: 'TXT', name: cleaned, value: expectedTxt },
    ],
    message: verified
      ? 'Domain DNS records verified.'
      : 'Domain saved. Add both DNS records at your registrar, then verify again. Propagation can take up to 24 hours.',
  });
}
