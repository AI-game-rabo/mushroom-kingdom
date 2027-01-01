const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),L=require('../dist/lucky-system.js'),X=require('../dist/event-expansion.js'),g=require('../dist/game.js');
const when=require('./helpers/event-time.cjs')(C,E);
function rich(){const s=g.initial();s.coins=1000000;s.materials=10000;return s}
function rejectUnchanged(s,fn){const before=JSON.stringify(s);assert.throws(fn);assert.equal(JSON.stringify(s),before)}
test('fourteen new types have valid art, icons and individual colored signatures',()=>{assert.equal(X.definitions.length,14);assert.deepEqual(X.definitions.reduce((a,e)=>(a[e.category]=(a[e.category]||0)+1,a),{}),{mutation:2,lucky:3,buff:2,reward:2,block:1,fuse:2,advent:1,code:1});for(const e of X.definitions){assert.ok(fs.existsSync('dist/'+e.art));assert.ok(fs.existsSync('dist/'+e.icon));assert.ok(when(e.id));}});
test('fusion consumes surplus only, changes real stats, caps five times and is atomic',()=>{const s=rich(),i=C.characters.findIndex(c=>c.id==='benitsubu'),id=C.characters[i].id,now=when('characterfusion');s.levels[i]=80;s.duplicateCounts[id]=30;const before=g.power(s,i);for(let n=0;n<5;n++)X.fuseCharacter(s,i,now);assert.equal(s.levels[i],80);assert.equal(s.duplicateCounts[id],15);assert.equal(s.festival.fusions[id],5);assert.ok(Math.abs(g.power(s,i)-before*1.2)<2);rejectUnchanged(s,()=>X.fuseCharacter(s,i,now));rejectUnchanged(s,()=>X.fuseCharacter(s,i,when('characterfusion',false)));});
test('block refinement preserves mutated blocks and refuses insufficient stock without partial spending',()=>{const s=rich(),now=when('blockfusion');for(let n=0;n<3;n++)L.grantBlock(s,{tier:'rare'},()=>.99,now);L.grantBlock(s,{tier:'rare',mutation:'star'},()=>.99,now);X.fuseBlocks(s,'rare',now,()=>.99);assert.equal(s.luckyBlocks.find(b=>b.tier==='legendary').count,1);assert.equal(s.luckyBlocks.find(b=>b.mutation==='star').count,1);rejectUnchanged(s,()=>X.fuseBlocks(s,'rare',now));});
test('Advent grants daily loot and one exclusive on every seventh distinct day',()=>{
 const s=rich();
 let time=when('adventvoyage');
 for(let day=1;day<=42;day++){
  const before=X.adventStatus(s,time),reward=X.claimAdvent(s,time);
  assert.equal(before.next,(day-1)%7+1);
  if(day%7===0){
   assert.equal(reward.character,before.character);
   assert.equal(C.characters[reward.character].id,'advent-'+(day/7));
   assert.equal(C.characters[reward.character].rarity,'secret');
   assert.equal(C.characters[reward.character].stageExclusive,true);
   assert.ok(E.owns(s,reward.character));
  }else assert.equal(reward.character,null);
  rejectUnchanged(s,()=>X.claimAdvent(s,time));
  time=when('adventvoyage',true,time+2*86400000);
 }
 assert.equal(s.festival.advent.count,42);
 assert.ok(s.luckyBlocks.some(b=>b.tier==='rare'));
 assert.ok(s.luckyBlocks.some(b=>b.tier==='legendary'));
 assert.ok(s.fossils.star&&s.fossils.magma&&s.fossils.space);
 assert.ok(s.luckItems[2]&&s.luckItems[4]);
});
test('Advent keeps legacy progress and respects a claim already made today',()=>{
 const now=when('adventvoyage'),s=rich();
 s.festival.advent={count:6,lastDate:E.dailyKey(now),complete:false};
 rejectUnchanged(s,()=>X.claimAdvent(s,now));
 const after=when('adventvoyage',true,now+86400000);
 assert.equal(C.characters[X.claimAdvent(s,after).character].id,'advent-1');
 s.festival.advent={count:7,lastDate:E.dailyKey(now),complete:true};
 assert.equal(X.adventStatus(s,now).count,0);
 assert.equal(X.adventStatus(s,now).claimedToday,true);
});

