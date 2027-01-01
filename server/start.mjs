import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { resolve, extname, sep } from 'node:path';
import { mkdirSync, statSync, createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initialOnlineState, onlineAction, onlineIdentity } from './online.mjs';
import '../dist/config.js';
import '../dist/live-events.js';
import '../dist/lucky-system.js';
import '../dist/event-expansion.js';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const database = process.env.ONLINE_DB || fileURLToPath(new URL('../.online/guild.sqlite', import.meta.url));
mkdirSync(resolve(database, '..'), { recursive: true, mode: 0o700 });
const db = new DatabaseSync(database);
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000; CREATE TABLE IF NOT EXISTS guild (id INTEGER PRIMARY KEY CHECK(id = 1), value TEXT NOT NULL)');
db.prepare('INSERT OR IGNORE INTO guild VALUES (1, ?)').run(JSON.stringify(initialOnlineState()));
const load = db.prepare('SELECT value FROM guild WHERE id = 1');
const store = db.prepare('UPDATE guild SET value = ? WHERE id = 1');
const config = globalThis.MUSHROOM_CONFIG;
const stages = config.stages.map(({ label, name, coins, materials }) => ({ label, name, coins, materials }));
const characters = new Set(config.characters.filter(c => !c.disabled).map(c => c.id));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.webm': 'video/webm', '.mp4': 'video/mp4'
};

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/online/health' && req.method === 'GET') return json(res, 200, { online: true });
    if (url.pathname === '/api/online' && req.method === 'POST') {
      if (req.headers['sec-fetch-site'] === 'cross-site' || !req.headers['content-type']?.startsWith('application/json')) {
        return json(res, 403, { error: 'このリクエストは受け付けられません。' });
      }
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 8192) {
          json(res, 413, { error: 'リクエストが長すぎます。' });
          return;
        }
      }
      let body;
      try { body = JSON.parse(raw); } catch { return json(res, 400, { error: '入力形式を確認してください。' }); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json(res, 400, { error: '入力形式を確認してください。' });
      const now = Date.now();
      const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      const identity = await onlineIdentity(token, body.action === 'register', req.socket.remoteAddress);
      db.exec('BEGIN IMMEDIATE');
      try {
        const before = load.get().value;
        const state = JSON.parse(before);
        const data = onlineAction(state, identity, body, now, stages, characters);
        const after = JSON.stringify(state);
        if (after !== before) store.run(after);
        db.exec('COMMIT');
        return json(res, 200, data);
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: '未対応の操作です。' });
    const file = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    const type = types[extname(file)];
    const stat = file.startsWith(root + sep) && type && statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) return json(res, 404, { error: 'ページが見つかりません。' });
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': file.startsWith(resolve(root, 'art') + sep) ? 'public, max-age=3600' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') res.end();
    else {
      const stream = createReadStream(file);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    }
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : 'ギルドに接続できませんでした。' });
    else res.destroy();
  }
});

server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => {
  console.log('オンラインギルド起動', server.address());
});
