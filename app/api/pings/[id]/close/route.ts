import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const { id } = await context.params;
  const client = await db();

  const pingResult = await client.execute({
    sql: 'SELECT creator_nick, status FROM pings WHERE id = ?',
    args: [id],
  });
  const ping = pingResult.rows[0];
  if (!ping) return NextResponse.json({ error: '这个 Ping 不存在' }, { status: 404 });
  if (String(ping.creator_nick) !== me) {
    return NextResponse.json({ error: '只有发起人能结束本轮' }, { status: 403 });
  }
  if (ping.status === 'closed') return NextResponse.json({ ok: true });

  await client.execute({
    sql: "UPDATE pings SET status = 'closed', closed_at = ? WHERE id = ?",
    args: [Date.now(), id],
  });

  return NextResponse.json({ ok: true });
}