test('codes revalidate current time, prevent duplicates and cap three claims per day',()=>{const s=rich();let now=when('livecodes');const first=X.liveCode(now);X.claimCode(s,first.code.toLowerCase(),now);rejectUnchanged(s,()=>X.claimCode(s,first.code,now));rejectUnchanged(s,()=>X.claimCode(s,first.code,first.end));rejectUnchanged(s,()=>X.claimCode(s,'wrong',now));let claims=1;for(let n=1;n<288&&claims<3;n++){const t=now+n*300000,c=X.liveCode(t);if(c&&E.dailyKey(t)===E.dailyKey(now)&&!s.festival.codeClaims[c.key]){X.claimCode(s,c.code,t);claims++}}assert.equal(claims,3);assert.equal(s.festival.codeDays[E.dailyKey(now)],3);});
test('block awakening grants materials and a mutation without consuming extra blocks',()=>{const s=rich(),now=when('blockawakening'),b=L.grantBlock(s,{tier:'rare'},()=>.99,now).block;const mats=s.materials,r=L.openBlock(s,b.uid,()=>0,now);assert.equal(r.bonusRewards.materials,20);assert.ok(s.materials>=mats+20);assert.ok(Object.values(r.mutation).some(Boolean));assert.equal(s.luckyBlocks.length,0)});
test('growth and resource buffs affect actual costs/rewards while fixed stage enemies remain untouched',()=>{const s=rich(),i=C.characters.findIndex(c=>c.id==='benitsubu');s.levels[i]=20;let now=when('growthhour');const cost=g.upgradeCost(s,i,now);assert.equal(cost.coins,Math.ceil(20*C.upgrade.baseCoins*(E.has('smithfestival',now)?.5:.8)));assert.equal(cost.materials,Math.ceil(20*C.upgrade.baseMaterials*(E.has('research',now)?.5:.8)));now=when('workwind');const job=C.jobs[0],info=g.jobInfo(s,job,now);assert.equal(info.seconds,Math.ceil(job.seconds*.75));for(const id of ['coincomet','materialbounty']){now=when(id);const reward=g.battleRewards(s,0,[i],now);if(id==='coincomet')assert.ok(reward.coins>=C.stages[0].coins*2.5);else assert.ok(reward.materials>=C.stages[0].materials*2)}const b=C.banners.find(b=>b.ignoreLuck);now=when('secretwind');assert.deepEqual(E.rates(b,now,16),b.rates||C.rarityRates)});
test('spore fusion reserves three copies and can be claimed once after one hour',()=>{
 const s=rich(),now=when('characterfusion');
 const common=C.characters.findIndex(c=>c.id==='benitsubu');
 const rare=C.characters.findIndex(c=>c.rarity==='rare'&&!c.stageExclusive&&!c.disabled);
 s.levels[rare]=20;
 s.duplicateCounts[C.characters[rare].id]=1;
 s.duplicateCounts[C.characters[common].id]=3;
 rejectUnchanged(s,()=>X.startSporeFusion(s,[common,common,common],now));
 X.startSporeFusion(s,[common,rare,common],now);
 assert.equal(s.levels[rare],20);
 assert.equal(s.duplicateCounts[C.characters[common].id],1);
 assert.equal(s.festival.spore.candidates.length,3);
 const saved=JSON.parse(JSON.stringify(s));
 rejectUnchanged(saved,()=>X.claimSporeFusion(saved,now+3599999));
 const reward=X.claimSporeFusion(saved,now+3600000);
 assert.equal(saved.levels[reward],1);
 assert.ok(C.characters[reward].id.startsWith('fuse-'));
 rejectUnchanged(saved,()=>X.claimSporeFusion(saved,now+3600001));
});
test('rainbow dragon opens for 40 minutes and its blocks retain their rewards after closing',()=>{
 const now=Date.parse('2027-01-16T13:00:00+09:00');
 const banner=C.banners.find(b=>b.id==='rainbowdragon');
 const s=rich();
 s.eventTickets=2;
 assert.equal(E.rainbowWindow(now-1),null);
 assert.equal(E.rainbowWindow(now).end,now+2400000);
 assert.equal(E.rainbowWindow(now+2400000),null);
 assert.ok(L.activeLimitedBanners(now).some(b=>b.id===banner.id));
 assert.ok(!L.activeLimitedBanners(now+2400000).some(b=>b.id===banner.id));
 const result=g.draw(s,banner,()=>0,now);
 assert.equal(s.eventTickets,1);
 assert.equal(result.block.mutation,'rainbowdragon');
 const opened=L.openBlock(JSON.parse(JSON.stringify(s)),result.block.uid,()=>0,now+2400000);
 assert.ok(banner.secretIds.includes(C.characters[opened.i].id));
 assert.equal(opened.mutation.rainbowdragon,true);
 rejectUnchanged(s,()=>g.draw(s,banner,()=>0,now+2400000));
 assert.ok(C.characters.findIndex(c=>c.id==='fuse-8')<C.characters.findIndex(c=>c.id==='rainbow-dragon-1'));
});
test('Candy runs for forty minutes and every exclusive can be opened after it ends',()=>{
 const start=Date.parse('2027-01-16T15:00:00+09:00');
 const end=start+40*60000,banner=C.banners.find(b=>b.id==='candy'),s=rich();
 s.eventTickets=2;
 assert.equal(E.candyWindow(start-1),null);
 assert.equal(E.candyWindow(start).end,end);
 assert.equal(E.candyWindow(end),null);
 assert.ok(L.activeLimitedBanners(start).some(b=>b.id==='candy'));
 assert.ok(!L.activeLimitedBanners(end).some(b=>b.id==='candy'));
 assert.equal(banner.blockDropRate,.05);
 assert.equal(g.draw({...rich(),eventTickets:1},banner,()=>.05,start).block,undefined);
 assert.ok(g.draw({...rich(),eventTickets:1},banner,()=>.049,start).block);
 const reward=g.draw(s,banner,()=>0,start);
 assert.equal(s.eventTickets,1);
 assert.equal(reward.block.mutation,'candy');
 const seen=banner.secretIds.map((_,i)=>{
  const result=L.openBlock(JSON.parse(JSON.stringify(s)),reward.block.uid,()=>(i+.25)/banner.secretIds.length,end);
  assert.equal(result.mutation.candy,true);
  return C.characters[result.i].id;
 });
 assert.equal(seen.length,10);
 assert.deepEqual(seen,banner.secretIds);
 rejectUnchanged(s,()=>g.draw(s,banner,()=>0,end));
});

