// 本地冒烟测试：node scripts/smoke.mjs
// 需要先跑起 dev server（默认 http://127.0.0.1:3111），可用 BASE 环境变量改地址。
const BASE = process.env.BASE ?? 'http://127.0.0.1:3111';

let failures = 0;

function check(name, ok, extra) {
  if (ok) {
    console.log(`  ok   ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${extra === undefined ? '' : ` -> ${JSON.stringify(extra)}`}`);
  }
}

function sessionCookie(setCookies) {
  for (const raw of setCookies) {
    const pair = raw.split(';')[0];
    if (pair.startsWith('lb_session=')) return pair;
  }
  return null;
}

async function api(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });

  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text.slice(0, 200);
  }

  const setCookies =
    typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];

  return { status: response.status, json, cookie: sessionCookie(setCookies) };
}

async function login(nick) {
  const result = await api('/api/login', { method: 'POST', body: { nick } });
  return { ...result, cookie: result.cookie ?? null };
}

const creator = await login('阿捞');
check('登录返回 cookie', creator.status === 200 && !!creator.cookie, creator);

const stranger = await login('小北');
check('第二个人登录', stranger.status === 200 && !!stranger.cookie);

const third = await login('老王');
check('第三个人登录', third.status === 200 && !!third.cookie);

const fourth = await login('丁丁');
check('第四个人登录', fourth.status === 200 && !!fourth.cookie);

const badLogin = await api('/api/login', { method: 'POST', body: { nick: '' } });
check('空昵称被拒', badLogin.status === 400, badLogin);

const longNick = await api('/api/login', { method: 'POST', body: { nick: '一'.repeat(17) } });
check('超长昵称被拒', longNick.status === 400, longNick);

const anonymous = await api('/api/pings');
check('未登录访问列表返回 401', anonymous.status === 401);

const created = await api('/api/pings', {
  method: 'POST',
  cookie: creator.cookie,
  body: { note: '今晚想吃顿好的' },
});
check('发起 Ping', created.status === 200 && typeof created.json.id === 'string', created);
const pingId = created.json.id;

const emptyPing = await api(`/api/pings/${pingId}`, { cookie: creator.cookie });
check('Ping 初始为 open', emptyPing.status === 200 && emptyPing.json.ping.status === 'open', emptyPing.json);
check('Ping 标题形如「第 N 顿」', /^第 \d+ 顿$/.test(emptyPing.json.ping.title), emptyPing.json.ping.title);
check('初始 0 人投票', emptyPing.json.ping.participants === 0, emptyPing.json.ping.participants);

// 票型设计：when 一边倒，where / what 各留一处平票
const votes = [
  [creator, 'must', 'sat-eve', 'lugu', 'hotpot'],
  [stranger, 'must', 'sat-eve', 'lugu', 'bbq'],
  [third, 'second-law', 'sun-noon', 'pingguoyuan', 'hotpot'],
  [fourth, 'must', 'sat-eve', 'pingguoyuan', 'bbq'],
];

for (const [person, eat, when, where, what] of votes) {
  for (const [questionKey, optionKey] of [
    ['eat', eat],
    ['when', when],
    ['where', where],
    ['what', what],
  ]) {
    const result = await api(`/api/pings/${pingId}/vote`, {
      method: 'POST',
      cookie: person.cookie,
      body: { questionKey, optionKey },
    });
    check(`投票 ${questionKey}=${optionKey}`, result.status === 200, result);
  }
}

const badVote = await api(`/api/pings/${pingId}/vote`, {
  method: 'POST',
  cookie: creator.cookie,
  body: { questionKey: 'what', optionKey: 'nope' },
});
check('非法选项被拒', badVote.status === 400, badVote);

const beforeChange = await api(`/api/pings/${pingId}`, { cookie: creator.cookie });
check('4 人都算进参与人数', beforeChange.json.ping.participants === 4, beforeChange.json.ping.participants);
check('when 领先为周六晚', JSON.stringify(beforeChange.json.tally.when.winners) === JSON.stringify(['sat-eve']), beforeChange.json.tally.when.winners);
check('where 平票两组', beforeChange.json.tally.where.winners.length === 2, beforeChange.json.tally.where.winners);
check('what 平票火锅/烤肉', beforeChange.json.tally.what.winners.length === 2, beforeChange.json.tally.what.winners);

// 改票：creator 把 where 从鲁谷改成苹果园
const changed = await api(`/api/pings/${pingId}/vote`, {
  method: 'POST',
  cookie: creator.cookie,
  body: { questionKey: 'where', optionKey: 'pingguoyuan' },
});
check('改票成功', changed.status === 200, changed);

const afterVotes = await api(`/api/pings/${pingId}`, { cookie: creator.cookie });
const tally = afterVotes.json.tally;
check('改票后 where 由苹果园胜出', JSON.stringify(tally.where.winners) === JSON.stringify(['pingguoyuan']), tally.where.winners);
check('改票后自己的票同步更新', afterVotes.json.myVotes.where === 'pingguoyuan', afterVotes.json.myVotes);
check('what 仍是火锅/烤肉平票', tally.what.winners.length === 2, tally.what.winners);

const closeByOther = await api(`/api/pings/${pingId}/close`, { method: 'POST', cookie: stranger.cookie });
check('非发起人不能结束', closeByOther.status === 403, closeByOther);

const closed = await api(`/api/pings/${pingId}/close`, { method: 'POST', cookie: creator.cookie });
check('发起人结束本轮', closed.status === 200, closed);

const voteAfterClose = await api(`/api/pings/${pingId}/vote`, {
  method: 'POST',
  cookie: creator.cookie,
  body: { questionKey: 'what', optionKey: 'hotpot' },
});
check('结束后不能再投票', voteAfterClose.status === 409, voteAfterClose);

const finalPing = await api(`/api/pings/${pingId}`, { cookie: creator.cookie });
check('结束后状态为 closed', finalPing.json.ping.status === 'closed', finalPing.json.ping.status);
check('结束时间已写入', typeof finalPing.json.ping.closedAt === 'number', finalPing.json.ping.closedAt);

const list = await api('/api/pings', { cookie: creator.cookie });
const listed = list.json.pings.find((item) => item.id === pingId);
check('列表里有这条', !!listed, list.json.pings.length);
check(
  '列表摘要等于 周六晚 · 苹果园 · 火锅 / 烤肉',
  listed.summary.join(' · ') === '周六晚 · 苹果园 · 火锅 / 烤肉',
  listed.summary,
);

const logout = await api('/api/logout', { method: 'POST', cookie: creator.cookie });
check('退出登录', logout.status === 200);

console.log(failures === 0 ? '\n全部通过' : `\n${failures} 项失败`);
process.exit(failures === 0 ? 0 : 1);
