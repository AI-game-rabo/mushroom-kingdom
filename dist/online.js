(() => {
  'use strict';
  const C = window.MUSHROOM_CONFIG;
  const liveOrigins = new Set([
    'https://mushroom-boss-world-forest.kuwahara-dev7.chatgpt.site',
    'https://ai-game-rabo.github.io'
  ]);
  const api = liveOrigins.has(location.origin) ? 'https://mushroom-online-guild.kuwahara-dev7.chatgpt.site/api/online' : '/api/online';
  const entry = document.getElementById('online-open');
  const entryLabel = entry.querySelector('[data-online-label]');
  const dialog = document.getElementById('online-guild');
  const status = document.getElementById('online-status');
  const register = dialog.querySelector('[data-register]');
  const controls = dialog.querySelector('[data-controls]');
  const output = dialog.querySelector('[data-online-output]');
  const key = C.saveKey + '-online-token';
  const money = { coins: 'コイン', materials: '強化素材' };
  let token, state, busy = false;
  try { token = localStorage.getItem(key); } catch {}
  const text = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  };
  const number = value => Intl.NumberFormat('ja').format(value);
  const append = (parent, tag, value) => parent.appendChild(text(tag, value));
  const btn = (parent, label, action, args = {}, disabled = false) => {
    const el = text('button', label);
    el.type = 'button';
    el.disabled = disabled;
    el.onclick = () => {
      if (action === 'chooseTrade') {
        const input = dialog.querySelector('[data-offer] [name=code]');
        input.closest('details').open = true;
        input.value = args.code;
        input.focus();
      } else {
        request(action, ['create', 'join', 'ready'].includes(action) ? { ...args, roster: lineup() } : args);
      }
    };
    parent.append(el);
  };
  const lineup = () => (window.gameStats()?.team || []).slice(0, 3).filter(Number.isInteger).map(i => C.characters[i]?.id).filter(Boolean);
  async function request(action, args = {}) {
    if (busy) return;
    busy = true;
    try {
      const res = await fetch(api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ action, ...args }),
        signal: AbortSignal.timeout(7000)
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          token = null;
          state = null;
          try { localStorage.removeItem(key); } catch {}
          render();
        }
        throw new Error(data.error || '通信に失敗しました。');
      }
      if (data.token) {
        token = data.token;
        localStorage.setItem(key, token);
      } else state = data;
      if (action !== 'status') status.textContent = '';
      render();
    } catch (error) {
      status.textContent = error instanceof SyntaxError ? 'オンライン用サーバーに接続できません。' : error.message;
    } finally {
      busy = false;
    }
    if (action === 'register' && token && !state) request('status');
  }

  function render() {
    register.hidden = Boolean(token);
    controls.hidden = !state;
    entryLabel.textContent = state?.room ? (state.room.status === 'battle' ? '協力討伐に戻る' : 'オンラインの部屋に戻る') : 'オンラインギルド';
    if (!state) {
      output.replaceChildren();
      return;
    }
    controls.querySelector('[data-online-code]').textContent = state.me.code;
    controls.querySelector('[data-online-wallet]').textContent = 'オンライン報酬　🪙 ' + number(state.wallet.coins) + '　💎 ' + number(state.wallet.materials);
    const next = document.createDocumentFragment();
    const room = state.room;
    const roomSection = document.createElement('section');
    append(roomSection, 'h3', '協力討伐');
    if (room) {
      append(roomSection, 'p', room.stage.label + '　' + room.stage.name);
      for (const person of room.members) {
        const line = append(roomSection, 'div', '');
        line.className = 'online-member';
        append(line, 'strong', person.name + (person.code === room.host ? '（ホスト）' : ''));
        const roster = person.roster.map(id => C.characters.find(c => c.id === id)?.name || id);
        append(line, 'small', roster.join(' / '));
        if (room.status === 'lobby') append(line, 'span', person.ready ? '準備OK' : '準備中');
        if (person.hp !== undefined) append(line, 'span', 'HP ' + person.hp + ' / ' + person.maxHp);
      }
      const { code } = state.me;
      const self = room.members.find(p => p.code === code);
      if (room.status === 'lobby') {
        btn(roomSection, self.ready ? '準備を取り消す' : '準備OK', 'ready', { ready: !self.ready });
        if (room.host === code) btn(roomSection, '討伐開始', 'start', {}, room.members.length < 2 || room.members.some(m => !m.ready));
      } else if (room.status === 'battle') {
        append(roomSection, 'strong', 'ボスHP　' + room.hp + ' / ' + room.maxHp);
        const gauge = document.createElement('progress');
        gauge.max = room.maxHp;
        gauge.value = room.hp;
        gauge.setAttribute('aria-label', 'ボスHP');
        roomSection.append(gauge);
        append(roomSection, 'p', '第' + room.round + 'ラウンド ・ ' + (room.turn === code ? 'あなたのターン' : (room.members.find(p => p.code === room.turn)?.name || '仲間') + 'のターン'));
        if (room.last) append(roomSection, 'p', room.last);
        btn(roomSection, '斬撃', 'move', { move: 'attack', round: room.round }, room.turn !== code);
        btn(roomSection, '結界', 'move', { move: 'guard', round: room.round }, room.turn !== code);
      } else if (room.status === 'won') {
        append(roomSection, 'strong', '討伐成功！ 2倍の報酬を獲得');
        append(roomSection, 'p', 'コイン ' + number(room.reward.coins) + ' / 強化素材 ' + number(room.reward.materials));
      } else {
        append(roomSection, 'p', '討伐失敗');
      }
      btn(roomSection, '退出', 'leave');
    } else {
      const stage = Math.max(0, (window.gameStats()?.stage || 1) - 1);
      append(roomSection, 'p', '開催ステージ　' + C.stages[stage].label + '　' + C.stages[stage].name);
      btn(roomSection, '部屋を作る', 'create', { stage });
    }
    next.append(roomSection);

    const friends = document.createElement('section');
    append(friends, 'h3', 'フレンド');
    if (!state.friends.length) append(friends, 'p', 'フレンドコードで申請できます。');
    for (const person of state.friends) {
      const line = document.createElement('div');
      append(line, 'strong', person.name);
      if (person.accepted) {
        if (person.hasRoom && !room) btn(line, '部屋に参加', 'join', { code: person.code });
        btn(line, 'トレード', 'chooseTrade', { code: person.code });
      } else if (person.incoming) {
        btn(line, '承認', 'friendAccept', { code: person.code });
        btn(line, '拒否', 'friendDecline', { code: person.code });
      } else append(line, 'span', '申請中');
      friends.append(line);
    }
    next.append(friends);

    if (state.trades.length) {
      const trades = document.createElement('section');
      append(trades, 'h3', 'トレードの申請');
      for (const trade of state.trades) {
        const line = document.createElement('div');
        append(line, 'strong', trade.other.name + (trade.incoming ? ' からの申請' : ' へ申請中'));
        const give = trade.incoming ? trade.want : trade.give;
        const take = trade.incoming ? trade.give : trade.want;
        append(line, 'p', '渡す ' + money[give] + ' ' + number(trade.incoming ? trade.wantCount : trade.giveCount) +
          ' ／ 受け取る ' + money[take] + ' ' + number(trade.incoming ? trade.giveCount : trade.wantCount));
        if (trade.incoming) btn(line, '交換する', 'tradeAccept', { trade: trade.id });
        btn(line, trade.incoming ? '断る' : '取り消す', 'tradeCancel', { trade: trade.id });
        trades.append(line);
      }
      next.append(trades);
    }
    // Keep keyboard focus and scrolling on an unchanged roster during polling.
    if (output.innerHTML !== [...next.children].map(el => el.outerHTML).join('')) output.replaceChildren(next);
  }

  entry.onclick = () => {
    dialog.showModal();
    render();
    if (token) request('status');
  };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  register.onsubmit = event => {
    event.preventDefault();
    request('register', { name: new FormData(register).get('name') });
  };
  dialog.querySelector('[data-copy]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(state.me.code);
      status.textContent = 'フレンドコードをコピーしました。';
    } catch { status.textContent = '表示しているコードを共有してください。'; }
  };
  dialog.querySelector('[data-friend]').onsubmit = event => {
    event.preventDefault();
    request('friendRequest', { code: new FormData(event.currentTarget).get('code') });
  };
  dialog.querySelector('[data-offer]').onsubmit = event => {
    event.preventDefault();
    const args = Object.fromEntries(new FormData(event.currentTarget));
    args.giveCount = Number(args.giveCount);
    args.wantCount = Number(args.wantCount);
    request('offer', args);
  };
  setInterval(() => { if (token && !document.hidden && (dialog.open || state?.room)) request('status'); }, 2500);
  window.addEventListener('focus', () => { if (token && window.assetsReady) request('status'); });
  fetch(api + '/health', { signal: AbortSignal.timeout(5000) })
    .then(res => res.ok && res.json())
    .then(data => {
      if (data?.online) {
        entry.hidden = false;
        if (token) request('status');
      }
    }).catch(() => {});
})();