test('code rewards use ordinary summon secrets or one of fourteen stronger code exclusives',()=>{
 const now=when('livecodes'),code=X.liveCode(now).code;
 const relics=C.characters.filter(c=>c.codeRelic);
 const ordinaryIds=new Set(C.banners.filter(b=>['god','music'].includes(b.id)).flatMap(b=>b.secretIds));
 const otherCharacters=C.characters.filter(c=>!c.disabled&&!c.codeRelic&&!c.id.startsWith("strawberry-")&&c.banner!=="orange");
 assert.equal(C.eventExpansion.code.relicRate,.0025);
 assert.equal(relics.length,14);
 const ordinary=rich();
 const result=X.claimCode(ordinary,code,now,()=>.0025);
 assert.ok(ordinaryIds.has(C.characters[result.i].id));
 assert.equal(result.relic,false);
 assert.equal(ordinary.levels[result.i],1);
 for(const [index,relic] of relics.entries()){
  assert.ok(relic.stageExclusive&&relic.rarity==='secret');
  assert.ok(relic.atk>Math.max(...otherCharacters.map(c=>c.atk)));
  assert.ok(relic.hp>Math.max(...otherCharacters.map(c=>c.hp)));
  assert.ok(fs.existsSync('dist/'+relic.art));
  assert.ok(fs.existsSync('dist/art/posters/characters-'+relic.id+'.webp'));
  assert.ok(!C.banners.some(b=>b.secretIds?.includes(relic.id)));
  const s=rich();
  const rolls=[.00249,(index+.5)/relics.length];
  const claim=X.claimCode(s,code,now,()=>rolls.shift());
  assert.equal(C.characters[claim.i],relic);
  assert.equal(claim.relic,true);
  assert.equal(s.levels[claim.i],1);
 }
 const duplicate=rich(),i=C.characters.indexOf(relics[0]);
 duplicate.levels[i]=42;
 const claim=X.claimCode(duplicate,code,now,()=>0);
 assert.equal(claim.duplicate,true);
 assert.equal(duplicate.levels[i],42);
 assert.equal(duplicate.duplicateCounts[relics[0].id],1);
});

