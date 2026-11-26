// 生成演示数据并用无头 Edge 截图：node scripts/shots.mjs
// 前置：生产服务器跑在 BASE，Edge 带 --remote-debugging-port=9222 启动。
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE = process.env.BASE ?? 'http://127.0.0.1:3111';
const DEBUG_PORT = Number(process.env.DEBUG_PORT ?? 9222);
const OUT_DIR = 'shots';

fs.mkdirSync(OUT_DIR, { recursive: true });

/* ---------------- 演示数据 ---------------- */

async function api(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { cookie: `lb_session=${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let token2 = null;
  for (const raw of response.headers.getSetCookie?.() ?? []) {
    const pair = raw.split(';')[0];
    if (pair.startsWith('lb_session=')) token2 = pair.slice('lb_session='.length);
  }

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, token: token2 };
}

async function login(nick) {
  const result = await api('/api/login', { method: 'POST', body: { nick } });
  if (!result.token) throw new Error(`登录失败 ${nick}: ${result.status}`);
  return result.token;
}

async function castVotes(pingId, tokensByNick, plan) {
  for (const [nick, [eat, when, where, what]] of Object.entries(plan)) {
    for (const [questionKey, optionKey] of [
      ['eat', eat],
      ['when', when],
      ['where', where],
      ['what', what],
    ]) {
      const result = await api(`/api/pings/${pingId}/vote`, {
        method: 'POST',
        token: tokensByNick[nick],
        body: { questionKey, optionKey },
      });
      if (result.status !== 200) throw new Error(`投票失败 ${nick} ${questionKey}: ${result.status}`);
    }
  }
}

const me = '阿捞';
const meToken = await login(me);

const voters = ['小北', '老王', '丁丁', '阿杰', '大锤', '圆圆'];
const tokens = {};
for (const nick of voters) tokens[nick] = await login(nick);

// 进行中的一轮
const openPing = await api('/api/pings', {
  method: 'POST',
  token: meToken,
  body: { note: '周五晚上，老地方？' },
});
const openId = openPing.json.id;

await castVotes(openId, tokens, {
  '小北': ['must', 'sat-eve', 'lugu', 'hotpot'],
  '老王': ['must', 'sat-eve', 'lugu', 'bbq'],
  '丁丁': ['must', 'sat-eve', 'pingguoyuan', 'hotpot'],
  '阿杰': ['second-law', 'sat-noon', 'lugu', 'japanese'],
  '大锤': ['must', 'sun-eve', 'lugu', 'hotpot'],
});

// 截图账号只答了第一题，页面默认展开「什么时候」
await api(`/api/pings/${openId}/vote`, {
  method: 'POST',
  token: meToken,
  body: { questionKey: 'eat', optionKey: 'must' },
});

// 已结束的一轮（地点故意做成 3:3 平票）
const closedPing = await api('/api/pings', {
  method: 'POST',
  token: meToken,
  body: { note: '临时起意，速战速决' },
});
const closedId = closedPing.json.id;

await castVotes(closedId, tokens, {
  '小北': ['must', 'fri-eve', 'maozhuan', 'bbq'],
  '老王': ['must', 'fri-eve', 'chengbalao', 'bbq'],
  '丁丁': ['second-law', 'fri-eve', 'maozhuan', 'bbq'],
  '阿杰': ['must', 'fri-eve', 'chengbalao', 'snacks'],
  '大锤': ['must', 'fri-eve', 'maozhuan', 'bbq'],
  '圆圆': ['must', 'fri-eve', 'chengbalao', 'bbq'],
});

const closed = await api(`/api/pings/${closedId}/close`, { method: 'POST', token: meToken });
if (closed.status !== 200) throw new Error(`结束失败: ${closed.status}`);

console.log(`open=${openId} closed=${closedId}`);

/* ---------------- CDP 截图 ---------------- */

async function connect() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const target = list.find((item) => item.type === 'page');
      if (target) return target.webSocketDebuggerUrl;
    } catch {
      // 浏览器还没起来
    }
    await sleep(250);
  }
  throw new Error('连不上无头浏览器');
}

const socket = new WebSocket(await connect());
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});

let seq = 0;
const pending = new Map();

socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(JSON.stringify(message.error)));
  else resolve(message.result);
};

function send(method, params = {}) {
  const id = (seq += 1);
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

await send('Page.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

async function shot(name, path, { token = meToken, full = false, wait = 2400 } = {}) {
  if (token) {
    await send('Network.setCookie', { name: 'lb_session', value: token, url: BASE });
  } else {
    await send('Network.deleteCookies', { name: 'lb_session', url: BASE });
  }

  await send('Page.navigate', { url: BASE + path });
  await sleep(wait);

  let params = { format: 'png' };
  if (full) {
    const metrics = await send('Page.getLayoutMetrics');
    const width = Math.ceil(metrics.cssContentSize.width);
    const height = Math.ceil(metrics.cssContentSize.height);
    params = {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height, scale: 2 },
    };
  }

  const { data } = await send('Page.captureScreenshot', params);
  fs.writeFileSync(`${OUT_DIR}/${name}.png`, Buffer.from(data, 'base64'));
  console.log(`saved ${OUT_DIR}/${name}.png`);
}

await shot('01-login', '/login', { token: null });
await shot('02-list', '/');
await shot('03-ballot', `/pings/${openId}`);
await shot('04-ballot-full', `/pings/${openId}`, { full: true });
await shot('05-result', `/pings/${closedId}`, { wait: 2600 });
await shot('06-result-full', `/pings/${closedId}`, { full: true, wait: 2600 });
await shot('07-create', '/pings/new');

socket.close();
