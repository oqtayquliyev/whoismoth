// Environment configuration with validation. Values are read lazily so that
// tests can set process.env before first use. Never log the returned object.

export interface AppEnv {
  appUrl: string;
  appSecret: string;
  isProduction: boolean;
  adminEmails: string[];
  email: { provider: 'resend'; apiKey: string; from: string } | null;
  devPrintLoginLinks: boolean;
  instagram: {
    accessToken: string | null;
    businessAccountId: string | null;
  };
  gumroad: {
    productUrl: string | null;
    productId: string | null;
    webhookToken: string | null;
    accessToken: string | null;
    expectedPriceCents: number | null;
    allowTestPurchases: boolean;
  };
}

export class EnvError extends Error {}

function bool(v: string | undefined): boolean {
  return v === 'true' || v === '1';
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const problems: string[] = [];
  const isProduction = source.NODE_ENV === 'production';

  const appUrl = (source.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  try {
    const u = new URL(appUrl);
    if (isProduction && u.protocol !== 'https:') problems.push('APP_URL must use https in production');
  } catch {
    problems.push('APP_URL must be an absolute URL');
  }

  if (isProduction && !source.DATABASE_URL && !source.DATABASE_PATH) {
    problems.push('Set DATABASE_URL (Supabase) in production');
  }

  const appSecret = source.APP_SECRET || '';
  if (appSecret.length < 32) problems.push('APP_SECRET must be at least 32 characters');

  const adminEmails = (source.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const email =
    source.RESEND_API_KEY && source.EMAIL_FROM
      ? { provider: 'resend' as const, apiKey: source.RESEND_API_KEY, from: source.EMAIL_FROM }
      : null;

  const devPrintLoginLinks = bool(source.AUTH_DEV_PRINT_LINKS);
  if (devPrintLoginLinks && isProduction) problems.push('AUTH_DEV_PRINT_LINKS must not be enabled in production');

  const webhookToken = source.GUMROAD_WEBHOOK_SECRET || null;
  if (webhookToken && webhookToken.length < 24) problems.push('GUMROAD_WEBHOOK_SECRET must be at least 24 characters');

  const productUrl = source.GUMROAD_PRODUCT_URL || null;
  if (productUrl) {
    try {
      const u = new URL(productUrl);
      if (u.protocol !== 'https:') problems.push('GUMROAD_PRODUCT_URL must use https');
    } catch {
      problems.push('GUMROAD_PRODUCT_URL must be an absolute URL');
    }
  }

  const expected = source.GUMROAD_EXPECTED_PRICE_CENTS ? Number(source.GUMROAD_EXPECTED_PRICE_CENTS) : null;
  if (expected !== null && (!Number.isInteger(expected) || expected < 0)) {
    problems.push('GUMROAD_EXPECTED_PRICE_CENTS must be a non-negative integer');
  }

  if (problems.length) throw new EnvError(`Invalid configuration: ${problems.join('; ')}`);

  return {
    appUrl,
    appSecret,
    isProduction,
    adminEmails,
    email,
    devPrintLoginLinks,
    instagram: {
      accessToken: source.IG_ACCESS_TOKEN || null,
      businessAccountId: source.IG_BUSINESS_ACCOUNT_ID || null,
    },
    gumroad: {
      productUrl,
      productId: source.GUMROAD_PRODUCT_ID || null,
      webhookToken,
      accessToken: source.GUMROAD_ACCESS_TOKEN || null,
      expectedPriceCents: expected,
      allowTestPurchases: bool(source.GUMROAD_ALLOW_TEST_PURCHASES),
    },
  };
}

let cached: AppEnv | null = null;
export function env(): AppEnv {
  if (!cached) cached = readEnv();
  return cached;
}
export function resetEnvCache(): void {
  cached = null;
}

/** Checkout needs a product URL, product ID, a webhook token and at least one verification route. */
export function paymentsConfigured(e: AppEnv = env()): boolean {
  return Boolean(e.gumroad.productUrl && e.gumroad.productId && e.gumroad.webhookToken);
}

/** Official profile-metadata lookups need an Instagram Professional token + business account id. */
export function instagramMetadataConfigured(e: AppEnv = env()): boolean {
  return Boolean(e.instagram.accessToken && e.instagram.businessAccountId);
}

export function authConfigured(e: AppEnv = env()): boolean {
  return e.adminEmails.length > 0 && (e.email !== null || e.devPrintLoginLinks);
}
