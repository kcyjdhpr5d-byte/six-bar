/**
 * SIX Bar - 点单系统本地服务器
 * =============================
 * 用法: node server.js
 * 然后在浏览器打开 http://localhost:8080
 *
 * API 接口:
 *   GET /get_tem — 返回完整酒水菜单数据 (JSON)
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execSync } = require('child_process');

const PORT = process.env.PORT || 8080;

// ============================================
// 公网隧道 / PUBLIC_URL
// ============================================
// 优先级: 环境变量 PUBLIC_URL > config.json > 自动隧道
let publicUrl = process.env.PUBLIC_URL || null;
let tunnelProcess = null;

// 尝试从 config.json 读取 PUBLIC_URL
try {
  const configPath = path.join(__dirname, 'config.json');
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (config.publicUrl) {
      publicUrl = config.publicUrl;
    }
  }
} catch (e) { /* ignore */ }

// 确保 publicUrl 有协议前缀
if (publicUrl && !publicUrl.match(/^https?:\/\//)) {
  publicUrl = 'http://' + publicUrl;
}

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

// ---------- cloudflared 隧道（推荐，无需注册）----------
function findCloudflared() {
  // 先在项目目录找，再在系统 PATH 找
  const localPath = path.join(__dirname, 'cloudflared.exe');
  if (fs.existsSync(localPath)) return localPath;
  try {
    execSync('cloudflared --version', { stdio: 'pipe' });
    return 'cloudflared';
  } catch (e) {
    return null;
  }
}

function tryCloudflared() {
  return new Promise((resolve) => {
    const cfBin = findCloudflared();
    if (!cfBin) { resolve(null); return; }
    console.log('  ║  🔗 检测到 cloudflared，启动隧道中...        ║');
    const cf = spawn(cfBin, ['tunnel', '--url', `http://localhost:${PORT}`, '--no-autoupdate']);
    tunnelProcess = cf;
    let urlFound = false;
    const onData = (data) => {
      const text = data.toString();
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (match && !urlFound) {
        urlFound = true;
        publicUrl = match[0].replace(/\/+$/, '');
        console.log(`  ║  🌐 公网地址:  ${publicUrl}`);
        resolve(publicUrl);
      }
    };
    cf.stdout.on('data', onData);
    cf.stderr.on('data', onData);
    cf.on('error', () => { resolve(null); });
    cf.on('exit', () => { tunnelProcess = null; if (!urlFound) resolve(null); });
    setTimeout(() => { if (!urlFound) { cf.kill(); resolve(null); } }, 15000);
  });
}

// ---------- ngrok 隧道（需要注册 authtoken）----------
function tryNgrok() {
  return new Promise((resolve) => {
    try {
      execSync('ngrok version', { stdio: 'pipe' });
    } catch (e) {
      resolve(null);
      return;
    }
    // 检查 ngrok 是否已认证
    try {
      execSync('ngrok config check', { stdio: 'pipe' });
    } catch (e) {
      console.log('  ║  ⚠️  检测到 ngrok 但未配置 authtoken             ║');
      console.log('  ║  请运行: ngrok config add-authtoken <token>    ║');
      resolve(null);
      return;
    }
    console.log('  ║  🔗 检测到 ngrok，启动隧道中...              ║');
    const ngrok = spawn('ngrok', ['http', String(PORT), '--log=stdout']);
    tunnelProcess = ngrok;
    const checkApi = () => {
      if (publicUrl) { resolve(publicUrl); return; }
      http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
        let body = '';
        res.on('data', (chunk) => body += chunk);
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            const tunnel = data.tunnels && data.tunnels.find(t => t.public_url);
            if (tunnel) {
              publicUrl = tunnel.public_url.replace(/\/+$/, '');
              console.log(`  ║  🌐 公网地址:  ${publicUrl}`);
              resolve(publicUrl);
              return;
            }
          } catch (e) { /* retry */ }
          setTimeout(checkApi, 1000);
        });
      }).on('error', () => setTimeout(checkApi, 1000));
    };
    setTimeout(checkApi, 2000);
    ngrok.on('error', () => { resolve(null); });
    ngrok.on('exit', () => { tunnelProcess = null; });
    setTimeout(() => { if (!publicUrl) resolve(null); }, 15000);
  });
}

