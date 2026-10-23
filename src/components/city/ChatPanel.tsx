'use client';
// Chat for the city. Two tabs: the public chat of this day's city, and the room of the store you are standing in.
// Messages are checked on the server (no links, contact details or insults, and flood limits); this panel just
// shows what comes back, politely.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { sendChatAction } from '@/app/actions/city.ts';
import { CHAT_MAX, cityLinks } from '@/lib/city/chat-filter.ts';

interface Msg {
  id: string;
  handle: string;
  name: string;
  body: string;
  at: string;
  mine: boolean;
}

export interface RoomInfo {
  productId: string;
  name: string;
  locked: boolean;
}

/** A message with the site's own place links shown as buttons that take you there. */
function Body({ text, onGo }: { text: string; onGo?: (href: string) => void }) {
  const host = typeof window !== 'undefined' ? window.location.host : null;
  const links = cityLinks(text, host);
  if (!links.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let at = 0;
  links.forEach((l, i) => {
    if (l.start > at) out.push(text.slice(at, l.start));
    const q = new URLSearchParams(l.href.split('?')[1] ?? '');
    const label = q.has('seat') ? '💺 Go to the seat' : q.has('store') ? '🏬 Go to the store' : '📍 Go there';
    out.push(
      <Link
        key={i}
        href={l.href}
        className="city-link"
        onClick={(e) => {
          if (onGo) {
            e.preventDefault();
            onGo(l.href);
          }
        }}
      >
        {label}
      </Link>,
    );
    at = l.end;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

export function ChatPanel({ day, room, signedIn, open, onOpen, onClose, onSaid, onHeard, onGo }: { day: string; room: RoomInfo | null; signedIn: boolean; open: boolean; onOpen: () => void; onClose: () => void; onSaid: (text: string) => void; onHeard?: (handle: string, text: string) => void; onGo?: (href: string) => void }) {
  const [tab, setTab] = useState<'city' | 'room'>('city');
  const channel = tab === 'room' && room ? `room:${room.productId}` : `city:${day}`;
  const [msgs, setMsgs] = useState<Record<string, Msg[]>>({});
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  const [canWrite, setCanWrite] = useState(true);
  const last = useRef<Record<string, string>>({});
  const seeded = useRef<Set<string>>(new Set());
  const heardRef = useRef(onHeard);
  heardRef.current = onHeard;
  const list = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  // "Share" in the city menu drops a place link into the message box
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<string>).detail;
      if (typeof t === 'string') {
        setText((cur) => `${cur ? `${cur} ` : ''}${t}`.slice(0, CHAT_MAX));
        window.setTimeout(() => document.getElementById('city-chat-input')?.focus(), 80);
      }
    };
    window.addEventListener('city-share', on);
    return () => window.removeEventListener('city-share', on);
  }, []);

  // entering a store switches to its room, leaving goes back to the city
  useEffect(() => {
    setTab(room ? 'room' : 'city');
    setErr(null);
  }, [room?.productId]); // eslint-disable-line react-hooks/exhaustive-deps

  const poll = useCallback(
    async (ch: string) => {
      try {
        const since = last.current[ch];
        const r = await fetch(`/api/city/chat?channel=${encodeURIComponent(ch)}${since ? `&since=${encodeURIComponent(since)}` : ''}`, { cache: 'no-store' });
        const j = (await r.json()) as { ok: boolean; messages?: Msg[]; canWrite?: boolean; error?: string };
        if (!j.ok) {
          setErr(j.error ?? 'Chat is not available here.');
          setCanWrite(false);
          return;
        }
        setCanWrite(Boolean(j.canWrite));
        const wasSeeded = seeded.current.has(ch);
        seeded.current.add(ch);
        if (j.messages && j.messages.length) {
          last.current[ch] = j.messages[j.messages.length - 1].at;
          setMsgs((m) => {
            const have = new Set((m[ch] ?? []).map((x) => x.id));
            const add = j.messages!.filter((x) => !have.has(x.id));
            if (!add.length) return m;
            // people talking out loud get a speech bubble over their head (not for the first load of a channel)
            if (wasSeeded) for (const x of add) if (!x.mine && x.handle) heardRef.current?.(x.handle, x.body);
            if (!openRef.current) setUnread((u) => u + add.filter((x) => !x.mine).length);
            return { ...m, [ch]: [...(m[ch] ?? []), ...add].slice(-80) };
          });
        }
      } catch {
        /* offline: try again next time */
      }
    },
    [],
  );

  useEffect(() => {
    setErr(null);
    poll(channel);
    const id = window.setInterval(() => poll(channel), open ? 3000 : 9000);
    return () => window.clearInterval(id);
  }, [channel, open, poll]);

  useEffect(() => {
    if (open) setUnread(0);
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [open, msgs, channel]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr(null);
    const r = await sendChatAction(channel, text);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setText('');
    last.current[channel] = r.message.at;
    setMsgs((m) => ({ ...m, [channel]: [...(m[channel] ?? []), r.message].slice(-80) }));
    onSaid(r.message.body);
  };

  const shown = msgs[channel] ?? [];
  if (!open)
    return (
      <button type="button" className="city-chat-fab" onClick={onOpen} aria-label="Open chat">
        💬 Chat{unread ? <span className="city-badge">{unread > 9 ? '9+' : unread}</span> : null}
        <kbd>T</kbd>
      </button>
    );
  return (
    <div className="city-chat" role="region" aria-label="City chat">
      <div className="city-chat-h">
        <div className="city-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'city'} onClick={() => setTab('city')}>
            City
          </button>
          <button type="button" role="tab" aria-selected={tab === 'room'} disabled={!room} onClick={() => room && setTab('room')} title={room ? room.name : 'Walk into a store to use its room chat'}>
            Room{room ? ` · ${room.name.length > 14 ? room.name.slice(0, 13) + '…' : room.name}` : ''}
          </button>
        </div>
        <button type="button" className="city-x" onClick={onClose} aria-label="Hide chat">
          ×
        </button>
      </div>
      <div className="city-chat-list" ref={list} aria-live="polite">
        {!shown.length && !err ? <p className="muted">{tab === 'room' ? 'Only people in this store see this chat.' : 'Say hello to the city. Be kind: no links, contacts or off-platform deals.'}</p> : null}
        {shown.map((m) => (
          <p key={m.id} className={m.mine ? 'mine' : undefined}>
            <b>{m.handle ? <Link href={`/u/${m.handle}`}>{m.name}</Link> : m.name}</b> <Body text={m.body} onGo={onGo} />
          </p>
        ))}
      </div>
      {err ? (
        <p className="city-chat-err" role="alert">
          {err}
        </p>
      ) : null}
      {signedIn ? (
        <form onSubmit={send} className="city-chat-form">
          <input id="city-chat-input" value={text} maxLength={CHAT_MAX} onChange={(e) => setText(e.target.value)} placeholder={canWrite ? (tab === 'room' ? 'Message the room' : 'Message the city') : 'You can read here, but not write'} disabled={!canWrite} autoComplete="off" />
          <button type="submit" disabled={busy || !text.trim() || !canWrite}>
            Send
          </button>
        </form>
      ) : (
        <p className="city-chat-form muted" style={{ padding: '8px 12px' }}>
          <Link href="/login?next=/city">Sign in</Link> to chat.
        </p>
      )}
    </div>
  );
}
