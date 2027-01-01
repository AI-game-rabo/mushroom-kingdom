const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../dist/config.js');require('../dist/live-events.js');const K=require('../dist/combat-engine.js'),g=require('../dist/game.js');
test('enemy animations finish one by one, impact once, and break undersized barriers',()=>{
 const id=19,f={index:0,round:0,team:[id,null,null],life:{[id]:10000},uid:'sequence'};K.beginRound(f,0);const ctx={attack:()=>1,maxHp:()=>10000};K.cast(f,'circle');let now=0,previous=null,order=[],hits=new Set(),starts=new Map();
 for(;now<12000&&f.turnNumber<2;now+=100){K.advance(f,now,ctx);if(f.phase==='enemy'&&!order.length)f.shields[id]=1;const a=f.enemyActing;if(a&&a.id!==previous){if(previous!==null)assert.ok(f.clock-starts.get(previous)>=1500);order.push(a.index);starts.set(a.id,f.clock);previous=a.id}if(f.enemyEffect)hits.add(f.enemyEffect.id)}
 assert.deepEqual(order,[0,1,2]);assert.equal(hits.size,3);assert.equal(f.phase,'player');assert.equal(f.shields[id],0);assert.ok(f.life[id]<10000);
});
test('facility upgrades preserve dispatched rewards and improve the following dispatch',()=>{
 const s=g.initial(),j=C.jobs[0],id=C.characters.findIndex(c=>!c.disabled&&j.specialties.includes(c.combatRole));s.levels[id]=3;s.team=[null,null,null];s.coins=1e8;s.materials=1e8;g.assign(s,j,id,0);const before=structuredClone(s.jobs[j.id]);g.upgradeJob(s,j);assert.deepEqual(s.jobs[j.id],before);g.collect(s,j,before.end);assert.throws(()=>g.collect(s,j,before.end));g.assign(s,j,id,before.end);assert.ok(s.jobs[j.id].seconds<before.seconds);assert.deepEqual(s.jobs[j.id].rewards,g.jobRewards(s,j,id,before.end));assert.ok(g.jobInfo(s,j).coins>j.coins);const poor=g.initial();poor.coins=0;poor.materials=0;assert.throws(()=>g.upgradeJob(poor,j));assert.equal(g.jobInfo(poor,j).level,1);
});
test('all enemy sprites have static posters and compact controls contain no persistent prose',()=>{
 const map=fs.readFileSync('dist/asset-map.js','utf8');for(let i=1;i<=9;i++)assert.ok(fs.existsSync('dist/art/posters/enemies-enemy'+i+'.webp'));assert.match(map,/GAME_ASSET_POSTERS/);const ui=fs.readFileSync('dist/game.js','utf8');assert.match(ui,/相手のターン/);assert.match(ui,/draw-hint-seen/);assert.doesNotMatch(ui,/敵をタップで狙い、ここに魔法を描く/);assert.match(ui,/createAttackImageURL/);
});