// ---------- 自动隧道 ----------
async function startTunnel() {
  if (publicUrl) return; // 已通过 PUBLIC_URL 设置
  const cfUrl = await tryCloudflared();
  if (cfUrl) return;
  await tryNgrok();
}

// ============================================
// 酒水菜单数据 (通过 /get_tem 提供)
// ============================================
const menuData = {
  categories: ["特色", "鸡尾酒", "威士忌", "白兰地", "伏特加", "金酒", "朗姆酒", "啤酒", "葡萄酒", "无酒精"],
  drinks: {
    featured: [
      { id:'f1', name:'SIX 特调', en:'Signature Cocktail',      price:78, icon:'🍸', tag:'本店招牌' },
      { id:'f2', name:'莫吉托',   en:'Mojito',                  price:58, icon:'🌿', tag:'人气推荐' },
      { id:'f3', name:'威士忌酸', en:'Whiskey Sour',            price:58, icon:'🍋', tag:'经典' },
      { id:'f4', name:'浓缩咖啡马天尼', en:'Espresso Martini',  price:68, icon:'☕', tag:'人气推荐' },
    ],
    cocktails: [
      { id:'c1', name:'莫吉托',           en:'Mojito',                  price:58, icon:'🌿', tag:'经典' },
      { id:'c2', name:'马天尼',           en:'Martini',                 price:68, icon:'🍸', tag:'经典' },
      { id:'c3', name:'玛格丽特',         en:'Margarita',               price:58, icon:'🌵' },
      { id:'c4', name:'长岛冰茶',         en:'Long Island Iced Tea',    price:68, icon:'🧊' },
      { id:'c5', name:'血腥玛丽',         en:'Bloody Mary',             price:58, icon:'🍅', tag:'经典' },
      { id:'c6', name:'椰林飘香',         en:'Piña Colada',             price:58, icon:'🥥' },
      { id:'c7', name:'曼哈顿',           en:'Manhattan',               price:68, icon:'🏙️' },
      { id:'c8', name:'尼格罗尼',         en:'Negroni',                 price:68, icon:'🍊' },
      { id:'c9', name:'大都会',           en:'Cosmopolitan',            price:58, icon:'🍒' },
      { id:'c10', name:'威士忌酸',        en:'Whiskey Sour',            price:58, icon:'🍋' },
      { id:'c11', name:'得其利',          en:'Daiquiri',                price:58, icon:'🍓' },
      { id:'c12', name:'浓缩咖啡马天尼',  en:'Espresso Martini',        price:68, icon:'☕' },
      { id:'c13', name:'莫斯科骡子',      en:'Moscow Mule',             price:58, icon:'🐴' },
      { id:'c14', name:'汤姆柯林斯',      en:'Tom Collins',             price:58, icon:'🍋' },
      { id:'c15', name:'性感沙滩',        en:'Sex on the Beach',        price:58, icon:'🏖️' },
      { id:'c16', name:'僵尸',            en:'Zombie',                  price:78, icon:'🧟' },
      { id:'c17', name:'代基里',          en:'Daiquiri',                price:58, icon:'🍓' },
      { id:'c18', name:'SIX 特调',        en:'SIX Signature',           price:88, icon:'✨', tag:'本店招牌' },
    ],
    whisky: [
      { id:'w1', name:'尊尼获加黑牌', en:'Johnnie Walker Black Label',   price:58, icon:'🥃' },
      { id:'w2', name:'麦卡伦12年',   en:'Macallan 12 Year',             price:138, icon:'🥃', tag:'甄选' },
      { id:'w3', name:'杰克丹尼',     en:"Jack Daniel's",                price:48, icon:'🥃' },
      { id:'w4', name:'子弹波本',     en:'Bullet Bourbon',               price:58, icon:'🥃' },
      { id:'w5', name:'三得利角瓶',   en:'Suntory Kakubin',              price:68, icon:'🥃' },
      { id:'w6', name:'格兰菲迪12年', en:'Glenfiddich 12 Year',          price:98, icon:'🥃' },
      { id:'w7', name:'占边波本',     en:'Jim Beam',                     price:38, icon:'🥃' },
      { id:'w8', name:'尊尼获加蓝牌', en:'Johnnie Walker Blue Label',    price:288, icon:'🥃', tag:'奢华' },
      { id:'w9', name:'山崎12年',     en:'Yamazaki 12 Year',             price:388, icon:'🥃', tag:'限量' },
    ],
    brandy: [
      { id:'b1', name:'轩尼诗 VSOP',      en:'Hennessy VSOP',           price:88,  icon:'🥂' },
      { id:'b2', name:'人头马 XO',        en:"Rémy Martin XO",          price:288, icon:'🥂', tag:'奢华' },
      { id:'b3', name:'马爹利名仕',       en:'Martell Noblige',         price:128, icon:'🥂' },
      { id:'b4', name:'拿破仑 VSOP',      en:'Courvoisier VSOP',        price:98,  icon:'🥂' },
      { id:'b5', name:'轩尼诗 XO',        en:'Hennessy XO',             price:488, icon:'🥂', tag:'典藏' },
    ],
    vodka: [
      { id:'v1', name:'绝对伏特加', en:'Absolut Vodka',   price:48, icon:'🍶' },
      { id:'v2', name:'灰雁伏特加', en:'Grey Goose',       price:68, icon:'🍶' },
      { id:'v3', name:'斯米诺红牌', en:'Smirnoff Red',     price:38, icon:'🍶' },
      { id:'v4', name:'坎特一号',   en:'Ketel One',        price:58, icon:'🍶' },
    ],
    gin: [
      { id:'g1', name:'哥顿金酒',     en:"Gordon's Gin",         price:48, icon:'🌿' },
      { id:'g2', name:'添加利十号',   en:'Tanqueray No.10',      price:68, icon:'🌿' },
      { id:'g3', name:'亨利爵士金酒', en:"Hendrick's Gin",       price:78, icon:'🌿' },
      { id:'g4', name:'孟买蓝宝石',   en:'Bombay Sapphire',      price:58, icon:'🌿' },
    ],
    rum: [
      { id:'r1', name:'百加得白朗姆',     en:'Bacardi White',       price:48, icon:'🏝' },
      { id:'r2', name:'摩根船长',         en:'Captain Morgan',      price:48, icon:'🏝' },
      { id:'r3', name:'哈瓦纳俱乐部3年',  en:'Havana Club 3yo',     price:58, icon:'🏝' },
      { id:'r4', name:'马利宝椰子酒',     en:'Malibu Coconut',      price:48, icon:'🥥' },
    ],
    beer: [
      { id:'p1', name:'青岛啤酒',   en:'Tsingtao',           price:18, icon:'🍺' },
      { id:'p2', name:'百威',       en:'Budweiser',          price:22, icon:'🍺' },
      { id:'p3', name:'喜力',       en:'Heineken',           price:25, icon:'🍺' },
      { id:'p4', name:'科罗娜',     en:'Corona',             price:28, icon:'🍺' },
      { id:'p5', name:'福佳白',     en:'Hoegaarden',         price:32, icon:'🍺' },
      { id:'p6', name:'1664 白啤',  en:'1664 Blanc',         price:35, icon:'🍺' },
      { id:'p7', name:'精酿小麦啤', en:'Craft Wheat Beer',   price:38, icon:'🍺' },
      { id:'p8', name:'健力士黑啤', en:'Guinness Stout',     price:38, icon:'🍺' },
      { id:'p9', name:'札幌啤酒',   en:'Sapporo Premium',    price:35, icon:'🍺' },
    ],
    wine: [
      { id:'o1', name:'酩悦香槟',       en:"Moët & Chandon",      price:128, icon:'🍾', tag:'推荐' },
      { id:'o2', name:'普罗塞克起泡',   en:'Prosecco',            price:68,  icon:'🍾' },
      { id:'o3', name:'意大利起泡酒',   en:'Spumante',            price:58,  icon:'🍾' },
      { id:'o4', name:'红葡萄酒(杯)',   en:'Red Wine by Glass',   price:58,  icon:'🍷' },
      { id:'o5', name:'白葡萄酒(杯)',   en:'White Wine by Glass', price:48,  icon:'🍷' },
      { id:'o6', name:'热红酒',         en:'Mulled Wine',         price:45,  icon:'🍷', tag:'季节限定' },
    ],
    nonalcoholic: [
      { id:'n1', name:'鲜榨橙汁',   en:'Fresh Orange Juice',  price:28, icon:'🍊' },
      { id:'n2', name:'可乐',       en:'Cola',                price:18, icon:'🥤' },
      { id:'n3', name:'苏打水',     en:'Soda Water',          price:18, icon:'💧' },
      { id:'n4', name:'汤力水',     en:'Tonic Water',         price:18, icon:'💧' },
      { id:'n5', name:'青柠薄荷苏打',en:'Lime Mint Soda',     price:28, icon:'🍋' },
      { id:'n6', name:'姜汁啤酒',   en:'Ginger Beer',         price:22, icon:'🫚' },
      { id:'n7', name:'椰子水',     en:'Coconut Water',       price:25, icon:'🥥' },
    ]
  }
};

