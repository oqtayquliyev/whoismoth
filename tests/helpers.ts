import { useTestDb } from '../src/lib/db.ts';
import { readEnv, type AppEnv } from '../src/lib/env.ts';

process.env.APP_SECRET = 'test-secret-test-secret-test-secret-0123';

export function freshDb() {
  return useTestDb();
}

export function testEnv(overrides: Record<string, string> = {}): AppEnv {
  return readEnv({
    NODE_ENV: 'test',
    APP_URL: 'http://localhost:3000',
    APP_SECRET: process.env.APP_SECRET,
    ADMIN_EMAILS: 'oqtayquliyev4@gmail.com',
    GUMROAD_PRODUCT_URL: 'https://seller.gumroad.com/l/whoismoth',
    GUMROAD_PRODUCT_ID: 'prod_123==',
    GUMROAD_WEBHOOK_SECRET: 'webhook-token-0123456789abcdef',
    GUMROAD_ACCESS_TOKEN: 'access-token',
    GUMROAD_EXPECTED_PRICE_CENTS: '199',
    ...overrides,
  } as NodeJS.ProcessEnv);
}

/** Minimal fetch stub: route(url, init) returns [status, jsonBody]. Records calls. */
export function stubFetch(route: (url: string, init?: RequestInit) => [number, unknown]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const [status, body] = route(url, init);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { impl, calls };
}
