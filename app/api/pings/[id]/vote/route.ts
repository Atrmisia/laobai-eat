import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { QUESTIONS, findOption, findQuestion } from '@/lib/questions';
import { currentUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

type Pair = { questionKey: string; optionKey: string };

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: '请先登录' }, { status: 401 });

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const rawAnswers =
    body?.answers && typeof body.answers === 'object' ? (body.answers as Record<string, unknown>) : null;

  let pairs: Pair[] = [];

  if (rawAnswers) {
    // 提交一批：四道题一起交
    for (const [questionKey, value] of Object.entries(rawAnswers)) {
      if (typeof value !== 'string') continue;
      const question = findQuestion(questionKey);
      if (!question || !findOption(question, value)) {
        return NextResponse.json({ error: '这个选项不存在' }, { status: 400 });
      }
      pairs.push({ questionKey, optionKey: value });
    }
    if (pairs.length !== QUESTIONS.length) {
      return NextResponse.json({ error: '四道题都要选' }, { status: 400 });
    }
  } else {
    // 兼容单题改票
    const questionKey = typeof body?.questionKey === 'string' ? body.questionKey : '';
    const optionKey = typeof body?.optionKey === 'string' ? body.optionKey : '';
    const question = findQuestion(questionKey);
    if (!question || !findOption(question, optionKey)) {
      return NextResponse.json({ error: '这个选项不存在' }, { status: 400 });
    }
    pairs = [{ questionKey, optionKey }];
  }

  const client = await db();
  const pingResult = await client.execute({
    sql: 'SELECT status FROM pings WHERE id = ?',
    args: [id],
  });
  const ping = pingResult.rows[0];
  if (!ping) return NextResponse.json({ error: '这个 Ping 不存在' }, { status: 404 });
  if (ping.status !== 'open') {
    return NextResponse.json({ error: '本轮已经结束了，改不了票' }, { status: 409 });
  }

  const now = Date.now();
  await client.batch(
    pairs.map((pair) => ({
      sql: `INSERT INTO votes (ping_id, question_key, option_key, user_nick, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(ping_id, question_key, user_nick)
            DO UPDATE SET option_key = excluded.option_key, updated_at = excluded.updated_at`,
      args: [id, pair.questionKey, pair.optionKey, me, now],
    })),
    'write',
  );

  return NextResponse.json({ ok: true });
}