// ============================================
// MIME 类型映射
// ============================================
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// ============================================
// 订单存储（内存）
// ============================================
let orders = [];
let orderIdCounter = 0;
// SSE 客户端连接池
const sseClients = [];

function addOrder(orderData) {
  orderIdCounter++;
  const order = {
    id: `SIX-${new Date().getFullYear()}${String(new Date().getMonth()+1).padStart(2,'0')}${String(new Date().getDate()).padStart(2,'0')}-${String(orderIdCounter).padStart(4,'0')}`,
    table: orderData.table,
    items: orderData.items,
    note: orderData.note || '',
    total: orderData.total,
    time: new Date().toLocaleString('zh-CN'),
    timestamp: Date.now(),
    status: 'pending' // pending → preparing → done
  };
  orders.unshift(order);
  // 通知所有 SSE 客户端
  notifySSEClients({ type: 'new_order', order });
  return order;
}

function updateOrderStatus(orderId, newStatus) {
  const order = orders.find(o => o.id === orderId);
  if (!order) return null;
  order.status = newStatus;
  notifySSEClients({ type: 'status_update', order });
  return order;
}

function notifySSEClients(data) {
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((client, index) => {
    client.res.write(msg);
    // 如果客户端断开，移除
    if (client.res.destroyed) {
      sseClients.splice(index, 1);
    }
  });
}

function parseJSONBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// ============================================
// HTTP 服务
// ============================================
const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = requestUrl.pathname;

  // ---- CORS 头（所有 API 请求） ----
  const setCORS = () => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  };

  // ---- OPTIONS 预检 ----
  if (req.method === 'OPTIONS') {
    setCORS();
    res.writeHead(204);
    res.end();
    return;
  }

  // ---- GET /get_tem ----
  if (pathname === '/get_tem' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify(menuData));
    return;
  }

  // ---- GET /api/server-info - 返回服务器网络信息 ----
  if (pathname === '/api/server-info' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({
      localIP: getLocalIP(),
      port: PORT,
      publicUrl: publicUrl || null
    }));
    return;
  }

  // ---- SSE 实时推送 ----
  if (pathname === '/api/orders/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    // 发送初始连接确认
    res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);
    // 加入客户端池
    const client = { id: Date.now(), res };
    sseClients.push(client);
    // 客户端断开时清理
    req.on('close', () => {
      const idx = sseClients.indexOf(client);
      if (idx !== -1) sseClients.splice(idx, 1);
    });
    return;
  }

  // ---- POST /api/orders - 提交订单 ----
  if (pathname === '/api/orders' && req.method === 'POST') {
    setCORS();
    parseJSONBody(req).then(data => {
      const order = addOrder(data);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, order }));
    }).catch(err => {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    });
    return;
  }

  // ---- GET /api/orders - 获取全部订单 ----
  if (pathname === '/api/orders' && req.method === 'GET') {
    setCORS();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ orders }));
    return;
  }

  // ---- PATCH /api/orders/:id/status - 更新订单状态 ----
  const statusMatch = pathname.match(/^\/api\/orders\/(.+)\/status$/);
  if (statusMatch && req.method === 'PATCH') {
    setCORS();
    parseJSONBody(req).then(data => {
      const order = updateOrderStatus(statusMatch[1], data.status);
      if (order) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, order }));
      } else {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: '订单未找到' }));
      }
    }).catch(err => {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    });
    return;
  }

  // ---- 静态文件 ----
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = decodeURIComponent(filePath);
  if (filePath.endsWith('/')) filePath += 'index.html';
  filePath = filePath.replace(/^[/\\]+/, '');

  const fullPath = path.resolve(__dirname, filePath);
  const baseDir = path.resolve(__dirname);

  // 防止目录穿越
  if (!fullPath.startsWith(baseDir + path.sep) && fullPath !== baseDir) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 - 页面未找到</h1>');
      } else {
        res.writeHead(500);
        res.end('Server Error');
      }
      return;
    }

    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

