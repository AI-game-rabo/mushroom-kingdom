const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js');require('../dist/live-events.js');const K=require('../dist/combat-engine.js');
test('HP and attack grow 1.5x every five stages, retaining the previous baseline and boundary boost',()=>{
 for(let i=0;i<C.stages.length;i++){const hp=Math.ceil(900*Math.pow(Math.pow(1.5,1/5),i)),atk=Math.ceil(65*Math.pow(Math.pow(1.5,1/5),i));assert.equal(C.stages[i].hp,Math.ceil(.9*Math.ceil(.8*Math.ceil((i<9?hp:Math.ceil(hp*1.5))*1.7))));assert.equal(C.stages[i].atk,Math.ceil(1.1*Math.ceil(.9*Math.ceil((i<9?atk:Math.ceil(atk*1.5))*1.7))));if(i)assert.ok(C.stages[i].hp>C.stages[i-1].hp&&C.stages[i].atk>C.stages[i-1].atk)}
});
test('in-progress enemies upgrade once, preserving HP ratio, defeated enemies and player state',()=>{
 const f={index:9,round:0,team:[19,null,null],life:{19:1000},uid:'balance'};K.beginRound(f,0);f.enemyBalanceVersion=1;delete f.enemyBaseStats;f.enemies.forEach(e=>{e.maxHp=100;e.hp=50;e.atk=10});f.enemies[0].hp=0;const life=f.life[19];K.hydrate(f,100);const max=Math.ceil(100*C.stages[9].hp/Math.ceil(Math.ceil(900*Math.pow(1.028,9))*3.5));assert.equal(f.enemies[1].maxHp,max);assert.equal(f.enemies[1].hp,Math.round(max/2));assert.equal(f.enemies[1].atk,Math.ceil(10*C.stages[9].atk/Math.ceil(Math.ceil(65*Math.pow(1.026,9))*3.5)));assert.equal(f.enemies[0].hp,0);assert.equal(f.life[19],life);K.hydrate(f,200);assert.equal(f.enemies[1].maxHp,max);assert.equal(f.enemies[1].hp,Math.round(max/2));
});

test('five-stage HP and attack ratios are approximately 1.5 outside the boundary bonus',()=>{
 for(let i=0;i<395;i++){if(i<9&&i+5>=9)continue;for(const stat of ['hp','atk'])assert.ok(Math.abs(C.stages[i+5][stat]/C.stages[i][stat]-1.5)<.025)}
});

test('HP-only reduction leaves saved enemy attack and player HP unchanged',()=>{
 const f={index:20,round:0,team:[19,null,null],life:{19:1000},uid:'hp-only'};K.beginRound(f,0);f.enemyBalanceVersion=7;f.enemyBaseStats.hp/=.8;for(const e of f.enemies){e.maxHp=Math.round(e.maxHp/.8);e.hp=Math.round(e.maxHp*.6)}const old=structuredClone(f);K.hydrate(f,100);f.enemies.forEach((e,i)=>{assert.ok(e.maxHp<old.enemies[i].maxHp*.81);assert.equal(e.atk,old.enemies[i].atk);assert.ok(Math.abs(e.hp/e.maxHp-.6)<.01)});assert.equal(f.life[19],1000);
});

test('latest story reduction lowers HP and attack once while preserving player HP',()=>{
 const f={index:15,round:0,team:[19,null,null],life:{19:1000},uid:'soften'};K.beginRound(f,0);f.enemyBalanceVersion=8;f.enemyBaseStats.hp/=.9;f.enemyBaseStats.atk/=.9;for(const e of f.enemies){e.maxHp=Math.round(e.maxHp/.9);e.hp=Math.round(e.maxHp*.5);e.atk=Math.round(e.atk/.9)}const before=structuredClone(f);K.hydrate(f,100);f.enemies.forEach((e,i)=>{assert.ok(e.maxHp<before.enemies[i].maxHp);assert.ok(e.atk<before.enemies[i].atk);assert.ok(Math.abs(e.hp/e.maxHp-.5)<.01)});const unchanged=JSON.stringify(f.enemies);K.hydrate(f,200);assert.equal(JSON.stringify(f.enemies),unchanged);assert.equal(f.life[19],1000);
});
test('attack adjustment increases saved attack only and keeps HP unchanged',()=>{
 const f={index:15,round:0,team:[19,null,null],life:{19:1000},uid:'attack-only'};K.beginRound(f,0);f.enemyBalanceVersion=9;f.enemyBaseStats.atk/=1.1;for(const e of f.enemies)e.atk=Math.round(e.atk/1.1);const before=structuredClone(f);K.hydrate(f,100);f.enemies.forEach((e,i)=>{assert.equal(e.maxHp,before.enemies[i].maxHp);assert.equal(e.hp,before.enemies[i].hp);assert.equal(e.atk,Math.ceil(before.enemies[i].atk*1.1))});
});
