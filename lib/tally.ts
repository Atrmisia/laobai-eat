import { QUESTIONS } from './questions';
import type { Tally, VoteRow } from './types';

/** 把某个 Ping 的投票明细汇总成每题的结果 */
export function tallyVotes(rows: VoteRow[]): Tally {
  const out: Tally = {};

  for (const q of QUESTIONS) {
    const votersByOption = new Map<string, string[]>();
    for (const o of q.options) votersByOption.set(o.key, []);

    for (const row of rows) {
      if (row.question_key !== q.key) continue;
      votersByOption.get(row.option_key)?.push(row.user_nick);
    }

    const options = q.options.map((o) => {
      const voters = [...(votersByOption.get(o.key) ?? [])].sort();
      return { key: o.key, label: o.label, votes: voters.length, voters };
    });

    const max = options.reduce((m, o) => Math.max(m, o.votes), 0);
    const winners = max > 0 ? options.filter((o) => o.votes === max).map((o) => o.key) : [];
    const total = options.reduce((sum, o) => sum + o.votes, 0);

    out[q.key] = { options, winners, total };
  }

  return out;
}

/** 结果页顶部的「时间 · 地点 · 类型」摘要 */
export function summaryLabels(tally: Tally): string[] {
  const keys = ['when', 'where', 'what'];
  const out: string[] = [];
  for (const key of keys) {
    const winners = tally[key]?.winners ?? [];
    const labels = winners.map((w) => {
      const q = QUESTIONS.find((item) => item.key === key);
      return q?.options.find((o) => o.key === w)?.label ?? w;
    });
    if (labels.length) out.push(labels.join(' / '));
  }
  return out;
}