// ============================================
// 启动
// ============================================
const localIP = getLocalIP();

server.listen(PORT, '0.0.0.0', async () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║     🍸  SIX Bar · 点单系统           ║');
  console.log('  ╠══════════════════════════════════════╣');
  console.log('  ║                                      ║');
  console.log(`  ║  本地访问:  http://localhost:${PORT}     ║`);
  console.log(`  ║  局域网络:  http://${localIP}:${PORT}     ║`);
  console.log('  ║                                      ║');
  console.log('  ║  📋 接口:    /get_tem                ║');
  console.log('  ║  🍸 点单:    /                       ║');
  console.log('  ║  📱 QR管理:  /qr-manager.html        ║');
  console.log('  ║  🛎️ 管理后台: /admin.html             ║');
  console.log('  ║                                      ║');

  // 尝试启动公网隧道
  await startTunnel();
  if (publicUrl) {
    const padding = ' '.repeat(Math.max(0, 36 - publicUrl.length));
    console.log(`  ║  🌐 公网地址:  ${publicUrl}${padding}║`);
    console.log('  ║                                      ║');
  } else {
    console.log('  ║  ⚠️  未检测到公网隧道                        ║');
    console.log('  ║  方案一：安装 cloudflared (免费免注册)       ║');
    console.log('  ║    https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/  ║'.slice(0, 44));
    console.log('  ║  方案二：设置 PUBLIC_URL 环境变量            ║');
    console.log('  ║    set PUBLIC_URL=https://你的域名或IP       ║');
    console.log('  ║    node server.js                            ║');
    console.log('  ║  方案三：编辑 config.json 文件               ║');
    console.log('  ║    {"publicUrl":"https://你的域名或IP"}       ║');
    console.log('  ║                                      ║');
  }

  console.log('  ║  按 Ctrl+C 停止服务器                 ║');
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});

// 进程退出时清理隧道进程
process.on('exit', () => { if (tunnelProcess) tunnelProcess.kill(); });
process.on('SIGINT', () => { if (tunnelProcess) tunnelProcess.kill(); process.exit(); });
process.on('SIGTERM', () => { if (tunnelProcess) tunnelProcess.kill(); process.exit(); });
