const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js');
test('recommendation picks most guaranteed materials per purchase among displayed in-stock offers including packs',()=>{
 const s=g.initial();s.coins=0;
 for(let i=0;i<100;i++){const now=i*C.shopRotation.refreshMs,offers=g.shopOffers(now),candidates=offers.filter(o=>(o.rewards?.materials||(o.item==='materials'?o.amount:0))>0);const chosen=g.materialRecommendation(s,now);if(!candidates.length){assert.equal(chosen,null);continue}const max=Math.max(...candidates.map(o=>o.rewards?.materials||o.amount));assert.equal(chosen.materialAmount,max);assert.ok(offers.some(o=>o.id===chosen.id));assert.equal(chosen.currentPrice,chosen.sale??chosen.base);s.shopStock={cycle:chosen.cycle,counts:{[chosen.id]:chosen.limit}};const next=g.materialRecommendation(s,now);assert.notEqual(next?.id,chosen.id);s.shopStock=null;}
});
test('direct recommendation purchase uses the shared price, inventory and balance checks without mutation on failure',()=>{
 const s=g.initial(),now=0,offer=g.materialRecommendation(s,now);assert.ok(offer);s.coins=1e8;const before=s.materials;g.exchange(s,offer,offer.currentPrice,now);assert.equal(s.materials,before+offer.materialAmount);const raw=JSON.stringify(s);assert.throws(()=>g.exchange(s,offer,offer.currentPrice+1,now));assert.equal(JSON.stringify(s),raw);assert.throws(()=>g.exchange(s,offer,offer.currentPrice,now+C.shopRotation.refreshMs));assert.equal(JSON.stringify(s),raw);s.coins=0;const zero=JSON.stringify(s);assert.throws(()=>g.exchange(s,offer,offer.currentPrice,now));assert.equal(JSON.stringify(s),zero);
});
