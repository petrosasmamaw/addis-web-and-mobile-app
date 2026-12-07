// Mobile app web preview: `npm run dev:mobile` (repo root) or `node tool/dev_web.cjs` (mobile/).
// - Builds the Flutter web app and serves build/web on http://localhost:8080
// - /phone.html shows it in a 1080x2400 phone frame (412x915 dp @ 2.625x)
// - Rebuilds when lib/, assets/, .env or pubspec.yaml change; every open page (phone.html or the bare app) reloads by itself
// - Opens one Chrome app window on start (pass --no-open to skip)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8080;
const mobile = path.resolve(__dirname, '..');
const root = path.join(mobile, 'build', 'web');
const URL = `http://localhost:${PORT}/phone.html`;

// ---------- build + watch ----------
let building = false;
let again = false;
function build() {
  if (building) return void (again = true);
  building = true;
  const started = Date.now();
  console.log('[mobile] building web…');
  // Git Bash's MSYSTEM breaks Flutter's native steps on Windows; drop it.
  const env = { ...process.env };
  delete env.MSYSTEM;
  const p = spawn('flutter', ['build', 'web', '--no-wasm-dry-run'], {
    cwd: mobile,
    env,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  p.stdout.on('data', (d) => (log += d));
  p.stderr.on('data', (d) => (log += d));
  p.on('close', (code) => {
    building = false;
    if (code === 0) {
      patchWebBootstrap();
      console.log(`[mobile] built in ${((Date.now() - started) / 1000).toFixed(0)}s, page reloads`);
    }
    else console.log(`[mobile] build failed:\n${log.split('\n').filter((l) => /error|Error/.test(l)).slice(0, 15).join('\n') || log.slice(-2000)}`);
    if (again) {
      again = false;
      build();
    }
  });
}
// Rebuild only when a source file's contents really change. OneDrive and Flutter's own
// l10n generation fire watch events without edits, which would otherwise loop builds.
const hashes = new Map();
const hashOf = (f) => {
  try {
    return require('crypto').createHash('sha1').update(fs.readFileSync(f)).digest('hex');
  } catch {
    return null; // deleted or a folder
  }
};
const generated = (f) => /[\\/]l10n[\\/]app_localizations[^\\/]*\.dart$/.test(f);
const walk = (p) => {
  if (!fs.existsSync(p)) return;
  if (fs.statSync(p).isDirectory()) for (const c of fs.readdirSync(p)) walk(path.join(p, c));
  else if (!generated(p)) hashes.set(p, hashOf(p));
};
let timer;
const watch = (target) => {
  const t = path.join(mobile, target);
  if (!fs.existsSync(t)) return;
  walk(t);
  const dir = fs.statSync(t).isDirectory();
  fs.watch(t, { recursive: true }, (_event, file) => {
    const f = dir ? path.join(t, String(file ?? '')) : t;
    if (generated(f) || (fs.existsSync(f) && fs.statSync(f).isDirectory())) return;
    const h = hashOf(f);
    if (hashes.get(f) === h) return;
    hashes.set(f, h);
    if (process.env.DEV_WEB_DEBUG) console.log('[mobile] changed:', path.relative(mobile, f));
    clearTimeout(timer);
    timer = setTimeout(build, 1500); // let multi-file edits land before building
  });
};
['lib', 'assets', '.env', 'pubspec.yaml', 'web'].forEach(watch);

/** Flutter occasionally leaves a stray `);` in bootstrap; dev SW cache causes blank iframe after failed builds. */
function patchWebBootstrap() {
  const boot = path.join(root, 'flutter_bootstrap.js');
  if (!fs.existsSync(boot)) return;
  let js = fs.readFileSync(boot, 'utf8');
  js = js.replace(/\}\);\s*\);\s*$/m, '});\n');
  if (!js.includes('serviceWorkerVersion: null')) {
    js = js.replace(
      /serviceWorkerVersion:\s*\"[^\"]+\"/,
      'serviceWorkerVersion: null /* local dev: no service worker */',
    );
  }
  fs.writeFileSync(boot, js);
}

// ---------- server ----------
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.otf': 'font/otf', '.ttf': 'font/ttf', '.css': 'text/css', '.svg': 'image/svg+xml',
};
const phone = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Electro Market · 1080×2400</title><style>
html,body{margin:0;height:100%;background:#1b2340;display:flex;align-items:center;justify-content:center;font-family:system-ui;overflow:hidden}
#wrap{transform-origin:center;display:flex;flex-direction:column;align-items:center}
#dev{width:412px;height:915px;border-radius:44px;padding:12px;background:#0b1130;box-shadow:0 30px 80px rgba(0,0,0,.5)}
iframe{width:412px;height:915px;border:0;border-radius:34px;background:#F6F8FC;display:block}
p{color:#c9d4ea;font-size:13px;margin:14px 0 0}</style></head><body><div id="wrap"><div id="dev">
<iframe src="/" allow="clipboard-write"></iframe></div><p>1080 × 2400 px · 412 × 915 dp @ 2.625x</p></div><script>
function fit(){const s=Math.min(1,(innerHeight-30)/(915+24+34),(innerWidth-30)/(412+24));document.getElementById('wrap').style.transform='scale('+s+')'}
addEventListener('resize',fit);fit();
let v=null;setInterval(async()=>{try{const n=await (await fetch('/__version',{cache:'no-store'})).text();if(v&&n!==v)document.querySelector('iframe').src='/?v='+n;v=n}catch(e){}},1500);</script></body></html>`;

http
  .createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/__version') {
      let m = '0';
      try {
        m = String(fs.statSync(path.join(root, 'main.dart.js')).mtimeMs);
      } catch {}
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      return res.end(m);
    }
    if (p === '/phone.html') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(phone);
    }
    let f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
    if (!fs.existsSync(f)) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      return res.end('Building… this page reloads when ready.');
    }
    if (f === path.join(root, 'index.html')) {
      // Opened on its own (not inside phone.html): reload when a new build lands.
      const live = '<script>if(window.top===window){let v=null;setInterval(async()=>{try{const n=await (await fetch("/__version",{cache:"no-store"})).text();if(v&&n!==v)location.reload();v=n}catch(e){}},1500)}</script>';
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(f, 'utf8').replace('</body>', live + '</body>'));
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  })
  .listen(PORT, () => {
    console.log(`[mobile] serving ${URL}`);
    let built = 0;
    try {
      built = fs.statSync(path.join(root, 'main.dart.js')).mtimeMs;
    } catch {}
    const newest = Math.max(0, ...[...hashes.keys()].map((f) => fs.statSync(f).mtimeMs));
    if (newest > built) build();
    else {
      patchWebBootstrap();
      console.log('[mobile] build is up to date');
    }
    if (!process.argv.includes('--no-open')) openChrome();
  });

// ---------- Chrome (own profile so the window size sticks) ----------
function openChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  const chrome = candidates.find((c) => fs.existsSync(c));
  if (!chrome) return console.log(`[mobile] Chrome not found; open ${URL}`);
  const profile = path.join(mobile, '.dart_tool', 'chrome-preview');
  spawn(chrome, [`--user-data-dir=${profile}`, `--app=${URL}`, '--window-size=480,1040', '--no-first-run', '--no-default-browser-check'], {
    detached: true,
    stdio: 'ignore',
  }).unref();
}
