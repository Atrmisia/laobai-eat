// 捞白今天吃什么 · 部署/联调加速脚本（PAC）
// 用法：把 PROXY 改成你自己代理的本地端口，然后在系统或浏览器里指定这个文件。
// 注意：PAC 只对浏览器和系统代理生效，命令行（node/npx）不走 PAC，
//      命令行需要另外设置 HTTPS_PROXY，或者让加速器开 TUN/全局模式。

var PROXY = 'PROXY 127.0.0.1:7890; DIRECT';

var DOMAINS = [
  // Vercel
  'vercel.com',
  'vercel.app',
  'vercel.sh',
  'now.sh',
  // Turso / libSQL
  'turso.tech',
  'turso.io',
  'libsql.io',
  // GitHub（登录 OAuth、拉代码）
  'github.com',
  'githubusercontent.com',
  'githubassets.com',
  'github.dev',
  // npm（只有在不换国内镜像时才需要）
  'npmjs.org',
  'npmjs.com',
  'nodejs.org',
  // 备用平台
  'netlify.com',
  'netlify.app',
  'neon.tech',
  'supabase.co',
  'supabase.com'
];

function FindProxyForURL(url, host) {
  host = host.toLowerCase();

  for (var i = 0; i < DOMAINS.length; i++) {
    var d = DOMAINS[i];
    if (host === d || host.slice(-(d.length + 1)) === '.' + d) {
      return PROXY;
    }
  }

  return 'DIRECT';
}
