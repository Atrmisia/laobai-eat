import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { tallyVotes } from '@/lib/tally';
import type { Ping, VoteRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const { id } = await context.params;
  const client = await db();

  const pingResult = await client.execute({ sql: 'SELECT * FROM pings WHERE id = ?', args: [id] });
  const row = pingResult.rows[0];
  if (!row) return NextResponse.json({ error: '这个 Ping 不存在' }, { status: 404 });

  const votesResult = await client.execute({
    sql: 'SELECT question_key, option_key, user_nick FROM votes WHERE ping_id = ?',
    args: [id],
  });
  const votes: VoteRow[] = votesResult.rows.map((v) => ({
    question_key: String(v.question_key),
    option_key: String(v.option_key),
    user_nick: String(v.user_nick),
  }));

  const myVotes: Record<string, string> = {};
  for (const vote of votes) {
    if (vote.user_nick === me) myVotes[vote.question_key] = vote.option_key;
  }

  const ping: Ping = {
    id: String(row.id),
    title: String(row.title),
    note: row.note == null ? null : String(row.note),
    creatorNick: String(row.creator_nick),
    status: row.status === 'closed' ? 'closed' : 'open',
    createdAt: Number(row.created_at),
    closedAt: row.closed_at == null ? null : Number(row.closed_at),
    participants: new Set(votes.map((v) => v.user_nick)).size,
  };

  return NextResponse.json({ ping, nick: me, myVotes, tally: tallyVotes(votes) });
}
