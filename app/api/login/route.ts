import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { NICK_MAX, SESSION_COOKIE, normalizeNick, sessionCookieOptions, signSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const raw = typeof body?.nick === 'string' ? body.nick.trim() : '';

  if (!raw) {
    return NextResponse.json({ error: '先起个昵称吧' }, { status: 400 });
  }
  if (raw.length > NICK_MAX) {
    return NextResponse.json({ error: `昵称最多 ${NICK_MAX} 个字` }, { status: 400 });
  }

  const nick = normalizeNick(raw);
  const client = await db();
  await client.execute({
    sql: 'INSERT INTO users (nick, created_at) VALUES (?, ?) ON CONFLICT(nick) DO NOTHING',
    args: [nick, Date.now()],
  });

  const response = NextResponse.json({ ok: true, nick });
  response.cookies.set(SESSION_COOKIE, signSession(nick), sessionCookieOptions());
  return response;
}
