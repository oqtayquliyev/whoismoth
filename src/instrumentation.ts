// Next.js calls onRequestError for every uncaught server error. We keep a trimmed record for the admin error page.
export async function onRequestError(err: unknown, request: { path: string }, _context: unknown): Promise<void> {
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { logError } = await import('@/lib/errors.ts');
  const digest = typeof err === 'object' && err && 'digest' in err ? String((err as { digest: unknown }).digest) : '';
  await logError(err, request?.path ?? '', digest);
}
