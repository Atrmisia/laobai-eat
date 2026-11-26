import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'lb_session';
export const NICK_MAX = 16;
const MAX_AGE = 60 * 60 * 24 * 30;

function secret(): string {
  return process.env.SESSION_SECRET || 'laobai-local-dev-secret-change-me';
}

/** 昵称就是身份：折叠空白、去掉首尾空格、限长 */
export function normalizeNick(input: string): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);
}

// 昵称可能是中文，先 base64url 编码再拼签名，保证 cookie 里只有 ASCII 和「.」
export function signSession(nick: string): string {
  const payload = Buffer.from(nick, 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined | null): string | null {
  if (!token) return null;
  const cut = token.lastIndexOf('.');
  if (cut <= 0) return null;

  const payload = token.slice(0, cut);
  const sig = token.slice(cut + 1);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(payload)) return null;

  const expected = createHmac('sha256', secret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const nick = Buffer.from(payload, 'base64url').toString('utf8');
  return nick.length > 0 && nick.length <= NICK_MAX ? nick : null;
}

export async function currentUser(): Promise<string | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/**
 * 线上（Vercel）默认给 cookie 加 Secure；本地 http 调试必须关掉，
 * 否则浏览器会拒收 cookie、登录后立刻被打回登录页。
 * 可以用 COOKIE_SECURE=true / false 手动覆盖。
 */
function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.VERCEL === '1';
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: MAX_AGE,
    secure: cookieSecure(),
  };
}
