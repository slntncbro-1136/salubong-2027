// SALUBONG 2027 — the whole backend. Run:  node server.js
// Approve a public name/wish:              node server.js pending
//                                          node server.js approve <bottle-id>
// Back up every bottle:                    node server.js backup > backup.json
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // use 0.0.0.0 to allow other devices
const DATA = path.join(__dirname, 'data', 'wishes.json');
const REVEAL_AT = '2027-12-31T16:00:00Z'; // Jan 1, 2028 00:00 Philippine time
const COLORS = ['gold', 'blue', 'purple', 'red', 'green'];

// Storage: a JSON file on your computer, or a Neon Postgres database when DATABASE_URL is set.
const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;
let connection;

// Connects once and creates the two tables on first use.
function database() {
  connection ??= (async () => {
    const { neon } = require('@neondatabase/serverless');
    const sql = neon(DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS salubong_bottles (id text PRIMARY KEY, data jsonb NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS salubong_limits (key text PRIMARY KEY, count int NOT NULL, reset_at timestamptz NOT NULL)`;
    return sql;
  })().catch((e) => { connection = undefined; throw e; });
  return connection;
}

const readFile = () => (fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : []);

// Vercel cannot keep files, so refuse rather than lose a wish.
function needDatabase() {
  if (process.env.VERCEL && !DATABASE_URL) throw new Fail(503, 'The database is not connected yet.');
}

async function load() {
  needDatabase();
  if (!DATABASE_URL) return readFile();
  const sql = await database();
  return (await sql`SELECT data FROM salubong_bottles`).map((row) => row.data)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
}

async function save(bottle) {
  needDatabase();
  if (DATABASE_URL) {
    const sql = await database();
    await sql`INSERT INTO salubong_bottles (id, data) VALUES (${bottle.id}, ${JSON.stringify(bottle)})
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`;
    return;
  }
  const list = readFile();
  const i = list.findIndex((b) => b.id === bottle.id);
  if (i < 0) list.unshift(bottle); else list[i] = bottle;
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.writeFileSync(DATA + '.tmp', JSON.stringify(list, null, 2));
  fs.renameSync(DATA + '.tmp', DATA);
}
const hashCode = (code, salt) => crypto.scryptSync(code.trim().toUpperCase(), salt, 32);
const revealed = () => Date.now() >= Date.parse(REVEAL_AT);

function newCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const c = Array.from(crypto.randomBytes(16), (b) => abc[b % 32]).join('');
  return 'SLB-' + c.match(/.{4}/g).join('-');
}

// Limit: 10 tries per address per 10 minutes.
const hits = new Map();
async function limited(req, action) {
  const ip = process.env.VERCEL ? String(req.headers['x-forwarded-for']).split(',')[0] : req.socket.remoteAddress;
  const key = `salubong:limit:${action}:${ip}`;
  if (DATABASE_URL) {
    const sql = await database();
    const [row] = await sql`INSERT INTO salubong_limits AS l VALUES (${key}, 1, now() + interval '10 minutes')
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN l.reset_at < now() THEN 1 ELSE l.count + 1 END,
        reset_at = CASE WHEN l.reset_at < now() THEN EXCLUDED.reset_at ELSE l.reset_at END
      RETURNING count`;
    return row.count > 10;
  }
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < 600000);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > 10;
}

class Fail extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function readBody(req) {
  // Vercel may have read the body already.
  let parsed;
  try { parsed = req.body; } catch { return Promise.reject(new Fail(400, 'Invalid request.')); }
  if (parsed !== undefined) return Promise.resolve(parsed || {});
  return new Promise((resolve, reject) => {
    let text = '';
    req.on('data', (d) => {
      text += d;
      if (text.length > 4096) { reject(new Fail(413, 'Request too large.')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(text) || {}); } catch { reject(new Fail(400, 'Invalid request.')); }
    });
  });
}

function paged(list, url, key) {
  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page'))) || 1);
  const size = Math.min(48, Math.max(1, Math.floor(Number(url.searchParams.get('pageSize'))) || 12));
  return { [key]: list.slice((page - 1) * size, page * size), total: list.length, is_revealed: revealed() };
}

async function api(req, url) {
  const route = req.method + ' ' + url.pathname;

  if (route === 'GET /api/time') return { server_now: new Date().toISOString() };

  if (route === 'GET /api/bottles') {
    // Public fields only: never the wish or the code.
    const list = (await load())
      .filter((b) => b.show_name_publicly && b.status === 'approved')
      .map((b) => ({ id: b.id, display_name: b.display_name, bottle_color: b.bottle_color,
        submitted_at: b.submitted_at, is_revealed: revealed() }));
    return paged(list, url, 'bottles');
  }

  if (route === 'GET /api/wishes') {
    const list = !revealed() ? [] : (await load())
      .filter((b) => b.share_wish_after_reveal && b.status === 'approved')
      .map((b) => ({ id: b.id, display_name: b.show_name_publicly ? b.display_name : 'Anonymous',
        wish_text: b.wish_text, submitted_at: b.submitted_at }));
    return paged(list, url, 'wishes');
  }

  if (req.method === 'POST' && !String(req.headers['content-type']).startsWith('application/json')) {
    throw new Fail(415, 'Send JSON.');
  }

  if (route === 'POST /api/wishes') {
    if (await limited(req, 'seal')) throw new Fail(429, 'Too many submissions. Please wait a few minutes.');
    const body = await readBody(req);
    const name = String(body.display_name || '').trim().replace(/\s+/g, ' ');
    const wish = String(body.wish_text || '').trim();
    if (!name || name.length > 24) throw new Fail(400, 'Display name must be between 1 and 24 characters.');
    if (!wish || wish.length > 300) throw new Fail(400, 'Your wish must be between 1 and 300 characters.');
    const code = newCode();
    const salt = crypto.randomBytes(16).toString('hex');
    const bottle = {
      id: crypto.randomUUID(),
      display_name: name,
      wish_text: wish,
      bottle_color: COLORS.includes(body.bottle_color) ? body.bottle_color : 'gold',
      fireworks_mode: body.fireworks_mode === 'manual' ? 'manual' : 'automated',
      show_name_publicly: body.show_name_publicly === true,
      share_wish_after_reveal: body.share_wish_after_reveal === true,
      status: 'pending',
      salt,
      code_hash: hashCode(code, salt).toString('hex'),
      submitted_at: new Date().toISOString(),
    };
    await save(bottle);
    const { wish_text, salt: _s, code_hash, status, ...safe } = bottle;
    return { ...safe, access_code: code };
  }

  if (route === 'POST /api/open') {
    if (await limited(req, 'open')) throw new Fail(429, 'Too many unlock attempts. Please wait a while.');
    const body = await readBody(req);
    const bottle = (await load()).find((b) => b.id === String(body.bottle_id || '').trim());
    const ok = bottle && crypto.timingSafeEqual(
      hashCode(String(body.access_code || '').slice(0, 64), bottle.salt), Buffer.from(bottle.code_hash, 'hex'));
    if (!ok) throw new Fail(401, 'Invalid bottle ID or private access code.');
    if (!revealed()) throw new Fail(403, 'This bottle is still sealed. It unlocks on January 1, 2028 at 12:00 AM Philippine Time.');
    const { id, display_name, wish_text, bottle_color, submitted_at } = bottle;
    return { id, display_name, wish_text, bottle_color, submitted_at };
  }

  throw new Fail(404, 'Not found.');
}

// Only these files are ever served, so data/ and server.js stay private.
// Each is written out in full so that Vercel includes it in the deployment.
const FILES = {
  '/index.html': path.join(__dirname, 'index.html'),
  '/favicon.svg': path.join(__dirname, 'favicon.svg'),
  '/css/styles.css': path.join(__dirname, 'css', 'styles.css'),
  '/js/app.js': path.join(__dirname, 'js', 'app.js'),
  '/js/api.js': path.join(__dirname, 'js', 'api.js'),
  '/js/fireworks.js': path.join(__dirname, 'js', 'fireworks.js'),
  '/js/icons.js': path.join(__dirname, 'js', 'icons.js'),
  '/images/hero-voxel-town.jpg': path.join(__dirname, 'images', 'hero-voxel-town.jpg'),
  '/images/wishing-tree-voxel.jpg': path.join(__dirname, 'images', 'wishing-tree-voxel.jpg'),
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    return void api(req, url).then(
      (data) => send(200, data),
      (e) => send(e.status || 500, { error: e.status ? e.message : 'Something went wrong.' }));
  }
  const name = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = Object.hasOwn(FILES, name) && FILES[name];
  if (!file) { res.writeHead(404); return void res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] });
  fs.createReadStream(file).pipe(res);
}

async function main([command, id]) {
  if (command === 'pending') {
    (await load()).filter((b) => b.status === 'pending' && (b.show_name_publicly || b.share_wish_after_reveal))
      .forEach((b) => console.log(b.id, '|', b.display_name, b.share_wish_after_reveal ? '| shares wish: ' + b.wish_text : ''));
  } else if (command === 'approve') {
    const bottle = (await load()).find((b) => b.id === id);
    if (!bottle) throw new Error('No bottle with that ID.');
    bottle.status = 'approved';
    await save(bottle);
    console.log('Approved', bottle.display_name);
  } else if (command === 'backup') {
    console.log(JSON.stringify(await load(), null, 2));
  } else {
    // On Vercel every request is handled by this same server.
    http.createServer(handle).listen(PORT, HOST, () => console.log(`SALUBONG 2027 running at http://localhost:${PORT}`));
  }
}

main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
