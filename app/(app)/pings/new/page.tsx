'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { QUESTIONS } from '@/lib/questions';

export default function NewPingPage() {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create() {
    if (busy) return;
    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/pings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '发起失败');
      router.push(`/pings/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '发起失败');
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <button className="icon-btn" onClick={() => router.push('/')} aria-label="返回列表">
          ←
        </button>
        <div className="grow">
          <div className="kicker">发起</div>
          <h1 className="detail-title">新一轮饭局</h1>
        </div>
      </header>

      <div className="card pad">
        <label htmlFor="note">说一句</label>
        <input
          id="note"
          value={note}
          maxLength={60}
          onChange={(event) => setNote(event.target.value)}
          placeholder="今晚想吃顿好的"
        />
      </div>

      <h2 className="section-title">这一轮会问</h2>

      {QUESTIONS.map((question) => (
        <div key={question.key} className="card qpreview">
          <div className="qpreview-head">
            <span className="qno">{question.no}</span>
            <span className="qpreview-title">{question.title}</span>
          </div>
          <div className="qpreview-opts">{question.options.map((option) => option.label).join(' · ')}</div>
        </div>
      ))}

      {error && <div className="error-box">{error}</div>}

      <button className="btn btn-primary btn-block" onClick={create} disabled={busy}>
        {busy ? '发起中…' : '发出去，开始投票'}
      </button>
    </main>
  );
}
