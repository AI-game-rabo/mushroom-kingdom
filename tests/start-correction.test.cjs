const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js');require('../dist/live-events.js');const g=require('../dist/game.js');
test('new games begin with exactly ten tickets at stage 1-1',()=>{
 const s=g.initial();assert.equal(s.tickets,10);assert.equal(C.stages[s.stage-1].label,'1-1');
});
test('existing progress corrects once and preserves other possessions',()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const old=g.initial();delete old.startCorrectionVersion;
 Object.assign(old,{tickets:65,stage:33,completed:true,idle:true,combat:{hp:999},result:{coins:100},coins:98765});old.levels[19]=12;
 const raw=JSON.stringify(old);data.set(C.saveKey,raw);
 let s=g.read();assert.equal(s.tickets,10);assert.equal(s.stage,1);assert.equal(s.combat,null);assert.equal(s.result,null);assert.equal(s.idle,false);assert.equal(s.completed,false);
 assert.equal(s.coins,98765);assert.equal(s.levels[19],12);assert.equal(data.get(C.saveKey+'-before-start-correction'),raw);
 s.tickets=7;s.stage=2;g.write(s);
 global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 s=g.read();assert.equal(s.tickets,7);assert.equal(s.stage,2);
});
