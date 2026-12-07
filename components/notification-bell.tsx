'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatDateTime } from '@/lib/format';
import type { Notification } from '@/lib/types';

const LEVEL_STYLE: Record<string, { dot: string; ring: string }> = {
  info: { dot: 'bg-[#3D7A68]', ring: 'border-[#C9DED6] bg-[#E3EFEA]' },
  warning: { dot: 'bg-[#E598AB]', ring: 'border-[#F0C6D0] bg-[#FCEBEF]' },
  danger: { dot: 'bg-[#B8506A]', ring: 'border-[#E598AB] bg-[#F6DCE2]' },
};

interface ToastItem {
  id: string;
  message: string;
  level: string;
}

export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = useRef(createClient());
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Muat daftar + langganan Realtime INSERT (FR-6.4)
  useEffect(() => {
    const client = supabase.current;
    let active = true;

    client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (!active || !data) return;
        setItems(data as Notification[]);
        setUnread(data.filter((n) => !n.is_read).length);
      });

    const channel = client
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as Notification;
          setItems((prev) => [row, ...prev].slice(0, 30));
          setUnread((u) => u + 1);
          setToasts((prev) => [
            ...prev,
            { id: row.id, message: row.message, level: row.level },
          ]);
          setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== row.id));
          }, 8000);
        }
      )
      .subscribe();

    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [userId]);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    await supabase.current.from('notifications').update({ is_read: true }).eq('id', id);
    router.refresh();
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    await supabase.current
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    router.refresh();
  };

  return (
    <>
      {/* Toast real-time */}
      <div className="pointer-events-none fixed right-3 top-3 z-[60] flex w-[min(22rem,calc(100vw-1.5rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg border px-3 py-2.5 text-sm shadow-lg ${
              LEVEL_STYLE[t.level]?.ring ?? 'border-slate-200 bg-white'
            }`}
            role="alert"
          >
            <div className="flex items-start gap-2">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  LEVEL_STYLE[t.level]?.dot ?? 'bg-slate-400'
                }`}
              />
              <div>
                <p className="font-semibold text-slate-800">Pemberitahuan Anggaran</p>
                <p className="text-slate-700">{t.message}</p>
              </div>
              <button
                onClick={() =>
                  setToasts((prev) => prev.filter((x) => x.id !== t.id))
                }
                className="ml-auto text-slate-400 hover:text-slate-600"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Lonceng */}
      <div className="relative" ref={wrapRef}>
        <button
          onClick={() => setOpen((o) => !o)}
          className="relative rounded-xl p-2 text-[#64746E] hover:bg-[#F1F5F3]"
          aria-label={`Notifikasi, ${unread} belum dibaca`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.8}
            stroke="currentColor"
            className="h-6 w-6"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
            />
          </svg>
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B8506A] px-1 text-[11px] font-bold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E4EBE7] bg-[#FFFFFF] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4EBE7] px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">Notifikasi</span>
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
                >
                  Tandai semua dibaca
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-500">
                  Belum ada notifikasi.
                </p>
              ) : (
                items.map((n) => {
                  const style = LEVEL_STYLE[n.level] ?? LEVEL_STYLE.info;
                  return (
                    <button
                      key={n.id}
                      onClick={() => !n.is_read && markRead(n.id)}
                      className={`flex w-full items-start gap-2 border-b border-[#E4EBE7]/60 px-4 py-3 text-left hover:bg-[#F1F5F3] ${
                        n.is_read ? 'opacity-70' : ''
                      }`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      <span className="min-w-0">
                        <span
                          className={`block text-sm text-slate-800 ${
                            n.is_read ? 'font-normal' : 'font-medium'
                          }`}
                        >
                          {n.message}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-400">
                          {formatDateTime(n.created_at)}
                          {!n.is_read && ' • baru'}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
