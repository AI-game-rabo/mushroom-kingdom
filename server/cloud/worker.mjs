import { initialOnlineState, onlineAction, onlineIdentity } from './online.mjs';
import { frontends, stages, characters } from './catalog.mjs';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('Origin');
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Vary': 'Origin'
    };
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    if (origin && !frontends.includes(origin)) return reply({ error: 'このサイトからは接続できません。' }, 403);
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS' && ['/api/online', '/api/online/health'].includes(pathname)) {
      return new Response(null, { status: 204, headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '3600'
      } });
    }

    try {
      const db = env.DB.withSession('first-primary');
      if (pathname === '/api/online/health' && request.method === 'GET') {
        await db.prepare('SELECT revision FROM guild WHERE id = 1').first();
        return reply({ online: true });
      }
      if (pathname !== '/api/online' || request.method !== 'POST') return reply({ error: 'ページが見つかりません。' }, 404);
      if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ error: '入力形式を確認してください。' }, 400);
      const reader = request.body?.getReader();
      if (!reader) return reply({ error: '入力形式を確認してください。' }, 400);
      const decoder = new TextDecoder();
      let length = 0;
      let raw = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > 8192) {
          await reader.cancel();
          return reply({ error: 'リクエストが長すぎます。' }, 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
      let body;
      try { body = JSON.parse(raw + decoder.decode()); } catch { return reply({ error: '入力形式を確認してください。' }, 400); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({ error: '入力形式を確認してください。' }, 400);
      const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      const identity = await onlineIdentity(token, body.action === 'register', request.headers.get('CF-Connecting-IP') || 'unknown');
      for (let attempt = 0; attempt < 6; attempt++) {
        const row = await db.prepare('SELECT revision, value FROM guild WHERE id = 1').first();
        const state = row ? JSON.parse(row.value) : initialOnlineState();
        const data = onlineAction(state, identity, body, Date.now(), stages, characters);
        const value = JSON.stringify(state);
        if (row?.value === value) return reply(data);
        if (value.length > 850_000) return reply({ error: 'オンラインギルドが混み合っています。' }, 503);
        const result = row
          ? await db.prepare('UPDATE guild SET value = ?, revision = revision + 1 WHERE id = 1 AND revision = ?').bind(value, row.revision).run()
          : await db.prepare('INSERT OR IGNORE INTO guild (id, value) VALUES (1, ?)').bind(value).run();
        if (result.meta.changes === 1) return reply(data);
      }
      return reply({ error: '操作が重なりました。もう一度お試しください。' }, 503);
    } catch (error) {
      if (!error.status) console.error(error.message);
      return reply({ error: error.status ? error.message : 'ギルドに接続できませんでした。' }, error.status || 500);
    }
  }
};
