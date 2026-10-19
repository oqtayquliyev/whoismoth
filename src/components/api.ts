// Small fetch helper for client components. Errors come back as { ok: false }.
export interface ApiResult<T = any> {
  ok: boolean;
  status: number;
  data: T;
}

export async function call<T = any>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: { message: 'WhoIsMoth could not be reached. Check your connection.' } } as T };
  }
}

export const errMsg = (d: any, fallback: string): string => d?.error?.message ?? fallback;