test('candy and rainbow dragon gold pulls spend one gold ticket for their own secret',()=>{
 for(const id of ['candy','rainbowdragon']){
  const now=when(id),banner=C.banners.find(b=>b.id===id);
  const s=rich();
  s.goldTickets=1;
  s.eventTickets=0;
  const normal=s.tickets;
  const result=g.draw(s,banner,()=>0,now,true);
  assert.ok(banner.secretIds.includes(C.characters[result.i].id));
  assert.equal(result.block,undefined);
  assert.equal(s.goldTickets,0);
  assert.equal(s.eventTickets,0);
  assert.equal(s.tickets,normal);
  rejectUnchanged(s,()=>g.draw(s,banner,()=>0,now,true));
  s.goldTickets=1;
  rejectUnchanged(s,()=>g.draw(s,banner,()=>0,E.summonWindow(id,now).end,true));
 }
});

test('at 20:00 JST a daily limited summon opens for exactly forty minutes',()=>{
 const first=Date.parse('2027-02-01T20:00:00+09:00');
 const ids=['candy','rainbowdragon'];
 let previous;
 for(let day=0;day<7;day++){
  const at=first+day*86400000;
  const active=now=>ids.filter(id=>E.summonWindow(id,now));
  assert.deepEqual(active(at-1),[]);
  const [id]=active(at);
  assert.equal(active(at).length,1);
  assert.notEqual(id,previous);
  assert.deepEqual(active(at+2399999),[id]);
  assert.deepEqual(active(at+2400000),[]);
  assert.ok(E.current(at).some(event=>event.id===id));
  assert.ok(L.activeLimitedBanners(at).some(banner=>banner.id===id));
  previous=id;
 }
});

test('lucky day summons can drop either event block at a combined one percent rate',()=>{
 let now=Date.parse('2027-02-01T12:00:00+09:00');
 while(!L.luckyDay(now))now+=86400000;
 const banner=C.banners.find(b=>b.id==='luckyblock');
 for(const [roll,type] of [[0,'candy'],[.5,'rainbowdragon']]){
  const s=rich();s.eventTickets=1;
  const rng=[.0099,roll];
  const result=g.draw(s,banner,()=>rng.shift(),now);
  assert.equal(result.block.mutation,type);
  assert.equal(s.eventTickets,0);
  const opened=L.openBlock(s,result.block.uid,()=>0,now);
  assert.ok(C.banners.find(b=>b.id===type).secretIds.includes(C.characters[opened.i].id));
 }
 const s=rich();s.eventTickets=1;
 const rng=[.01,0];
 assert.equal(g.draw(s,banner,()=>rng.shift(),now).block.tier,'rare');
});

test('displayed code accepts Japanese keyboard variants and survives a short rollover once',()=>{
 let now=when('livecodes');
 for(let i=0;i<1000&&!X.liveCode(X.liveCode(now).end+3000);i++)now=when('livecodes',true,X.liveCode(now).end+1);
 const shown=X.liveCode(now);
 const next=X.liveCode(shown.end+3000);
 assert.ok(next&&next.key!==shown.key);
 const wide=shown.code.replace(/[A-Z0-9]/g,c=>String.fromCharCode(c.charCodeAt(0)+0xfee0)).replace('-','−');
 const s=rich();
 assert.ok(X.claimCode(s,'　'+wide+' ',shown.end+3000).i>=0);
 rejectUnchanged(s,()=>X.claimCode(s,shown.code,shown.end+3001));
 assert.ok(X.claimCode(s,next.code,shown.end+3001).i>=0);
 assert.ok(X.liveCode(shown.end+30001));
 const expired=rich();rejectUnchanged(expired,()=>X.claimCode(expired,shown.code,shown.end+30001));
});

