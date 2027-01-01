const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),K=require('../dist/combat-engine.js'),g=require('../dist/game.js');
const when=require('./helpers/event-time.cjs')(C,E);
function fixture(eventId,index=21){const f={index,eventId,round:0,team:[19,null,null],life:{19:10000},uid:'events'};K.beginRound(f,0);return f}
test('all thirteen event stages use fixed pre-buff enemy stats and ignore future story changes',()=>{
 assert.equal(C.eventStages.length,13);
 for(const event of C.eventStages){assert.equal(event.combat.hp,Math.ceil(900*Math.pow(1.028,event.index)));assert.equal(event.combat.atk,Math.ceil(65*Math.pow(1.026,event.index)));const before=fixture(event.id,event.index).enemies.map(e=>[e.maxHp,e.atk]);const stage=C.stages[event.index],hp=stage.hp,atk=stage.atk;stage.hp*=100;stage.atk*=100;try{assert.deepEqual(fixture(event.id,event.index).enemies.map(e=>[e.maxHp,e.atk]),before)}finally{stage.hp=hp;stage.atk=atk}}
});
test('saved event battles from excessive growth are eased once while keeping damage and knockouts',()=>{
 const f=fixture('tickets');f.enemyBalanceVersion=2;delete f.enemyBaseStats;const oldHp=Math.ceil(Math.ceil(900*Math.pow(1.3,21))*3.5),oldAttack=Math.ceil(Math.ceil(65*Math.pow(1.2,21))*3.5);for(const e of f.enemies){e.maxHp=oldHp;e.hp=Math.round(oldHp*.4);e.atk=oldAttack}f.enemies[0].hp=0;K.hydrate(f,100);assert.equal(f.enemies[0].hp,0);assert.ok(Math.abs(f.enemies[1].hp/f.enemies[1].maxHp-.4)<.001);assert.ok(f.enemies[1].maxHp<oldHp/10);assert.ok(f.enemies[1].atk<oldAttack/10);const hp=f.enemies[1].hp;K.hydrate(f,200);assert.equal(f.enemies[1].hp,hp);
});
test('new stage rewards grant real fossils, blocks, tickets and supplies',()=>{
 const s=g.initial(),before=structuredClone(s);for(const id of ['potiongarden','fossilcave','blockbrook','ticketshrine','traininggrove','supplyvault']){const e=C.eventStages.find(e=>e.id===id);assert.ok(e);g.grantEventRewards(s,g.eventStageRewards(e))}assert.equal(s.fossils.star,1);assert.equal(s.luckyBlocks.length,1);assert.equal(s.luckyBlocks[0].tier,'rare');assert.equal(s.eventTickets,before.eventTickets+1);assert.equal(s.potions,before.potions+4);assert.equal(s.materials,before.materials+70);assert.equal(s.coins,before.coins+5000);assert.equal(s.xp,before.xp+250);assert.equal(s.fossil_star,undefined);assert.equal(s.luckyRare,undefined);
});
test('all six new events run with existing concurrency limits',()=>{
 for(const id of ['herbmarket','smithfestival','jobrush','trainingfestival','guardiansblessing','precisionfestival'])assert.ok(E.current(when(id)).some(e=>e.id===id));for(let n=0;n<48*12;n++)assert.ok(E.current(C.liveEventSettings.epoch+n*300000).length<=E.eventLimit(C.liveEventSettings.epoch+n*300000));
});
test('smith event halves upgrade coins, herb event discounts healing offers, job rush snapshots doubled rewards',()=>{
 const s=g.initial(),smith=when('smithfestival');s.levels[19]=5;assert.equal(g.upgradeCost(s,19,smith).coins,Math.ceil(5*C.upgrade.baseCoins/2));
 let healing;for(let n=0;n<720;n++){const now=C.liveEventSettings.epoch+n*300000;if(E.has('herbmarket',now)){healing=g.shopOffers(now).find(o=>o.rewards?.potions);if(healing){assert.equal(healing.discount,50);assert.equal(healing.sale,Math.floor(healing.base*.5));break}}}assert.ok(healing);
 const j=C.jobs[0],id=C.characters.findIndex(c=>!c.disabled&&j.specialties.includes(c.combatRole));s.levels[id]=3;s.team=[null,null,null];const now=when('jobrush'),rewards=g.jobRewards(s,j,id,now);assert.equal(rewards.coins,Math.ceil(g.jobInfo(s,j).rewards.coins*1.35*2));g.assign(s,j,id,now);const coin=s.coins;g.collect(s,j,now+86400000);assert.equal(s.coins,coin+rewards.coins);
});
test('training festival boosts only story reward XP and precision event raises critical chance instead of normal damage',()=>{
 const now=when('trainingfestival'),s=g.initial(),st=C.stages[0],reward=g.battleRewards(s,0,[19],now),mult=E.has('rewards3',now)?3:E.has('rewards',now)?2:1;assert.equal(reward.xp,Math.round(st.xp*mult*1.5));
 function hit(bonus){const f=fixture();f.enemies.forEach(e=>{e.hp=10000;e.maxHp=10000});K.cast(f,'slash',1.2,{attack:()=>100,maxHp:()=>10000,criticalBonus:bonus,random:()=>.15});for(let t=100;t<=700;t+=100)K.advance(f,t,{attack:()=>100,maxHp:()=>10000,criticalBonus:bonus});return 10000-f.enemies[1].hp}assert.equal(hit(.1),hit(0)*2);
});
