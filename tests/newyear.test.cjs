const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js');
const event=C.newYear,banner=C.banners.find(b=>b.id==='newyear'),when=require('./helpers/event-time.cjs')(C,E);
test('Japan event window is exact and charges only event tickets',()=>{
 assert.equal(event.startAt,Date.parse('2026-12-28T16:00:00+09:00'));assert.equal(event.endAt,Date.parse('2027-01-25T16:00:00+09:00'));
 assert.equal(E.newYearActive(event.startAt-1),false);assert.equal(E.newYearActive(event.startAt),true);assert.equal(E.newYearActive(event.endAt-1),true);assert.equal(E.newYearActive(event.endAt),false);
 const s=g.initial();s.tickets=100;s.goldTickets=100;assert.throws(()=>g.draw(s,banner,()=>0,event.startAt));
 s.eventTickets=10;const snapshot=JSON.stringify(s);
 assert.throws(()=>g.draw(s,banner,()=>0,event.startAt-1));assert.throws(()=>g.draw(s,banner,()=>0,event.endAt));assert.equal(JSON.stringify(s),snapshot);
 const result=g.draw(s,banner,()=>.9999,event.endAt-1);assert.equal(s.eventTickets,9);assert.equal(s.tickets,100);assert.equal(s.goldTickets,100);assert.ok(banner.secretIds.includes(C.characters[result.i].id));
});
test('twelve exclusive animated secrets are named, preloadable and evolvable; cover is installed',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/asset-map.js','utf8'),ctx);
 assert.equal(banner.secretIds.length,12);assert.ok(fs.existsSync(__dirname+'/../dist/'+banner.cover));
 for(let i=0;i<12;i++){
  const s=g.initial();s.eventTickets=1;const seq=[.9999,(i+.1)/12,.9,.9,.9],r=g.draw(s,banner,()=>seq.shift(),event.startAt);
  const c=C.characters[r.i];assert.equal(c.id,banner.secretIds[i]);assert.ok(C.evolution.requirements[c.id]);assert.ok(ctx.window.GAME_ASSET_HASHES[c.art]);assert.ok(fs.existsSync(__dirname+'/../dist/'+ctx.window.GAME_ASSET_MAP[c.art]));
 }
});
test('luck never raises new year rates and event summons never refund normal tickets',()=>{
 const lucky=when('luck8',true,event.startAt);
 for(const key of Object.keys(banner.rates))assert.ok(Math.abs(E.rates(banner,lucky)[key]-banner.rates[key])<1e-9);
 assert.equal(banner.rates.secret,.3);assert.ok(E.rates(C.banners[0],lucky).secret>C.banners[0].rates.secret);
 const s=g.initial();s.tickets=100;s.eventTickets=10;
 const result=g.drawTen(s,banner,()=>.9999,when('refund',true,event.startAt));
 assert.equal(s.eventTickets,0);assert.equal(s.tickets,100);assert.ok(result.results.every(r=>r.refunded===0));
 const before=JSON.stringify(s);assert.throws(()=>g.drawTen(s,banner,()=>0,event.startAt));assert.equal(JSON.stringify(s),before);
});
test('season shop keeps six slots, sells expensive stock, and rejects expired confirmations',()=>{
 let now=event.startAt;while(E.has("packfestival",now))now+=300000;const offers=g.shopOffers(now),offer=offers.find(o=>o.seasonal);assert.equal(offers.length,6);assert.ok(offer);assert.equal(offer.base,50000);assert.equal(offer.sale,undefined);
 const s=g.initial();s.coins=1000000;for(let i=0;i<3;i++)g.exchange(s,offer,offer.base,now);
 assert.equal(s.eventTickets,3);const before=JSON.stringify(s);assert.throws(()=>g.exchange(s,offer,offer.base,now));assert.equal(JSON.stringify(s),before);
 const fresh=g.shopOffers(event.endAt-1).find(o=>o.seasonal);assert.throws(()=>g.exchange(s,fresh,fresh.base,event.endAt));assert.equal(JSON.stringify(s),before);
 assert.ok(!g.shopOffers(event.startAt-1).some(o=>o.seasonal));assert.ok(!g.shopOffers(event.endAt).some(o=>o.seasonal));
});
test('twenty normal and fifteen event missions are unique; seasonal progress and claims stay within the window',()=>{
 assert.equal(C.missions.length,141);assert.equal(C.newYearMissions.length,15);assert.equal(new Set([...C.missions,...C.newYearMissions].map(m=>m.id)).size,156);
 const s=g.initial();E.recordProgress(s,'wins',event.startAt-1);assert.equal(s.eventProgress[event.id],undefined);
 for(const [metric,count]of [['wins',100],['pulls',100],['upgrades',100]])for(let i=0;i<count;i++)E.recordProgress(s,metric,event.startAt);
 const seasonal=g.allMissions(s,event.startAt).filter(m=>m.id.includes("newyear-2026"));
 for(const mission of seasonal)g.claimMission(s,mission.id,event.startAt);
 const total=C.newYearMissions.reduce((sum,m)=>sum+m.rewards.eventTickets,0);assert.equal(s.eventTickets,total);
 assert.throws(()=>g.claimMission(s,seasonal[0].id,event.startAt));
 assert.equal(g.allMissions(s,event.endAt).filter(m=>m.eventKey===event.id).length,0);
 const other=g.initial();other.eventProgress[event.id]={wins:20,pulls:30,upgrades:40};assert.throws(()=>g.claimMission(other,C.newYearMissions[0].id,event.endAt));assert.equal(other.eventTickets,0);
});

test('gold ticket grants only a new year secret, costs exactly one and respects dates and balance',()=>{
 for(let i=0;i<banner.secretIds.length;i++){
  const s=g.initial();s.goldTickets=1;s.eventTickets=0;const normal=s.tickets,seq=[0,(i+.1)/banner.secretIds.length,.99,.99,.99];
  const result=g.draw(s,banner,()=>seq.shift(),event.startAt,true);
  assert.equal(C.characters[result.i].id,banner.secretIds[i]);assert.equal(s.goldTickets,0);assert.equal(s.eventTickets,0);assert.equal(s.tickets,normal);assert.equal(result.block,undefined);assert.equal(s.pulls.newyear,1);assert.equal(result.refunded,0);
  const raw=JSON.stringify(s);assert.throws(()=>g.draw(s,banner,()=>0,event.startAt,true));assert.equal(JSON.stringify(s),raw);
 }
 for(const now of [event.startAt-1,event.endAt]){const s=g.initial();s.goldTickets=1;const raw=JSON.stringify(s);assert.throws(()=>g.draw(s,banner,()=>0,now,true));assert.equal(JSON.stringify(s),raw)}
});