test('spore forest grants one gold ticket after ten eligible story clears across openings',()=>{
 const on=when('spore'),off=when('spore',false,on),later=when('spore',true,off),s=rich();
 const balance=s.goldTickets;
 s.stage=8;
 assert.equal(g.creditSporeClear(s,6,on),0);
 assert.equal(g.creditSporeClear(s,7,off),0);
 for(let i=0;i<9;i++){
  assert.equal(g.creditSporeClear(s,s.stage-1,on),0);
  s.stage++;
 }
 const resumed=JSON.parse(JSON.stringify(s));
 assert.equal(resumed.sporeStoryClears,9);
 assert.equal(g.creditSporeClear(resumed,resumed.stage-1,later),1);
 assert.equal(resumed.goldTickets,balance+1);
 assert.equal(resumed.sporeStoryClears,0);
 resumed.completed=true;
 assert.equal(g.creditSporeClear(resumed,resumed.stage-1,later),0);
});

test('strawberry gifts appear every two minutes and open once for each timed slot',()=>{
 const event=E.current(when('strawberry')).find(e=>e.id==='strawberry');
 const first=event.start+120000;
 assert.equal(X.strawberryGift(first-1),null);
 assert.equal(X.strawberryGift(first).start,first);
 assert.equal(X.strawberryGift(first+120000).start,first+120000);
 const s=rich(),taps=X.strawberryTaps;
 rejectUnchanged(s,()=>X.openStrawberry(s,first,taps-1,first));
 const top=X.openStrawberry(s,first,taps,first,()=>.00099);
 assert.equal(C.characters[top.i].id,'strawberry-1');
 assert.equal(s.levels[top.i],1);
 rejectUnchanged(s,()=>X.openStrawberry(s,first,taps,first));
 rejectUnchanged(s,()=>X.openStrawberry(s,first,taps,first+120000));
 const bottom=X.openStrawberry(s,first+120000,taps,first+120000,()=>.999);
 assert.equal(C.characters[bottom.i].id,'strawberry-8');
 const cast=C.characters.filter(c=>/^strawberry-/.test(c.id));
 assert.equal(cast.length,8);
 assert.ok(cast.every(c=>c.rarity==='secret'&&c.stageExclusive&&fs.existsSync('dist/'+c.art)));
 assert.ok(cast[0].atk>Math.max(...C.characters.filter(c=>!c.id.startsWith('strawberry-')&&c.banner!=='orange').map(c=>c.atk)));
 assert.equal(X.strawberryGift(event.end),null);
});

test('orange summons have a limited window, nine secrets and a strong real stat mutation',()=>{
 const now=when('orange'),banner=C.banners.find(b=>b.id==='orange');
 assert.ok(E.summonWindow('orange',now));assert.equal(banner.secretIds.length,9);
 assert.equal(E.rates(banner,now,16).secret,.25);
 const roster=C.characters.filter(c=>banner.secretIds.includes(c.id));
 assert.ok(roster.every(c=>c.atk>=245&&c.hp>=1120));
 for(const [threshold,secret] of [[.9974,false],[.9976,true]]){
  const trial=rich();trial.eventTickets=1;
  let first=true;
  const draw=g.draw(trial,banner,()=>{if(!first)return .5;first=false;return threshold},now);
  assert.equal(banner.secretIds.includes(C.characters[draw.i].id),secret);
 }

 const s=rich();s.goldTickets=1;
 const reward=g.draw(s,banner,()=>0,now,true);
 assert.ok(banner.secretIds.includes(C.characters[reward.i].id));
 assert.equal(reward.mutation.orange,true);
 assert.equal(s.goldTickets,0);
 const atk=g.power(s,reward.i),hp=g.vitality(s,reward.i);
 delete s.mutations[C.characters[reward.i].id].orange;
 assert.equal(atk,g.power(s,reward.i)*2);
 assert.equal(hp,Math.round(g.vitality(s,reward.i)*2.5));
 s.eventTickets=1;
 rejectUnchanged(s,()=>g.draw(s,banner,()=>0,E.summonWindow('orange',now).end));
});
