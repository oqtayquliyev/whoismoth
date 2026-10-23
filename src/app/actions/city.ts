'use server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { postMessage, setLocked, type ChatMessage } from '@/lib/city/chat.ts';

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
