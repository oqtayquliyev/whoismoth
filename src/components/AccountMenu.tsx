'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { logoutAction } from '@/app/actions/auth.ts';

export function AccountMenu({
  name,
  email,
  isAdmin = false,
}: {
  name: string;
  email: string;
  isAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initial = (name || email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="wm-acct-wrap" ref={wrapRef}>
      <button
        type="button"
        className="wm-acct-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="wm-acct-avatar" aria-hidden="true">{initial}</span>
        <span className="wm-acct-name">{name || 'Account'}</span>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ opacity: 0.72 }}>
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="wm-acct-menu wm-origin-menu" role="menu">
          <div className="wm-acct-head">
            <div style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--wm-obsidian)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {name || 'Seller'}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--wm-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {email}
            </div>
          </div>

          <Link href="/dashboard" className="wm-acct-item" role="menuitem" onClick={() => setOpen(false)}>
            Dashboard
          </Link>
          <Link href="/profile" className="wm-acct-item" role="menuitem" onClick={() => setOpen(false)}>
            Profile
          </Link>
          <Link href="/settings" className="wm-acct-item" role="menuitem" onClick={() => setOpen(false)}>
            Settings
          </Link>
          <Link href="/discover" className="wm-acct-item" role="menuitem" onClick={() => setOpen(false)}>
            Explore markets
          </Link>
          {isAdmin && (
            <Link href="/admin" className="wm-acct-item" role="menuitem" onClick={() => setOpen(false)}>
              Admin
            </Link>
          )}

          <div style={{ borderTop: '1px solid #f1f5f9', margin: '4px 0' }} />

          <form action={logoutAction}>
            <button type="submit" className="wm-acct-item wm-acct-logout" role="menuitem">
              Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
