const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js"),E=require("../dist/live-events.js"),g=require("../dist/game.js");
const epoch=c.liveEventSettings.epoch;
const when=require("./helpers/event-time.cjs")(c,E);
test("events overlap, expire on exact boundaries, and rates normalize",()=>{
 const research=E.current(when("research")).find(e=>e.id==="research");
 assert.equal(E.current(research.end).some(e=>e.key===research.key),false);
 for(const minutes of [0,60,120,180]){
  const rates=E.rates(c.banners.find(b=>b.id==="music"),epoch+minutes*60000);
  assert.ok(Math.abs(Object.values(rates).reduce((a,b)=>a+b)-100)<1e-9);
 }
 const normal=c.banners[1].rates;
 const lucky=E.rates(c.banners[1],when("luck2"));
 assert.ok(lucky.secret>normal.secret);
});
test("research changes material requirements and actual spend",()=>{
 const s=g.initial();s.levels[19]=3;
 const sale=g.upgradeCost(s,19,when("research")),normal=g.upgradeCost(s,19,when("research",false));
 assert.equal(sale.materials,3);assert.equal(normal.materials,6);
 const before=s.materials;g.upgrade(s,19,when("research"));assert.equal(s.materials,before-3);
});
test("ticket rebate is bounded and excludes gold tickets",()=>{
 const s=g.initial(),b=c.banners[1],now=when("refund");s.tickets=100;
 for(let i=0;i<30;i++)g.drawCharacter(s,b,()=>.5,now);
 assert.equal(s.tickets,73);
 s.goldTickets=1;const result=g.drawCharacter(s,b,()=>.5,now,true);
 assert.equal(c.characters[result.i].rarity,"secret");assert.equal(s.goldTickets,0);assert.equal(s.tickets,73);
 const noSecrets={...c.banners[0],secretIds:[]};s.goldTickets=1;
 assert.throws(()=>g.drawCharacter(s,noSecrets,()=>0,now,true));assert.equal(s.goldTickets,1);
});
test("mutations persist on duplicates and daily reset uses Japan midnight",()=>{
 const s=g.initial(),b=c.banners[1],now=epoch+20*60000;
 const r=g.drawCharacter(s,b,()=>0,now);
 assert.equal(s.mutations[c.characters[r.i].id].star,true);
 assert.equal(E.dailyKey(Date.UTC(2026,0,1,14,59)),"2026-01-01");
 assert.equal(E.dailyKey(Date.UTC(2026,0,1,15,0)),"2026-01-02");
 s.daily.date="2000-01-01";s.daily.claims.login=true;
 E.normalize(s);assert.deepEqual(s.daily.claims,{});
});
