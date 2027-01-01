import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import '../dist/config.js';

const stage = globalThis.MUSHROOM_CONFIG.stages[0];
const baseCoins = stage.coins * 2;
const baseMaterials = stage.materials * 2;

test('two players share a battle and settle a trade exactly once', { timeout: 15000 }, async () => {
  const temp = await mkdtemp(join(tmpdir(), 'mushroom-online-'));
  let child, origin;
  async function start() {
    child = spawn(process.execPath, ['server/start.mjs'], {
      env: { ...process.env, HOST: '127.0.0.1', PORT: '0', ONLINE_DB: join(temp, 'guild.sqlite') },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const [message] = await Promise.race([once(child.stdout, 'data'), once(child, 'exit')]);
    const port = String(message).match(/port: (\d+)/)?.[1];
    assert.ok(port, 'server starts');
    origin = 'http://127.0.0.1:' + port;
  }

  async function stop() {
    if (child?.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }

  const call = async (token, action, args = {}, status = 200) => {
    const res = await fetch(origin + '/api/online', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify({ action, ...args })
    });
    const data = await res.json();
    if (Array.isArray(status)) {
      assert.ok(status.includes(res.status), JSON.stringify(data));
      return res.status;
    }
    assert.equal(res.status, status, JSON.stringify(data));
    return data;
  };

  try {
    await start();
    assert.equal((await (await fetch(origin + '/api/online/health')).json()).online, true);
    assert.match(await (await fetch(origin)).text(), /id="online-open"/);
    await call(null, 'status', {}, 401);
    const A = (await call(null, 'register', { name: '森の剣士' })).token;
    const B = (await call(null, 'register', { name: '星の術士' })).token;
    const a = (await call(A, 'status')).me.code;
    const b = (await call(B, 'status')).me.code;
    const roster = ['benitsubu', 'code-relic-1'];
    await call(A, 'create', { roster, stage: 0 });
    await call(B, 'join', { roster, code: a }, 409);
    await call(A, 'friendRequest', { code: b });
    const pending = (await call(B, 'status')).friends[0];
    assert.ok(pending.incoming && !pending.accepted);
    const friends = (await call(B, 'friendAccept', { code: a })).friends;
    assert.equal(friends[0].hasRoom, true);
    await call(B, 'join', { roster, code: a });
    await call(A, 'ready', { ready: true, roster });
    await call(A, 'start', {}, 409);
    await call(B, 'ready', { ready: true, roster });
    await call(B, 'start', {}, 409);
    let { room } = await call(A, 'start');
    assert.deepEqual(room.members.map(m => m.roster), [roster, roster]);
    await call(B, 'move', { move: 'attack', round: room.round }, 409);
    for (let i = 0; i < 12 && room.status === 'battle'; i++) {
      ({ room } = await call(room.turn === a ? A : B, 'move', { move: 'attack', round: room.round }));
    }
    assert.equal(room.status, 'won');
    for (const token of [A, B]) {
      assert.deepEqual((await call(token, 'status')).wallet, { coins: baseCoins, materials: baseMaterials });
    }
    const offer = (await call(A, 'offer', { code: b, give: 'coins', giveCount: 100, want: 'materials', wantCount: 2 })).trades[0];
    const settled = await Promise.all([
      call(B, 'tradeAccept', { trade: offer.id }, [200, 409]),
      call(B, 'tradeAccept', { trade: offer.id }, [200, 409])
    ]);
    assert.deepEqual(settled.sort(), [200, 409]);
    assert.deepEqual((await call(A, 'status')).wallet, { coins: baseCoins - 100, materials: baseMaterials + 2 });
    assert.deepEqual((await call(B, 'leave')).wallet, { coins: baseCoins + 100, materials: baseMaterials - 2 });
    await stop();
    await start();
    assert.deepEqual((await call(B, 'status')).wallet, { coins: baseCoins + 100, materials: baseMaterials - 2 });
  } finally {
    await stop();
    await rm(temp, { recursive: true, force: true });
  }
});
