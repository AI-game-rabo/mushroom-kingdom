const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js"),E=require("../dist/live-events.js"),g=require("../dist/game.js");
const noBlocks=value=>{let n=0;return ()=>++n%6===0?.999:value};
const minute=n=>c.liveEventSettings.epoch+n*60000;
const when=require("./helpers/event-time.cjs")(c,E);
test("ten pulls charge ten tickets and apply all collection and duplicate changes",()=>{
 let now=when("legendary",false);for(let n=0;n<8640&&(E.has("legendary",now)||E.has("refund",now));n++)now+=300000;assert.equal(E.has("legendary",now),false);assert.equal(E.has("refund",now),false);
 const s=g.initial(),b=c.banners[0],result=g.drawTen(s,b,noBlocks(0),now);
 assert.equal(result.results.length,10);assert.equal(result.batch,true);assert.equal(result.guaranteed,false);
 assert.equal(s.tickets,c.initial.tickets-10*b.cost);assert.equal(s.pulls[b.id],10);assert.equal(s.daily.pulls,10);
 assert.equal(result.results.filter(r=>r.dupe).length,9);
 assert.equal(s.materials,c.initial.materials+9*c.duplicateMaterials);
});
test("insufficient tickets and mid-batch failures cannot charge partial costs",()=>{
 const b=c.banners[0],s=g.initial();s.tickets=9;const before=JSON.stringify(s);
 assert.throws(()=>g.drawTen(s,b,noBlocks(0),when("legendary",false)));assert.equal(JSON.stringify(s),before);
 s.tickets=20;const snapshot=JSON.stringify(s);let calls=0;
 assert.throws(()=>g.drawTen(s,b,()=>{if(++calls===13)throw Error("Random failure");return 0},when("legendary",false)));
 assert.equal(JSON.stringify(s),snapshot);
});
test("legendary event reserves the tenth slot and preserves secrets in the first nine",()=>{
 const b=c.banners[0],s=g.initial();
 const result=g.drawTen(s,b,()=>.999,when("legendary"));
 assert.equal(result.guaranteed,true);assert.equal(c.characters[result.results[9].i].rarity,"legendary");
 for(const item of result.results.slice(0,9))assert.ok(b.secretIds.includes(c.characters[item.i].id));
 const outside=g.initial(),normal=g.drawTen(outside,b,noBlocks(0),when("legendary",false));
 assert.equal(normal.guaranteed,false);assert.ok(normal.results.every(r=>c.characters[r.i].rarity==="common"));
});
test("ten-pull refund honors the same occurrence cap as singles",()=>{
 const s=g.initial(),b=c.banners[0];s.tickets=100;
 for(let i=0;i<3;i++)g.drawTen(s,b,()=>.5,when("refund"));
 assert.equal(s.tickets,73);
});
test("base rarity increases are modest and probabilities total 100",()=>{
 for(const b of c.banners.filter(b=>!b.lucky)){
  assert.equal(b.rates.legendary,2.5);assert.equal(b.rates.secret,b.id==="newyear"?.3:b.id==="orange"?.25:1.5);
  assert.ok(Math.abs(Object.values(b.rates).reduce((a,v)=>a+v,0)-100)<1e-9);
 }
});
test("XP correction resets once, backs up the old save, and never invents XP for slots",()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const s=g.initial();delete s.xpResetVersion;s.xp=33640;s.levelRewarded=30;
 s.team=[19,8,9,10,11,12];s.coins=117190;s.materials=653;
 const original=JSON.stringify(s);data.set(c.saveKey,original);
 const corrected=g.read();
 assert.equal(corrected.xp,0);assert.equal(g.playerLevel(corrected),1);
 assert.equal(corrected.coins,117190);assert.equal(corrected.materials,653);
 assert.equal(data.get(c.saveKey+"-before-xp-correction"),original);
 corrected.xp=200;g.write(corrected);assert.equal(g.read().xp,200);
 const next=g.read();next.slotMigration=false;next.team=[19,8,9,10,11,12];g.write(next);
 assert.equal(g.read().xp,200);
});
