'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { QUESTIONS, labelOf } from '@/lib/questions';
import { formatTime } from '@/lib/format';
import { summaryLabels } from '@/lib/tally';
import type { PingDetail } from '@/lib/types';
import { Quip } from '@/components/quip';

export default function PingPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();

  const [detail, setDetail] = useState<PingDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const initialized = useRef(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const response = await fetch(`/api/pings/${id}`, { cache: 'no-store' });
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error || '加载失败');
        return;
      }
      setDetail(data);
      setReady(true);
    } catch {
      setNotice('网络不太稳，稍后自动重试');
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    load();
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [id, load]);

  // 第一次拿到数据时，把「我已经投过的票」填进来，并展开第一道没答的题
  useEffect(() => {
    if (!detail || initialized.current) return;
    initialized.current = true;
    const mine = detail.myVotes;
    setAnswers(mine);
    if (detail.ping.status === 'open') {
      const next = QUESTIONS.find((question) => !mine[question.key]);
      setActive(next ? next.key : null);
    }
  }, [detail]);

  // 选答案只改本地草稿，四道选完再手动提交
  function choose(questionKey: string, optionKey: string) {
    if (!detail || detail.ping.status !== 'open') return;
    const updated = { ...answers, [questionKey]: optionKey };
    setAnswers(updated);
    const next = QUESTIONS.find((question) => !updated[question.key]);
    window.setTimeout(() => setActive(next ? next.key : null), 200);
  }

  async function submitAnswers() {
    if (!detail || submitting) return;
    setSubmitting(true);
    setNotice('');
    try {
      const response = await fetch(`/api/pings/${id}/vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '提交失败');
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '提交失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function closePing() {
    if (closing) return;
    setClosing(true);
    try {
      const response = await fetch(`/api/pings/${id}/close`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '结束失败');
      setConfirmingClose(false);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '结束失败');
    } finally {
      setClosing(false);
    }
  }

  async function copyResult() {
    if (!detail) return;
    const lines = QUESTIONS.map((question) => {
      const tally = detail.tally[question.key];
      const winners =
        (tally?.winners ?? []).map((winner) => labelOf(question.key, winner)).join(' / ') || '—';
      return `${question.emoji} ${question.title} ${winners}`;
    });
    const text = `【捞白今天吃什么】\n${lines.join('\n')}\n（${detail.ping.participants} 人投票）`;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice('复制失败，可以手动选中文案');
    }
  }

  if (!ready || !detail) {
    return (
      <main className="shell">
        <div className="skeleton skeleton-head" />
        <div className="skeleton" />
        <div className="skeleton" />
      </main>
    );
  }

  const { ping, nick, tally } = detail;
  const answeredCount = QUESTIONS.filter((question) => answers[question.key]).length;
  const isCreator = nick === ping.creatorNick;
  const submitted = QUESTIONS.every((question) => Boolean(detail.myVotes[question.key]));
  const dirty = QUESTIONS.some(
    (question) => (answers[question.key] ?? '') !== (detail.myVotes[question.key] ?? ''),
  );
  const allAnswered = QUESTIONS.every((question) => Boolean(answers[question.key]));
  const canSubmit = allAnswered && (!submitted || dirty) && !submitting;

  return (
    <main className="shell">
      <header className="topbar">
        <button className="icon-btn" onClick={() => router.push('/')} aria-label="返回列表">
          ←
        </button>
        <div className="grow">
          <div className="kicker">{ping.status === 'open' ? '投票中' : '已结束'}</div>
          <h1 className="detail-title">{ping.title}</h1>
        </div>
      </header>

      {ping.note && <p className="note-line">“{ping.note}”</p>}

      <div className="meta-line">
        <span>{ping.participants} 人已投</span>
        <span className="sep">·</span>
        <span>{formatTime(ping.createdAt)} 发起</span>
        {ping.status === 'closed' && ping.closedAt != null && (
          <>
            <span className="sep">·</span>
            <span>{formatTime(ping.closedAt)} 结算</span>
          </>
        )}
      </div>

      {notice && <div className="error-box">{notice}</div>}

      {ping.status === 'open' && (
        <>
          <div className="progress-wrap">
            <div className="progress">
              <div style={{ width: `${(answeredCount / QUESTIONS.length) * 100}%` }} />
            </div>
            <span className="progress-num">
              {answeredCount}/{QUESTIONS.length}
            </span>
          </div>

          {QUESTIONS.map((question) => {
            const open = active === question.key;
            const chosen = answers[question.key];

            return (
              <section key={question.key} className="card qcard">
                <button className="qhead" onClick={() => setActive(open ? null : question.key)}>
                  <span className="qno">{question.no}</span>
                  <span className="qtitle">{question.title}</span>
                  {chosen && !open && <span className="qanswer">{labelOf(question.key, chosen)}</span>}
                  {!chosen && !open && <span className="qanswer qanswer-todo">去选</span>}
                  <span className="chev">{open ? '收起' : '展开'}</span>
                </button>

                {open && (
                  <div className="options">
                    {question.options.map((option) => {
                      const selected = chosen === option.key;

                      return (
                        <button
                          key={option.key}
                          type="button"
                          className={`option${selected ? ' is-selected' : ''}`}
                          onClick={() => choose(question.key, option.key)}
                        >
                          <span className="option-main">
                            <span className="option-label">
                              {selected && <span className="tick">✓ </span>}
                              {option.label}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          <button className="btn btn-primary btn-block" onClick={submitAnswers} disabled={!canSubmit}>
            {submitting ? '提交中…' : !submitted ? '提交' : dirty ? '保存修改' : '已提交'}
          </button>

          {isCreator && (
            <div className="creator-bar">
              {confirmingClose ? (
                <div className="confirm-row">
                  <span className="confirm-text">确定结束？结束后不能再投票</span>
                  <div className="confirm-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setConfirmingClose(false)}>
                      再等等
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={closePing} disabled={closing}>
                      {closing ? '结算中…' : '确定结束'}
                    </button>
                  </div>
                </div>
              ) : (
                <button className="btn btn-ghost btn-block" onClick={() => setConfirmingClose(true)}>
                  结束本轮，出结果
                </button>
              )}
            </div>
          )}
        </>
      )}

      {ping.status === 'closed' && (
        <>
          <div className="result-hero">
            <div className="kicker">本轮结果</div>
            <div className="winner-line">{summaryLabels(tally).join(' · ') || '本轮没人投票'}</div>
            <button className="btn btn-ghost btn-sm" onClick={copyResult}>
              {copied ? '已复制 ✓' : '复制结果'}
            </button>
          </div>

          {QUESTIONS.map((question) => {
            const questionTally = tally[question.key];
            const tie = questionTally.winners.length > 1;
            const votedOptions = questionTally.options
              .filter((option) => option.votes > 0)
              .sort((a, b) => b.votes - a.votes);
            const zeroCount = questionTally.options.length - votedOptions.length;

            return (
              <section key={question.key} className="card result-q">
                <div className="result-q-head">
                  <span className="qno">{question.no}</span>
                  <span className="qtitle">{question.title}</span>
                  {tie && <span className="badge">平票</span>}
                </div>

                {questionTally.total === 0 ? (
                  <p className="result-empty">这题还没人投</p>
                ) : (
                  <div className="result-rows">
                    {votedOptions.map((option) => (
                      <div
                        key={option.key}
                        className={`result-row${questionTally.winners.includes(option.key) ? ' is-winner' : ''}`}
                      >
                        <div className="result-row-top">
                          <span className="result-label">{option.label}</span>
                          <span className="result-votes">{option.votes} 票</span>
                        </div>
                        <div className="result-bar">
                          <span style={{ width: `${(option.votes / questionTally.total) * 100}%` }} />
                        </div>
                        {option.voters.length > 0 && (
                          <div className="voters">
                            {option.voters.map((voter) => (
                              <span key={voter} className="chip">
                                {voter}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {zeroCount > 0 && <p className="result-zero">另外 {zeroCount} 个选项 0 票</p>}
                  </div>
                )}
              </section>
            );
          })}

          <button className="btn btn-primary btn-block" onClick={() => router.push('/pings/new')}>
            再来一轮
          </button>

          <Quip />
        </>
      )}
    </main>
  );
}
