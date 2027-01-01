const test=require('node:test'),assert=require('node:assert/strict');
require('../dist/config.js');require('../dist/live-events.js');const g=require('../dist/game.js');
test('twenty changing operations save once; battle ticks wait for checkpoints',()=>{
 const data=new Map();let writes=0;global.localStorage={getItem:k=>data.get(k),setItem(k,v){writes++;data.set(k,v)}};
 g.write(g.initial());assert.equal(writes,1);
 for(let i=0;i<19;i++){const s=g.read();s.coins++;g.queueSave(s)}
 assert.equal(writes,1);const live=g.read();live.coins++;g.queueSave(live);assert.equal(writes,2);
 for(let i=0;i<100;i++){const s=g.read();s.combat={turn:i};g.queueSave(s,false,false)}
 assert.equal(writes,2);assert.equal(g.read().combat.turn,99);
 g.flushPending();assert.equal(writes,3);assert.equal(g.flushPending(),false);assert.equal(writes,3);
});
test('failed save keeps pending progress for retry',()=>{
 const data=new Map();let fail=false;global.localStorage={getItem:k=>data.get(k),setItem(k,v){if(fail)throw Error('full');data.set(k,v)}};
 g.write(g.initial());const s=g.read();s.coins+=123;g.queueSave(s);fail=true;
 assert.throws(()=>g.flushPending(),/full/);assert.equal(g.read().coins,s.coins);
 fail=false;assert.equal(g.flushPending(),true);
});
test('login guidance uses the saved fight, completed fuse, and ready job',()=>{
 const config=require('../dist/config.js'),game=require('../dist/game.js');
 const now=5000,s=game.initial(now);
 s.combat={index:0,team:[19,null,null],phase:'player'};
 assert.equal(game.resumeSuggestion(s,now).title,'討伐の続きへ');
 s.combat=null;
 s.festival.spore={endsAt:now};
 assert.equal(game.resumeSuggestion(s,now).route,'team');
 delete s.festival.spore;
 s.jobs[config.jobs[1].id]={end:now};
 assert.equal(game.resumeSuggestion(s,now).index,1);
});
