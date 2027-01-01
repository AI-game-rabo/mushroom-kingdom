const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js');
test('independent event stages use specified story stats and rewards',()=>{
 assert.equal(C.eventStages.length,13);
 assert.deepEqual(C.eventStages.slice(0,7).map(e=>e.index),[14,21,289,51,29,43,74]);
 for(const e of C.eventStages.slice(0,7)){const rewards=g.eventStageRewards(e);assert.equal(rewards[e.reward],e.amount??C.stages[e.index][e.reward]*e.multiplier)}
});
test('random stage lineup persists through reload, expires and has at most three stages',()=>{
 let variations=new Set();
 for(let n=0;n<200;n++){
  const now=C.liveEventSettings.epoch+n*C.eventStageSettings.refreshMs;
  const list=E.stageCurrent(now);assert.ok(list.length>=1&&list.length<=3);
  assert.deepEqual(list,E.stageCurrent(now+1000));assert.ok(list.every(e=>e.end>now));
  assert.ok(E.stageCurrent(list[0].end).every(e=>e.key!==list[0].key));
  variations.add(list.map(e=>e.id).join(','));
 }
 assert.ok(variations.size>10);
});
test('Japan lunch cap is six at 11:00 through 13:59 and four otherwise; luck is rare',()=>{
 for(const [hour,cap]of [[1,4],[2,6],[4,6],[5,4]]){
  const now=Date.UTC(2026,0,1,hour);
  const limited=E.rainbowWindow(now)||E.candyWindow(now)||E.summonWindow("orange",now);
  assert.equal(E.eventLimit(now),cap+Number(!!limited));
 }
 let luck=0,total=0;
 for(let n=0;n<30*24*12;n++){
  const now=C.liveEventSettings.epoch+n*300000,list=E.current(now);
  assert.ok(list.length<=E.eventLimit(now));luck+=list.filter(e=>e.luck).length;total+=list.length;
 }
 assert.ok(luck>0);assert.ok(luck/total<.08);
});
