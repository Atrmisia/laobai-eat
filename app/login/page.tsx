'use client';

import { useState } from 'react';
import { LoginMascot } from '@/components/quip';

export default function LoginPage() {
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !nick.trim()) return;
    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ nick }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '登录失败，再试一次');
      window.location.href = '/';
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
      setBusy(false);
    }
  }

  return (
    <main className="login-wrap">
      <div className="login-hero">
        <h1 className="brand-title login-brand">
          <span>捞白</span>
          <span>今天吃什么</span>
        </h1>
        <LoginMascot />
      </div>

      <form className="card login-card" onSubmit={submit}>
        <input
          id="nick"
          value={nick}
          onChange={(event) => setNick(event.target.value.slice(0, 16))}
          maxLength={16}
          autoComplete="off"
          autoFocus
          placeholder="输入昵称"
        />
        <button className="btn btn-primary btn-block" type="submit" disabled={busy || !nick.trim()}>
          {busy ? '进入中…' : '进入'}
        </button>
        {error && <p className="error">{error}</p>}
      </form>
    </main>
  );
}
