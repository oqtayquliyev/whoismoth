'use server';
import { revalidatePath } from 'next/cache';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { postMessage, setLocked, type ChatMessage } from '@/lib/city/chat.ts';
import { setStatus, talentFor, type Status, type Talent } from '@/lib/city/status.ts';
import { setRoomLimit } from '@/lib/city/room.ts';
import type { RoleKey } from '@/lib/roles.ts';
import { requestSeat, cancelRequest, decideRequest } from '@/lib/city/requests.ts';
import { addTask, updateTask, deleteTask, setBrand, type TaskInput, type BrandInput } from '@/lib/tasks.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';

export async function sendChatAction(channel: string, body: string): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in to chat.' };
  return postMessage(user, await isAdmin(user), channel, body);
}

export async function setDoorLockAction(productId: string, locked: boolean): Promise<{ ok: true; locked: boolean } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  return setLocked(user.id, await isAdmin(user), String(productId), Boolean(locked));
}

export async function requestSeatAction(seatId: string, proposal?: { text: string; link?: string; uploadId?: string | null }): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in to ask for a seat.' };
  const r = await requestSeat(user.id, String(seatId), proposal ? { text: String(proposal.text ?? ''), link: typeof proposal.link === 'string' ? proposal.link : '', uploadId: proposal.uploadId ? String(proposal.uploadId) : null } : undefined);
  return r.ok ? { ok: true, status: r.request.status } : r;
}

export async function cancelRequestAction(requestId: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  return { ok: await cancelRequest(user.id, String(requestId)) };
}

export async function decideRequestAction(requestId: string, approve: boolean): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  const r = await decideRequest(user.id, await isAdmin(user), String(requestId), Boolean(approve));
  return r.ok ? { ok: true, status: r.status } : r;
}

// ---- tasks and brand (used by the table page and the city) ----
export async function addTaskAction(productId: string, input: TaskInput, back?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  if (!(await hitRateLimit(`task:${user.id}`, 60, 3600)).allowed) return { ok: false, error: 'That is a lot of tasks in an hour. Take a break.' };
  const r = await addTask(user.id, await isAdmin(user), String(productId), input);
  if (!r.ok) return r;
  if (back) revalidatePath(back);
  return { ok: true };
}

export async function updateTaskAction(taskId: string, patch: TaskInput, back?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  if (!(await hitRateLimit(`taskup:${user.id}`, 200, 3600)).allowed) return { ok: false, error: 'Slow down a little.' };
  const r = await updateTask(user.id, await isAdmin(user), String(taskId), patch);
  if (!r.ok) return r;
  if (back) revalidatePath(back);
  return { ok: true };
}

export async function deleteTaskAction(taskId: string, back?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  const r = await deleteTask(user.id, await isAdmin(user), String(taskId));
  if (r.ok && back) revalidatePath(back);
  return r;
}

export async function setBrandAction(productId: string, input: BrandInput, back?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  const r = await setBrand(user.id, await isAdmin(user), String(productId), input);
  if (r.ok && back) revalidatePath(back);
  return r;
}

export async function setStatusAction(input: { kind: string; text: string; role?: string }): Promise<{ ok: true; status: Status } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in to set a status.' };
  return setStatus(user.id, input);
}

export async function setRoomLimitAction(productId: string, limit: number): Promise<{ ok: true; limit: number } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Sign in first.' };
  return setRoomLimit(user.id, await isAdmin(user), String(productId), limit);
}

export async function talentAction(role: string): Promise<Talent[]> {
  return talentFor(String(role) as RoleKey);
}
