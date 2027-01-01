const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js");const E=require("../dist/live-events.js");const g=require("../dist/game.js");
const price=o=>o.sale??o.base;
function findOffer(id){
 for(let cycle=0;cycle<30;cycle++){
  const now=cycle*c.shopRotation.refreshMs;
  const offer=g.shopOffers(now).find(o=>o.id===id);
  if(offer)return {offer,now};
 }
 throw Error("Missing offer "+id);
}
test("34 product types include sixteen packs and exactly six display slots with rotating sales",()=>{
 assert.equal(c.shopCatalog.length,34);assert.equal(c.shopCatalog.filter(o=>o.pack).length,16);
 const seen=new Set();let previous;
 for(let cycle=0;cycle<240;cycle++){
  const offers=g.shopOffers(cycle*c.shopRotation.refreshMs);
  assert.equal(offers.length,6);assert.equal(new Set(offers.map(o=>o.id)).size,6);
  assert.equal(offers.filter(o=>o.sale!==undefined).length,offers.filter((o,i)=>E.has("packfestival",cycle*c.shopRotation.refreshMs)||i===(cycle*5+1)%6||i===(cycle*5+3)%6||(E.has("herbmarket",cycle*c.shopRotation.refreshMs)&&o.rewards?.potions)).length);
  const saleIds=offers.filter(o=>o.sale!==undefined).map(o=>o.id).join(",");
  if(previous&&!E.has("packfestival",cycle*c.shopRotation.refreshMs))assert.notEqual(saleIds,previous);previous=saleIds;
  offers.forEach(o=>seen.add(o.id));
 }
 assert.ok(seen.size>=34);
});
test("rotating pack grants all items and expired quotes never spend coins",()=>{
 const s=g.initial(0);s.coins=100000;
 const {offer,now}=findOffer("growth-pack");
 const before=s.materials;g.exchange(s,offer,price(offer),now);
 assert.equal(s.materials,before+offer.rewards.materials);
 const balance=s.coins;assert.throws(()=>g.exchange(s,offer,price(offer),now+c.shopRotation.refreshMs));
 assert.equal(s.coins,balance);
});
test("stock limits persist and refill on the next appearance",()=>{
 const s=g.initial(0);s.coins=100000;
 const {offer,now}=findOffer("experience");
 for(let n=0;n<offer.limit;n++)g.exchange(s,offer,price(offer),now);
 const restored=JSON.parse(JSON.stringify(s)),balance=restored.coins;
 assert.equal(restored.xp,1500);assert.ok(g.playerLevel(restored)>=5);
 assert.throws(()=>g.exchange(restored,offer,price(offer),now));assert.equal(restored.coins,balance);
 let next;
 for(let n=1;n<240&&!next;n++)next=g.shopOffers(now+n*c.shopRotation.refreshMs).find(o=>o.id===offer.id);
 assert.equal(g.stockRemaining(restored,next),next.limit);
});
test("secret pack respects balance and exclusive music pool",()=>{
 const s=g.initial(0),{offer,now}=findOffer("secret-pack");
 assert.throws(()=>g.exchange(s,offer,price(offer),now));
 s.coins=price(offer);const index=g.exchange(s,offer,price(offer),now,()=>0);
 assert.equal(s.coins,0);assert.equal(s.levels[index],1);
 assert.ok(c.banners.find(b=>b.id==="music").secretIds.includes(c.characters[index].id));
 assert.equal(g.stockRemaining(s,offer),0);
});
test("8-minute refresh and combatant names remain valid",()=>{
 assert.equal(c.shopRotation.refreshMs,480000);
 assert.notEqual(g.shopOffers(479999)[0].cycle,g.shopOffers(480000)[0].cycle);
 const roster=c.characters.filter(v=>["rare","legendary"].includes(v.rarity)&&v.id!=="new33"&&!v.id.startsWith("fuse-")&&!v.id.startsWith("advent-"));
 assert.equal(roster.length,40);assert.equal(new Set(roster.map(v=>v.name)).size,40);
 assert.equal(new Set(c.enemies.map(e=>e.name)).size,9);
});

test("featured and revival packs grant exactly the displayed secret and resources",()=>{
 for(const id of ["featured-secret-pack","newyear-revival-pack","candy-dragon-revival-pack"]){
  const {offer,now}=findOffer(id),s=g.initial(0);s.coins=5e6;
  const i=c.characters.findIndex(ch=>ch.id===offer.featured);
  assert.ok(i>=0&&c.characters[i].rarity==="secret");
  const materials=s.materials,coins=s.coins;
  assert.equal(g.exchange(s,offer,price(offer),now,()=>.99),i);
  assert.equal(s.levels[i],1);
  assert.equal(s.materials,materials+offer.rewards.materials);
  assert.equal(s.coins,coins-price(offer)+offer.rewards.coins);
  assert.throws(()=>g.exchange(s,offer,price(offer),now));
 }
});

test("event block packs stock the matching event rewards",()=>{
 const {offer,now}=findOffer("event-block-duo"),s=g.initial(0);s.coins=5e6;
 g.exchange(s,offer,price(offer),now);
 const L=globalThis.MushroomLucky;
 for(const type of ["candy","rainbowdragon"]){
  const block=s.luckyBlocks.find(b=>b.mutation===type);
  assert.equal(block.count,1);
  const opened=L.openBlock(s,block.uid,()=>0,now);
  assert.ok(c.banners.find(b=>b.id===type).secretIds.includes(c.characters[opened.i].id));
 }
});

test("rare 50% and 70% discounts are stable and use the displayed coin price",()=>{
 const found=new Map();
 for(let cycle=0;cycle<300&&found.size<2;cycle++){
  const now=cycle*c.shopRotation.refreshMs;
  for(const offer of g.shopOffers(now)){
   if(![50,70].includes(offer.discount))continue;
   if(offer.discount===50&&E.has("herbmarket",now)&&offer.rewards?.potions)continue;
   found.set(offer.discount,{offer,now});
  }
 }
 assert.equal(found.size,2);
 for(const [discount,{offer,now}] of found){
  assert.deepEqual(g.shopOffers(now).find(o=>o.id===offer.id),offer);
  assert.equal(offer.sale,Math.floor(offer.base*(100-discount)/100));
  const s=g.initial();s.coins=1e7;
  assert.throws(()=>g.exchange(s,offer,offer.base,now));
  g.exchange(s,offer,offer.sale,now);
  assert.equal(s.coins,1e7-offer.sale+(offer.rewards?.coins||0));
 }
});
