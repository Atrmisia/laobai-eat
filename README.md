# 捞白今天吃什么

给饭局群用的小工具：谁想组局，就在网页上发起一个 **Ping**，其他人输个昵称进来投票，四道题答完，发起人点一下「结束本轮」，结果直接出来。

手机优先，一个链接发群里就能用。

## 能做什么

- **发起**：填一句备注（可选），生成一个 Ping，标题自动是「第 N 顿」。
- **投票**：输昵称进入（只作身份标识，没有密码），一屏一题，选完自动跳到下一题；四题都选好后点「提交」，提交后还能改、再点「保存修改」。
- **实时**：投票页每 2 秒刷新，能看到谁已经投了；具体票数要等发起人结束才公开。
- **出结果**：发起人在列表里点「结束本轮」（二次确认），结束后所有人才看到票数；每题取最高票，平票并列，顶部是「时间 · 地点 · 类型」的结论，可以一键复制发群里。
- **历史**：结束的 Ping 留在列表里，随时回看。
- **捞白**：登录页右上角、结果页底部有头像和随机台词气泡，点一下换一句（台词在 `lib/quotes.ts`）。

固定的四道题（选项写死在 `lib/questions.ts`，想改直接改这个文件）：

1. 这次你吃不吃？——必吃 / 第二定律
2. 什么时候？——周五晚 / 周六中午 / 周六晚 / 周日中午 / 周日晚
3. where——贸专大法好 / 鲁谷 / 苹果园 / 乡巴佬进城 / 城巴佬出村（开拓！开拓！）
4. 吃什么？——火锅 / 烤肉 / 日料 / 川湘菜 / 粤菜 / 西餐 / 小吃快餐 / 东北菜 / 西北菜 / 东南亚菜

规则：一个人每道题一票，结束前随时能改；不统计「实到人数」；只有一个公共空间，没有房间和群的概念。



| 变量 | 值 |
| --- | --- |
| `TURSO_DATABASE_URL` | `libsql://laobai-xxxx.turso.io` |
| `TURSO_AUTH_TOKEN` | 上一步生成的 token |
| `SESSION_SECRET` | 随便一串足够长的随机字符 |

点 Deploy，等一两分钟，拿到的域名就是你的饭局链接。第一次访问会自动在 Turso 里建表。

> Vercel 上 `VERCEL=1`，登录 cookie 会自动带 `Secure`，不需要手动设置。部署在自己的 http 服务器上时，加一个 `COOKIE_SECURE=false`。

> 想让国内访问快一点，可以在 Vercel 项目的 Settings → Functions → Region 里选 Singapore 或 Tokyo。

### 环境变量说明

见 `.env.example`：

- `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`：留空则用本地 `data/laobai.db`。
- `SESSION_SECRET`：给登录 cookie 签名，线上务必设置；不设置时用内置的开发用默认值。
- `COOKIE_SECURE`：`true` / `false` 强制指定 cookie 是否只走 HTTPS；不设时 Vercel 自动为 `true`。

## 测试

```bash
pnpm dev            # 另开一个终端，先把服务跑起来
node scripts/smoke.mjs
```

`scripts/smoke.mjs` 会把「登录 → 发起 → 多人投票 → 改票 → 越权结束被拒 → 结束 → 结束后不能再投 → 列表摘要」整条链路跑一遍，默认打 `http://127.0.0.1:3111`，可以用 `BASE` 环境变量改地址。

`scripts/shots.mjs` 是造演示数据 + 用无头 Edge 截手机尺寸的图，产物在 `shots/`，只在本地折腾界面时用得上，需要先启动 Edge 的调试端口（`--remote-debugging-port=9222`）。

## 目录

```
app/
  (app)/             需要登录的页面：饭局列表、发起、投票/结果
  login/             输昵称
  api/               login / logout / me / pings / vote / close
  globals.css        全部样式（没有用 UI 框架，纯手写）
lib/
  questions.ts       四道题和选项（改题目就改这里）
  db.ts              libSQL 连接 + 建表
  tally.ts           计票（含平票）
  session.ts         签名 cookie 登录
scripts/             smoke.mjs、shots.mjs
data/                本地数据库（git 忽略）
```


