# 加速脚本（部署 / 联调用）

这里三个文件是同一份域名清单的三种写法，按你加速器支持的格式挑一个导入：

| 文件 | 适用 |
| --- | --- |
| `laobai.pac` | 支持 PAC 脚本的客户端 / 系统「自动配置脚本」 |
| `laobai-clash-rules.yaml` | Clash、mihomo、Clash Verge、Stash 等（rule-provider） |
| `laobai-domains.txt` | 只接受「域名列表」的客户端（一行一个） |

清单覆盖：Vercel、Turso（含 `*.turso.io` 数据库域名）、GitHub、npm、以及备用平台 Netlify / Neon / Supabase。

## 重要前提

脚本只决定「哪些域名走代理」。**命令行（`npx vercel`、`node`）不会读 PAC，也不一定读系统代理**：

- 加速器开 **TUN / 虚拟网卡 / 全局模式** → 规则生效后命令行直接能通，不用再设变量；
- 只有 **系统代理 / 浏览器插件** → 命令行还得单独设：

```powershell
$env:HTTPS_PROXY="http://127.0.0.1:7890"   # 换成你的端口
```

验证命令（返回 `HTTP 401` 即表示链路通了）：

```powershell
node -e "fetch('https://api.vercel.com/v2/user').then(r=>console.log('HTTP',r.status)).catch(e=>console.log('ERR',e.message))"
```

## 导入方式

**PAC**：把文件里的 `PROXY 127.0.0.1:7890` 改成你的端口 → 客户端里选「导入本地 PAC / 脚本」；Windows 也可以在「设置 → 网络和 Internet → 代理 → 使用设置脚本」里填这个文件的 `file:///` 路径。

**Clash / mihomo**：把 `laobai-clash-rules.yaml` 放到配置目录，然后在你的配置里加：

```yaml
rule-providers:
  laobai:
    type: file
    behavior: classical
    path: ./rules/laobai-clash-rules.yaml

rules:
  - RULE-SET,laobai,PROXY      # PROXY 换成你的代理策略组名
  # ... 其他规则
```

**域名列表**：直接把 `laobai-domains.txt` 的内容粘进客户端的自定义规则框。
