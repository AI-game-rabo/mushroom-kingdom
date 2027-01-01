const lobbyTimeout = 15 * 60_000;
const battleTimeout = 30 * 60_000;
const goods = ['coins', 'materials'];
const fail = (message, status = 409) => Object.assign(new Error(message), { status });
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const randomHex = count => hex(crypto.getRandomValues(new Uint8Array(count)));
const digest = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
export async function onlineIdentity(token, register, source = '') {
  const key = typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? await digest(token) : '';
  if (!register) return { key };
  const secret = randomHex(32);
  return { key, secret, secretKey: await digest(secret), source: await digest(source) };
}
const member = (room, id) => room?.members.find(player => player.id === id);
const wallet = () => ({ coins: 0, materials: 0 });
const pair = (a, b) => [a, b].sort().join('/');
export const initialOnlineState = () => ({ players: {}, friends: {}, rooms: {}, trades: {} });

export function onlineAction(state, identity, body, now, stages, characters) {
  const { players, friends, rooms, trades } = state;
  const id = identity.key.slice(0, 16);
  let player = players[id];
  if (player?.key !== identity.key) player = null;
  const action = body.action;

  if (action === 'register') {
    if (player) throw fail('登録済みです。');
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || [...name].length > 18 || /[\p{Cc}\p{Cf}]/u.test(name)) throw fail('名前を1〜18文字で入力してください。', 400);
    if (Object.keys(players).length >= 2000) throw fail('ギルドの登録枠がいっぱいです。', 503);
    const limits = state.registerLimits ??= {};
    for (const [key, record] of Object.entries(limits)) if (record.expires <= now) delete limits[key];
    const record = limits[identity.source] ??= { count: 0, expires: now + 3600_000 };
    if (record.count >= 20) throw fail('少し時間をおいてから登録してください。', 429);
    record.count++;
    const key = identity.secretKey;
    players[key.slice(0, 16)] = { key, code: randomHex(8), name, wallet: wallet() };
    return { token: identity.secret };
  }
  if (!player) throw fail('オンラインギルドに登録してください。', 401);

  for (const [key, room] of Object.entries(rooms)) {
    if (now > room.expires) delete rooms[key];
  }
  for (const [key, trade] of Object.entries(trades)) {
    if (now > trade.expires) delete trades[key];
  }
  const room = Object.values(rooms).find(item => member(item, id));
  const otherId = typeof body.code === 'string' ? Object.keys(players).find(key => players[key].code === body.code.toLowerCase().trim()) : null;
  const trade = typeof body.trade === 'string' && Object.hasOwn(trades, body.trade) ? trades[body.trade] : null;
  const isFriend = other => friends[pair(id, other)]?.accepted === true;
  const publicPlayer = other => ({ name: players[other].name, code: players[other].code });
  const roomView = item => ({
    host: players[item.host].code, stage: stages[item.stage], hp: item.hp, maxHp: item.maxHp,
    status: item.status, turn: item.turn, round: item.round, last: item.last, reward: item.reward,
    members: item.members.map(m => ({ ...publicPlayer(m.id), roster: m.roster, ready: m.ready, hp: m.hp, maxHp: m.maxHp, guard: m.guard }))
  });
  const roster = () => {
    if (!Array.isArray(body.roster) || body.roster.length < 1 || body.roster.length > 3 ||
      new Set(body.roster).size !== body.roster.length || !body.roster.every(c => characters.has(c))) {
      throw fail('編成を読み取れませんでした。', 400);
    }
    return body.roster;
  };

  switch (action) {
    case 'friendRequest': {
      if (!otherId || id === otherId) throw fail('フレンドコードを確認してください。', 400);
      const key = pair(id, otherId);
      if (friends[key]) throw fail('申請済みです。');
      if (Object.values(friends).filter(f => [f.from, f.to].includes(id) || [f.from, f.to].includes(otherId)).length >= 200) throw fail('フレンド申請の上限に達しました。');
      if (Object.values(friends).filter(f => !f.accepted && f.from === id).length >= 30) throw fail('返事待ちの申請が多すぎます。');
      friends[key] = { from: id, to: otherId, accepted: false };
      break;
    }
    case 'friendAccept':
    case 'friendDecline': {
      const key = pair(id, otherId);
      const request = friends[key];
      if (!request || request.to !== id || request.accepted) throw fail('この申請は終了しました。');
      if (action === 'friendAccept') request.accepted = true;
      else delete friends[key];
      break;
    }
    case 'create': {
      if (room) throw fail('先に現在の部屋から退出してください。');
      if (!Number.isInteger(body.stage) || !Object.hasOwn(stages, body.stage)) throw fail('ステージを選び直してください。', 400);
      rooms[crypto.randomUUID()] = { host: id, stage: body.stage, status: 'lobby', members: [{ id, roster: roster(), ready: false }], expires: now + lobbyTimeout };
      break;
    }
    case 'join': {
      const target = Object.values(rooms).find(item => item.host === otherId && item.status === 'lobby');
      if (room || !otherId || !isFriend(otherId) || !target || target.members.length >= 4) throw fail('この部屋には参加できません。');
      target.members.push({ id, roster: roster(), ready: false });
      target.expires = now + lobbyTimeout;
      break;
    }
    case 'ready': {
      if (room?.status !== 'lobby') throw fail('準備を変更できません。');
      const self = member(room, id);
      self.roster = roster();
      self.ready = body.ready === true;
      room.expires = now + lobbyTimeout;
      break;
    }
    case 'leave': {
      if (!room) break;
      const key = Object.keys(rooms).find(key => rooms[key] === room);
      room.members = room.members.filter(m => m.id !== id);
      if (!room.members.length) delete rooms[key];
      else {
        if (room.host === id) room.host = room.members[0].id;
        if (room.status === 'battle' && room.turn === player.code) {
          const next = room.members.find(m => m.hp > 0 && !m.acted);
          if (next) room.turn = players[next.id].code;
          else endRound(room, players);
        } else if (room.status === 'battle' && !room.members.some(m => m.hp > 0)) {
          room.status = 'lost';
        }
      }
      break;
    }
    case 'start': {
      if (room?.host !== id || room.status !== 'lobby' || room.members.length < 2 || room.members.some(m => !m.ready)) throw fail('全員が準備OKになるとホストが開始できます。');
      const tier = Math.floor(Math.log2(room.stage + 1));
      room.status = 'battle';
      room.round = 1;
      room.turn = player.code;
      room.hp = room.maxHp = room.members.length * (84 + tier * 5);
      for (const m of room.members) {
        m.hp = m.maxHp = 84;
        m.guard = 0;
        m.acted = false;
      }
      room.expires = now + battleTimeout;
      break;
    }
    case 'move': {
      if (room?.status !== 'battle' || room.turn !== player.code || room.round !== body.round) throw fail('現在はあなたのターンではありません。');
      const self = member(room, id);
      if (body.move === 'attack') {
        const damage = 24 + 3 * self.roster.length;
        room.hp = Math.max(0, room.hp - damage);
        room.last = player.name + 'の斬撃！ ' + damage + 'ダメージ';
      } else if (body.move === 'guard') {
        self.guard = 25;
        self.hp = Math.min(self.maxHp, self.hp + 10);
        room.last = player.name + 'が結界を展開。';
      } else throw fail('使える技を選んでください。', 400);
      self.acted = true;
      room.expires = now + battleTimeout;
      if (room.hp === 0) {
        room.status = 'won';
        room.turn = null;
        room.reward = { coins: 2 * stages[room.stage].coins, materials: 2 * stages[room.stage].materials };
        for (const m of room.members) {
          for (const item of goods) players[m.id].wallet[item] += room.reward[item];
        }
      } else {
        const next = room.members.find(m => m.hp > 0 && !m.acted);
        if (next) room.turn = players[next.id].code;
        else endRound(room, players);
      }
      break;
    }
    case 'offer': {
      if (!otherId || otherId === id) throw fail('相手のコードを確認してください。', 400);
      const { give, want, giveCount, wantCount } = body;
      if (!goods.includes(give) || !goods.includes(want) || give === want ||
        ![giveCount, wantCount].every(n => Number.isSafeInteger(n) && n > 0 && n <= 100_000)) throw fail('異なる品目と有効な数量を選んでください。', 400);
      if (player.wallet[give] < giveCount) throw fail('交換品が足りません。');
      if (Object.values(trades).filter(t => t.from === id || t.to === otherId).length >= 10) throw fail('未成立のトレードが上限に達しました。');
      trades[crypto.randomUUID()] = { from: id, to: otherId, give, want, giveCount, wantCount, expires: now + 86400_000 };
      break;
    }
    case 'tradeAccept':
    case 'tradeCancel': {
      if (!trade || (trade.to !== id && (action !== 'tradeCancel' || trade.from !== id))) throw fail('このトレードは終了しました。');
      if (action === 'tradeAccept') {
        const sender = players[trade.from];
        if (sender.wallet[trade.give] < trade.giveCount || player.wallet[trade.want] < trade.wantCount) throw fail('どちらかの交換品が足りません。');
        sender.wallet[trade.give] -= trade.giveCount;
        player.wallet[trade.give] += trade.giveCount;
        player.wallet[trade.want] -= trade.wantCount;
        sender.wallet[trade.want] += trade.wantCount;
      }
      delete trades[body.trade];
      break;
    }
    case 'status':
      if (room?.status === 'lobby' && room.host === id && room.expires - now < lobbyTimeout / 2) room.expires = now + lobbyTimeout;
      break;
    default:
      throw fail('未対応の操作です。', 400);
  }

  const currentRoom = Object.values(rooms).find(item => member(item, id));
  return {
    me: publicPlayer(id), wallet: player.wallet,
    friends: Object.values(friends).filter(f => f.from === id || f.to === id).map(f => {
      const other = f.from === id ? f.to : f.from;
      return { ...publicPlayer(other), accepted: f.accepted, incoming: f.to === id, hasRoom: f.accepted && Object.values(rooms).some(r => r.host === other && r.status === 'lobby' && r.members.length < 4) };
    }),
    room: currentRoom ? roomView(currentRoom) : null,
    trades: Object.entries(trades).filter(([, t]) => t.from === id || t.to === id).map(([key, t]) => ({
      id: key, incoming: t.to === id, other: publicPlayer(t.to === id ? t.from : t.to),
      give: t.give, want: t.want, giveCount: t.giveCount, wantCount: t.wantCount
    }))
  };
}

function endRound(room, players) {
  for (const m of room.members) {
    if (m.hp > 0) m.hp = Math.max(0, m.hp - Math.max(0, 17 - m.guard));
    m.guard = 0;
    m.acted = false;
  }
  const next = room.members.find(m => m.hp > 0);
  room.round++;
  room.last = room.last ? room.last + ' ボスが反撃！' : 'ボスが反撃！';
  room.turn = next ? players[next.id].code : null;
  if (!next) room.status = 'lost';
}
