'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatRelative } from '@/lib/format';
import type { PingListItem } from '@/lib/types';

type ListData = { nick: string; pings: PingListItem[] };

export default function HomePage() {
  const [data, setData] = useState<ListData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/pings', { cache: 'no-store' });
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || '加载失败');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const pings = data?.pings ?? [];
  const nick = data?.nick ?? '';
  const live = pings.filter((ping) => ping.status === 'open');
  const past = pings.filter((ping) => ping.status === 'closed');

  return (
    <main className="shell">
      <header className="topbar topbar-brand">
        <h1 className="brand-title list-brand">
          <span>捞白</span>
          <span>今天吃什么</span>
        </h1>
        <button
          className="brand-side"
          onClick={logout}
          title={data ? `${data.nick} · 点一下退出登录` : '点一下退出登录'}
        >
          <span className="brand-mascot" />
        </button>
      </header>

      <Link href="/pings/new" className="btn btn-primary btn-block">
        ＋ 发起一个 Ping
      </Link>

      {error && <div className="error-box">{error}</div>}

      <section>
        <h2 className="section-title">
          进行中 {live.length > 0 && <span className="count">{live.length}</span>}
        </h2>
        {!data ? (
          <>
            <div className="skeleton" />
            <div className="skeleton" />
          </>
        ) : live.length === 0 ? (
          <p className="empty">还没有进行中的饭局，你先发一个？</p>
        ) : (
          live.map((ping) => (
            <PingCard key={ping.id} ping={ping} nick={nick} onChanged={load} />
          ))
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="section-title">已结束</h2>
          {past.map((ping) => (
            <PingCard key={ping.id} ping={ping} nick={nick} onChanged={load} />
          ))}
        </section>
      )}
    </main>
  );
}

function PingCard({
  ping,
  nick,
  onChanged,
}: {
  ping: PingListItem;
  nick: string;
  onChanged: () => void;
}) {
  const isOpen = ping.status === 'open';
  const isCreator = ping.creatorNick === nick;

  return (
    <div className="card ping-card">
      <Link href={`/pings/${ping.id}`} className="ping-main">
        <div className="ping-card-top">
          <span className={isOpen ? 'dot dot-live' : 'dot'} />
          <span>{isOpen ? '进行中' : '已结束'}</span>
          <span className="sep">·</span>
          <span>{formatRelative(isOpen ? ping.createdAt : (ping.closedAt ?? ping.createdAt))}</span>
          <span className="ping-count">{ping.participants} 人投票</span>
        </div>

        <div className="ping-title">{ping.title}</div>
        {ping.note && <div className="ping-note">{ping.note}</div>}

        {!isOpen &&
          (ping.summary.length > 0 ? (
            <div className="ping-summary">{ping.summary.join(' · ')}</div>
          ) : (
            <div className="ping-hint">本轮没人投票</div>
          ))}
      </Link>

      {isOpen && isCreator && <EndButton pingId={ping.id} onDone={onChanged} />}
    </div>
  );
}

function EndButton({ pingId, onDone }: { pingId: string; onDone: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  async function end() {
    if (busy) return;
    setBusy(true);
    try {
      await fetch(`/api/pings/${pingId}/close`, { method: 'POST' });
      onDone();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <button
      type="button"
      className={`end-btn${confirming ? ' is-confirm' : ''}`}
      onClick={() => (confirming ? end() : setConfirming(true))}
      disabled={busy}
    >
      {busy ? '…' : confirming ? '确定？' : '结束本轮'}
    </button>
  );
}
