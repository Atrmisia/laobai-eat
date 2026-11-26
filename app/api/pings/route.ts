import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { summaryLabels, tallyVotes } from '@/lib/tally';
import type { PingListItem, VoteRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const client = await db();
  const result = await client.execute(
    `SELECT p.id, p.title, p.note, p.creator_nick, p.status, p.created_at, p.closed_at,
            (SELECT COUNT(DISTINCT v.user_nick) FROM votes v WHERE v.ping_id = p.id) AS participants
       FROM pings p
      ORDER BY p.created_at DESC
      LIMIT 50`,
  );

  const pings: PingListItem[] = result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    note: row.note == null ? null : String(row.note),
    creatorNick: String(row.creator_nick),
    status: row.status === 'closed' ? 'closed' : 'open',
    createdAt: Number(row.created_at),
    closedAt: row.closed_at == null ? null : Number(row.closed_at),
    participants: Number(row.participants ?? 0),
    summary: [],
  }));

  const closedIds = pings.filter((p) => p.status === 'closed').map((p) => p.id);
  if (closedIds.length > 0) {
    const placeholders = closedIds.map(() => '?').join(',');
    const votes = await client.execute({
      sql: `SELECT ping_id, question_key, option_key, user_nick FROM votes WHERE ping_id IN (${placeholders})`,
      args: closedIds,
    });

    const grouped = new Map<string, VoteRow[]>();
    for (const row of votes.rows) {
      const pingId = String(row.ping_id);
      const list = grouped.get(pingId) ?? [];
      list.push({
        question_key: String(row.question_key),
        option_key: String(row.option_key),
        user_nick: String(row.user_nick),
      });
      grouped.set(pingId, list);
    }

    for (const ping of pings) {
      if (ping.status !== 'closed') continue;
      ping.summary = summaryLabels(tallyVotes(grouped.get(ping.id) ?? []));
    }
  }

  return NextResponse.json({ nick: me, pings });
}

export async function POST(request: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 60) : '';

  const client = await db();
  const countResult = await client.execute('SELECT COUNT(*) AS n FROM pings');
  const n = Number(countResult.rows[0]?.n ?? 0) + 1;
  const id = randomUUID();

  await client.execute({
    sql: `INSERT INTO pings (id, title, note, creator_nick, status, created_at, closed_at)
          VALUES (?, ?, ?, ?, 'open', ?, NULL)`,
    args: [id, `第 ${n} 顿`, note || null, me, Date.now()],
  });

  return NextResponse.json({ id });
}
