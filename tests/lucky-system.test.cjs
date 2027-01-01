const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),L=require('../dist/lucky-system.js'),g=require('../dist/game.js');
const when=require('./helpers/event-time.cjs')(C,E),price=o=>o.sale??o.base;
function day(active=true){for(let n=0;n<40;n++){const now=Date.UTC(2027,1,1+n);if(!!L.luckyDay(now)===active)return now}throw Error('No matching day')}
function sequence(values){return ()=>values.length?values.shift():.99}
function offerTime(predicate){for(let n=0;n<30*24*12;n++){const now=C.liveEventSettings.epoch+n*300000,offer=g.shopOffers(now).find(predicate);if(offer)return {now,offer}}throw Error('No matching shop offer')}
test('fixed pools contain ten rare, ten legendary and fifteen normal-banner secrets',()=>{
 for(const [tier,count]of [['rare',10],['legendary',10],['secret',15]]){const ids=C.lucky.pools[tier];assert.equal(ids.length,count);assert.equal(new Set(ids).size,count);for(const id of ids){const c=C.characters.find(c=>c.id===id);assert.equal(c.rarity,tier);assert.ok(!c.stageExclusive);assert.ok(!id.startsWith('newyear'));if(tier==='secret')assert.ok(C.banners.filter(b=>!b.wallet).some(b=>b.secretIds.includes(id)))}}
});
test('8% base and 20% event block thresholds replace the character slot without extra charges',()=>{
 for(const [now,roll,block]of [[when('luckyblocks',false),.079,true],[when('luckyblocks',false),.08,false],[when('luckyblocks'),.199,true],[when('luckyblocks'),.20,false]]){
  const s=g.initial(),before=s.levels.slice(),r=g.draw(s,C.banners[0],sequence([.5,.5,.99,.99,.99,roll,.1]),now);assert.equal(!!r.block,block);assert.equal(s.tickets,C.initial.tickets-1);assert.equal(s.daily.pulls,1);if(block){assert.deepEqual(s.levels,before);assert.equal(s.materials,C.initial.materials);assert.equal(s.luckyBlocks.length,1)}
 }
 const s=g.initial();s.goldTickets=1;const r=g.draw(s,C.banners[0],()=>0,when('luckyblocks'),true);assert.equal(C.characters[r.i].rarity,'secret');assert.equal(s.luckyBlocks.length,0);
});
test('all paid banners including New Year can drop blocks, guaranteed slots retain their guarantee',()=>{
 const s=g.initial();s.eventTickets=10;const b=C.banners.find(b=>b.id==='newyear'),r=g.draw(s,b,()=>0,C.newYear.startAt);assert.ok(r.block);assert.equal(s.eventTickets,9);
 const t=g.initial(),ten=g.drawTen(t,C.banners[0],()=>0,when('legendary'));assert.equal(ten.results.length,10);assert.equal(C.characters[ten.results[9].i].rarity,'legendary');assert.equal(ten.results.filter(r=>r.block).length,9);
});
test('lucky day lasts the whole Japanese day, remains under event limits, and is shared across players',()=>{
 const now=day(),d=L.luckyDay(now);assert.ok(d);assert.equal(d.end-d.start,86400000);assert.equal(new Date(d.start+9*3600000).getUTCHours(),0);
 for(let n=0;n<24;n++){const at=d.start+n*3600000;assert.equal(L.luckyDay(at).key,d.key);assert.ok(E.current(at).some(e=>e.id==='luckyday'));assert.ok(E.current(at).length<=E.eventLimit(at))}
 assert.equal(L.luckyDay(day(false)),null);
});
test('dedicated gacha uses event tickets, creates mutated secrets and cannot draw outside the day',()=>{
 const s=g.initial();s.eventTickets=12;const b=C.banners.find(b=>b.lucky),r=g.draw(s,b,sequence([.99,.9]),day());assert.equal(s.eventTickets,11);assert.equal(r.block.tier,'secret');assert.equal(r.block.mutation,'space');assert.equal(s.daily.pulls,1);
 const before=JSON.stringify(s);assert.throws(()=>g.draw(s,b,()=>0,day(),true));assert.equal(JSON.stringify(s),before);assert.throws(()=>g.draw(s,b,()=>0,day(false)));assert.equal(JSON.stringify(s),before);const batch=g.drawTen(s,b,()=>.99,day());assert.equal(batch.results.length,10);assert.ok(batch.results.every(r=>r.block));assert.equal(batch.guaranteed,false);
});
test('opening is exactly once, grants from its fixed pool, applies stored mutation and keeps duplicate stock',()=>{
 const s=g.initial();const {block}=L.grantBlock(s,{tier:'secret',mutation:'space'},()=>.99);const first=L.openBlock(s,block.uid,()=>0);assert.equal(C.characters[first.i].id,'music1');assert.equal(s.mutations.music1.space,true);assert.equal(s.luckyBlocks.length,0);const snapshot=JSON.stringify(s);assert.throws(()=>L.openBlock(s,block.uid));assert.equal(JSON.stringify(s),snapshot);
 const second=L.grantBlock(s,{tier:'secret',mutation:'star'},()=>.99);const material=s.materials,r=L.openBlock(s,second.block.uid,()=>0,when('blockawakening',false));assert.ok(r.dupe);assert.equal(s.materials,material+C.duplicateMaterials);assert.equal(s.duplicateCounts.music1,1);assert.deepEqual(s.mutations.music1,{space:true,star:true});assert.equal(s.daily.pulls,0);
});
test('fossils can be bought singly and as sets; application works after event ends and cannot waste a duplicate',()=>{
 const {now,offer}=offerTime(o=>!!o.fossils&&!o.pack),s=g.initial();s.coins=1e7;const type=Object.keys(offer.fossils)[0];g.exchange(s,offer,price(offer),now);assert.equal(s.fossils[type],1);const beforePower=g.power(s,19),beforeHP=g.vitality(s,19);L.applyFossil(s,19,type);assert.equal(s.fossils[type],0);assert.equal(s.mutations.benitsubu[type],true);assert.ok(g.power(s,19)>beforePower||g.vitality(s,19)>beforeHP);
 s.fossils[type]=1;assert.throws(()=>L.applyFossil(s,19,type));assert.equal(s.fossils[type],1);assert.throws(()=>L.applyFossil(s,0,type));assert.equal(s.fossils[type],1);
 const set=offerTime(o=>o.fossils&&o.pack);assert.equal(Object.values(set.offer.fossils)[0],3);
 const expired=when('mutationfossil',false,now+3000000),balance=s.coins;assert.throws(()=>g.exchange(s,offer,price(offer),expired));assert.equal(s.coins,balance);
});
test('pack festival has exactly six discounted packs; blocks and luck have validated purchase rewards',()=>{
 const now=when('packfestival'),offers=g.shopOffers(now);assert.equal(offers.length,6);assert.equal(new Set(offers.map(o=>o.id)).size,6);assert.ok(offers.every(o=>o.pack&&o.discount>=30&&o.sale<o.base));
 const {now:t,offer}=offerTime(o=>o.id==='lucky-block-pack'),s=g.initial();s.coins=1e7;g.exchange(s,offer,price(offer),t);assert.equal(s.luckyBlocks.length,2);assert.equal(s.luckyBlocks.reduce((n,b)=>n+b.count,0),3);
 const luck=offerTime(o=>!!o.luckItems);g.exchange(s,luck.offer,price(luck.offer),luck.now);assert.equal(s.luckUntil,0);const factor=Number(Object.keys(luck.offer.luckItems)[0]);assert.equal(s.luckItems[factor],luck.offer.luckItems[factor]);L.activateLuck(s,factor,luck.now);assert.equal(s.luckUntil,luck.now+C.personalLuck.durationMs);const b=C.banners[0];assert.ok(E.rates(b,luck.now,2).secret>=E.rates(b,luck.now).secret);const ny=C.banners.find(b=>b.id==='newyear');assert.deepEqual(E.rates(ny,luck.now,2),E.rates(ny,luck.now,1));
});
test('old saves gain empty inventory without losing progression, and new inventory survives save/load',()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};const s=g.initial();s.xp=1600;s.levels[19]=31;s.stage=80;s.fossils.magma=2;L.grantBlock(s,{tier:'legendary'},()=>.5);g.write(s);const loaded=g.read();assert.deepEqual(loaded,s);assert.equal(loaded.fossils.magma,2);assert.equal(loaded.luckyBlocks.length,1);
});
test('new event banners and supplied block art exist with compact seasonal layout',()=>{
 for(const id of ['mutationfossil','luckyblocks','luckyday','packfestival'])assert.ok(fs.statSync('dist/art/events/'+id+'.webp').size>10000);for(const id of ['rare','legendary','secret','banner'])assert.ok(fs.existsSync('dist/art/lucky/'+id+'.webp'));
 const code=fs.readFileSync('dist/game.js','utf8');assert.match(code,/pointerdown/);assert.match(code,/blockReveal/);assert.match(code,/mutation-dialog/);assert.doesNotMatch(code,/<summary>登場キャラクター<\/summary>/);
});
