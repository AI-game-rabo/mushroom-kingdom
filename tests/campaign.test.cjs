const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
function game(seed,random){
 const mem=new Map(),events={},windowEvents={};let tick,refresh,now=10000;
 if(seed)mem.set("mushroom-boss-world-v1",JSON.stringify(seed));
 class Clock extends Date{static now(){return now}}
 const page={hidden:true,dataset:{},innerHTML:"",addEventListener(k,fn){events[k]=fn},querySelector(){return null},querySelectorAll(){return []}};
 const home={};
 const dialogHandlers={};
 const dialog={open:false,innerHTML:"",setAttribute(){},addEventListener(k,fn){dialogHandlers[k]=fn},showModal(){this.open=true},close(){this.open=false;if(dialogHandlers.close)dialogHandlers.close()}};
 const ctx={setTimeout,clearTimeout,Date:Clock,Math:Object.assign(Object.create(Math),{random:random||Math.random}),Event,navigator:{},location:{hash:""},history:{pushState(){}},localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},document:{addEventListener(){},createElement:()=>dialog,body:{append(){}},getElementById:()=>page,querySelector:()=>home,querySelectorAll:()=>[],activeElement:{}},window:{addEventListener(k,fn){windowEvents[k]=fn},dispatchEvent(){},scrollTo(){}},setInterval(fn,ms){if(ms===1000)refresh=fn;else tick=fn}};
 vm.createContext(ctx);for(const f of ["config.js","live-events.js","lucky-system.js","event-expansion.js","combat-engine.js","gesture-input.js","update-history.js","game.js"])vm.runInContext(fs.readFileSync(__dirname+"/../dist/"+f,"utf8"),ctx);
 const key=ctx.MUSHROOM_CONFIG.saveKey;
 const click=(a,v="",source={})=>events.click({target:{closest:()=>({dataset:{do:a,v},...source})}});
 const step=()=>{now+=100;tick();if(now%1000===0)refresh()};
 return {ctx,page,dialog,leavePage(){windowEvents.pagehide()},pressBlock(uid){events.pointerdown({target:{closest:()=>({dataset:{block:uid}})},button:0,clientX:20,clientY:20})},releaseBlock(){events.pointerup()},save:()=>{const {playerLevel,levelReward,...save}=ctx.window.gameStats();return save},set:s=>mem.set(key,JSON.stringify(s)),open:k=>ctx.window.openGame(k),click,refresh(){refresh()},setTime(t){now=t;refresh()},advance(n){for(let i=0;i<n*11;i++)step()},cast(kind="v"){click("gesture",kind)},hit(){click("gesture","v");for(let i=0;i<100;i++){step();const f=ctx.window.gameStats().combat;if(!f||["player","awaitSwitch","won","lost","transition"].includes(f.phase)||f.won||f.defeated)break}},play(n){for(let i=0;i<n*11;i++){const f=ctx.window.gameStats().combat;if(f&&!f.won&&!f.defeated){if(f.phase==="player"){const id=f.team[f.focus];click("gesture",f.charges[id]>=100?"ultimate":f.life[id]<40&&(f.shields[id]||0)<50?"circle":f.enemies.filter(e=>e.hp>0).length>1?"v":"slash")}else if(f.phase==="awaitSwitch"){const slot=f.team.findIndex((id,i)=>i!==f.focus&&id!==null&&f.life[id]>0);if(slot>=0)click("focus",String(slot))}}step()}}};
}
test("790 encounters end at 80-0 and grow in difficulty",()=>{
 const g=game(),st=g.ctx.MUSHROOM_CONFIG.stages;assert.equal(st.length,790);assert.equal(st[789].label,"80-0");assert.equal(st[399].label,"40-10");assert.ok(st[399].atk>st[0].atk*100);assert.ok(st[399].hp>st[0].hp*100);
});




test("daily claims are one-time and locked objectives cannot be claimed",()=>{
 const g=game();g.open("daily");const before=g.save().tickets;
 g.click("dailyClaim","login");assert.equal(g.save().tickets,before+1);
 g.click("dailyClaim","login");assert.equal(g.save().tickets,before+1);
 const materials=g.save().materials;g.click("dailyClaim","wins");assert.equal(g.save().materials,materials);
});



test("summoning opens an animated full page and skipping does not charge again",()=>{
 const g=game();g.open("summon");const before=g.save().tickets;
 g.click("draw");assert.equal(g.save().tickets,before-1);
 assert.equal(g.page.dataset.view,"summonReveal");assert.match(g.page.innerHTML,/召喚の扉/);
 g.click("skipReveal");assert.match(g.page.innerHTML,/召喚画面に戻る/);
 assert.equal(g.save().tickets,before-1);
});
test("event descriptions include only active events",()=>{
 const g=game();g.open("events");
 const active=g.ctx.MushroomEvents.current();
 for(const e of g.ctx.MUSHROOM_CONFIG.liveEvents){
  assert.equal(g.page.innerHTML.includes(e.description),active.some(a=>a.id===e.id));
 }
});

test("event page has the next-start countdown without upcoming descriptions",()=>{
 const g=game();g.open("events");
 assert.match(g.page.innerHTML,/次のイベント/);
 assert.match(g.page.innerHTML,/live-countdown/);
 assert.match(g.page.innerHTML,/\d{2}:\d{2}:\d{2}/);
});
test("settings expose manual save and claimable badges clear after collection",()=>{
 const g=game();
 const initialBadges=g.ctx.window.gameBadges();assert.equal(initialBadges.daily,1);
 g.open("daily");g.click("dailyClaim","login");assert.equal(g.ctx.window.gameBadges().daily,0);
 const s=g.save();s.wins=1;g.set(s);assert.equal(g.ctx.window.gameBadges().missions,1);
 g.open("missions");g.click("claim","0");assert.equal(g.ctx.window.gameBadges().missions,0);
 g.open("settings");assert.match(g.page.innerHTML,/オートセーブ ON/);assert.match(g.page.innerHTML,/今すぐ保存/);
 g.click("manualSave");assert.match(g.page.innerHTML,/保存しました/);
 assert.equal(g.ctx.window.gameSaveState().state,"saved");
});
test("gacha uses full-width swipe pages and no retired banner",()=>{
 const g=game();g.open("summon");
 assert.match(g.page.innerHTML,/gacha-carousel/);
 assert.equal((g.page.innerHTML.match(/class="gacha-screen [^"]*"/g)||[]).length,(g.ctx.MushroomLucky.luckyDay()?4:3)+Number(!!(g.ctx.MushroomEvents.rainbowWindow(g.ctx.Date.now())||g.ctx.MushroomEvents.candyWindow(g.ctx.Date.now())||g.ctx.MushroomEvents.summonWindow("orange",g.ctx.Date.now()))));
 assert.doesNotMatch(g.page.innerHTML,/星詠み/);
 assert.deepEqual(Array.from(g.ctx.MUSHROOM_CONFIG.banners.filter(b=>!b.lucky),b=>b.id),["music","god","newyear","rainbowdragon","candy","orange"]);
});
test("battle has no upgrade or formation actions and mission cards put receivable items first",()=>{
 const g=game();g.open("story");g.click("start");
 assert.doesNotMatch(g.page.innerHTML,/data-v="upgrade"|data-v="team"/);
 assert.match(g.page.innerHTML,/turn-log/);
 let s=g.save();s.wins=5;s.claims["0"]=true;g.set(s);
 g.open("missions");
 const first=g.page.innerHTML.match(/data-mission-id="([^"]+)"/)[1];
 assert.equal(first,"1");
 assert.match(g.page.innerHTML,/reward-icons/);assert.match(g.page.innerHTML,/mission-action/);
 g.open("shop");assert.match(g.page.innerHTML,/reward-icons/);
});
test("ten-pull screen shows all ten results without additional charges on skipping",()=>{
 const g=game();g.open("summon");assert.match(g.page.innerHTML,/10連召喚/);
 const tickets=g.save().tickets;g.click("drawTen","god");
 assert.equal(g.page.dataset.view,"summonReveal");
 assert.equal(g.save().tickets,tickets-10);
 assert.equal(g.save().lastSummon.results.length,10);
 g.click("skipReveal");assert.equal((g.page.innerHTML.match(/class="summon-batch-card /g)||[]).length,10);
 const after=g.save().tickets;g.click("skipReveal");assert.equal(g.save().tickets,after);
});
test('purchase confirmation is modal; cancel spends nothing; confirmation purchases once',()=>{
 const g=game();for(let n=0;n<240;n++){g.setTime(n*g.ctx.MUSHROOM_CONFIG.shopRotation.refreshMs);g.open('shop');if(g.page.innerHTML.includes('data-v="potion"'))break}const before=g.save();g.click('offer','potion');
 assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/注文確定/);assert.equal(g.save().coins,before.coins);
 g.click('cancel');assert.equal(g.dialog.open,false);assert.equal(g.save().potions,before.potions);
 g.click('offer','potion');g.click('buy');assert.equal(g.dialog.open,false);
 assert.equal(g.save().potions,before.potions+1);assert.ok(g.save().coins<before.coins);
 g.click('buy');assert.equal(g.save().potions,before.potions+1);
});

test('timer ticks preserve shop and job page contents between state changes',()=>{
 const g=game();g.open('shop');let html=g.page.innerHTML;g.advance(5);assert.equal(g.page.innerHTML,html);
 g.open('jobs');html=g.page.innerHTML;g.advance(5);assert.equal(g.page.innerHTML,html);
 g.open('shop');html=g.page.innerHTML;g.advance(440);assert.notEqual(g.page.innerHTML,html);
});
test('countdowns and job completion update in place without rebuilding icons',()=>{
 const g=game();g.open('jobs');const html=g.page.innerHTML;
 const timer={dataset:{until:12200},textContent:'00:00:03'};
 const jobTimer={dataset:{jobEnd:12200},textContent:'3'};
 const progress={dataset:{jobEnd:12200},max:60,value:57};
 let updates=0;const actions={dataset:{jobEnd:12200,jobIndex:0},set innerHTML(v){updates++;assert.match(v,/受け取る/)}};
 g.ctx.document.querySelectorAll=selector=>({'.live-countdown':[timer],'time[data-job-end]':[jobTimer],'progress[data-job-end]':[progress],'.g-job-actions[data-job-end]':actions.dataset.jobEnd?[actions]:[]}[selector]||[]);
 g.advance(1);assert.equal(timer.textContent,'00:00:02');assert.equal(jobTimer.textContent,'2');assert.ok(progress.value>57);assert.equal(updates,0);
 g.advance(3);assert.equal(updates,1);assert.equal(progress.value,60);assert.equal(g.page.innerHTML,html);
});

test('expired event stage cannot start and gacha has no probability display',()=>{
 const g=game();g.open('events');g.click('eventStart','not-active');assert.equal(g.save().combat,null);
 assert.match(g.page.innerHTML,/終了しました/);g.open('summon');assert.doesNotMatch(g.page.innerHTML,/提供割合|\d+\.\d+%/);
});

test('switching between legend and event stages keeps the original story battle',()=>{
 const g=game();g.open('story');g.click('start');const story=g.save().combat;
 g.click('legendStart',g.ctx.MushroomEvents.legendCurrent()[0].id);
 g.click('eventStart',g.ctx.MushroomEvents.stageCurrent()[0].id);
 g.open('story');assert.equal(g.save().combat.hp,story.hp);assert.equal(g.save().combat.eventId,null);assert.equal(g.save().combat.legendId,null);
 g.open('events');assert.doesNotMatch(g.page.innerHTML,/強さ|相当/);
});

test('new year banner uses event tickets and event mission tab, expiring without a reload',()=>{
 const g=game(),event=g.ctx.MUSHROOM_CONFIG.newYear;
 g.setTime(event.startAt);g.open('summon');assert.match(g.page.innerHTML,/正月限定ガチャ/);assert.match(g.page.innerHTML,/ticket-stock[\s\S]*?イベントチケット/);
 g.click('seasonMissions');assert.match(g.page.innerHTML,/正月：開催中/);
 g.click('missionTab','normal');assert.doesNotMatch(g.page.innerHTML,/正月：開催中/);
 g.open('shop');assert.match(g.page.innerHTML,/data-v="newyear-event-ticket"/);
 g.setTime(event.endAt);assert.doesNotMatch(g.page.innerHTML,/data-v="newyear-event-ticket"/);
 g.open('summon');assert.match(g.page.innerHTML,/このガチャは終了しました/);
});


test('paused combat does not block the summon reveal from finishing naturally',()=>{
 const g=game();g.open('story');g.click('start');g.open('summon');g.click('draw');g.advance(6);assert.match(g.page.innerHTML,/召喚画面に戻る/);
});



test('gesture battlefield has three simultaneous enemies, one actor and no attack buttons',()=>{
 const g=game();g.open('story');g.click('start');const before=g.save().combat;
 assert.equal(before.team.length,3);assert.equal(before.enemies.length,3);assert.match(g.page.innerHTML,/gesture-canvas/);assert.equal((g.page.innerHTML.match(/hero-sprite/g)||[]).length,1);assert.doesNotMatch(g.page.innerHTML,/data-do="(attack|skill|dodge|guard|assist)"/);
 g.advance(60);assert.equal(g.save().combat.hp,before.hp);assert.equal(g.save().combat.life[19],before.life[19]);assert.equal(g.save().combat.phase,'player');
 g.cast('v');const count=g.save().combat.stats.manualHits;g.cast('slash');assert.equal(g.save().combat.stats.manualHits,count);assert.equal(g.save().combat.phase,'casting');
});
test('the Z card shows a charge bar and labels readiness separately from a full gauge',()=>{
 const g=game();g.open('story');g.click('start');
 assert.match(g.page.innerHTML,/data-live="z-charge" max="100" value="20"/);
 assert.match(g.page.innerHTML,/チャージ中/);
 for(let turn=0;turn<4&&g.save().combat.charges[19]<100;turn++)g.hit();
 assert.match(g.page.innerHTML,/data-live="z-charge" max="100" value="100"/);
 assert.match(g.page.innerHTML,/Z 使用可/);
});
test('clearing the minion trio creates a central boss with two escorts; boss alone is not enough',()=>{
 const g=game(),s=g.save();s.levels[19]=5000;g.set(s);g.open('story');g.click('start');g.hit();
 assert.equal(g.save().combat.round,1);assert.deepEqual(Array.from(g.save().combat.enemies,e=>e.boss),[false,true,false]);
 g.cast('slash');g.advance(2);assert.equal(g.save().combat.enemies[1].hp,0);assert.equal(g.save().combat.won,false);
 g.play(6);const saved=g.save();assert.equal(saved.combat.won,true);assert.equal(saved.stage,2);assert.match(g.page.innerHTML,/討伐成功/);g.advance(20);assert.equal(g.save().stage,2);assert.equal(g.save().wins,1);
});
test('forced replacement gives enemies a fresh turn, and all three falling grants recovery once',()=>{
 const g=game(),s=g.save();s.stage=200;s.levels[8]=1;s.levels[9]=1;s.team=[19,8,9];g.set(s);g.open('story');g.click('start');g.cast('slash');g.advance(4);
 assert.equal(g.save().combat.phase,'awaitSwitch');assert.equal(g.save().combat.life[19],0);const before=g.save().combat.life[8];g.click('focus','1');assert.equal(g.save().combat.phase,'enemy');g.advance(2);assert.ok(g.save().combat.life[8]<before);
 g.click('focus','2');g.advance(4);assert.equal(g.save().combat.defeated,true);assert.equal(g.save().combat.recoveryPaid,true);const material=g.save().materials;g.advance(10);assert.equal(g.save().materials,material);assert.match(g.page.innerHTML,/討伐失敗/);
 g.click('retry');assert.equal(g.save().combat,null);assert.match(g.page.innerHTML,/討伐開始/);
});
test('voluntary switch consumes the action; healing does not and is capped once that turn',()=>{
 const g=game(),s=g.save();for(let n=0;n<100;n++){const t=g.ctx.MUSHROOM_CONFIG.liveEventSettings.epoch+n*300000;if(!g.ctx.MushroomEvents.has('guardiansblessing',t)){g.setTime(t);break}}s.levels[8]=20;s.levels[19]=20;s.team=[19,8,null];s.potions=2;g.set(s);g.open('story');g.click('start');
 const first=g.save().combat.life[19];g.click('focus','1');assert.equal(g.save().combat.phase,'enemy');g.advance(7);assert.equal(g.save().combat.phase,'player');assert.equal(g.save().combat.life[19],first);
 g.click('heal');assert.equal(g.save().potions,1);assert.equal(g.save().combat.phase,'player');assert.equal(g.save().combat.potionUsed,true);g.click('heal');assert.equal(g.save().potions,1);
});
test('events and legends keep their separate rewards and story pause under the new turns',()=>{
 const g=game(),s=g.save();s.levels[19]=120;g.ctx.MUSHROOM_CONFIG.characters[19].atk=1e9;g.ctx.MUSHROOM_CONFIG.characters[19].hp=1e9;s.stage=33;g.set(s);g.open('story');g.click('start');const story=g.save().combat;
 const event=g.ctx.MushroomEvents.stageCurrent()[0];g.click('eventStart',event.id);g.play(8);assert.equal(g.save().combat.won,true);assert.equal(g.save().eventStageWins,1);assert.equal(g.save().stage,33);
 const legend=g.ctx.MushroomEvents.legendCurrent()[0];g.click('legendStart',legend.id);assert.equal(g.save().combat.enemies[1].id,legend.bosses[0].id);g.hit();assert.equal(g.save().combat.enemies[1].id,legend.bosses[1].id);g.hit();assert.equal(g.save().legendStageWins,1);assert.ok(g.save().levels[g.save().combat.characterReward.i]>0);
 g.open('story');assert.equal(g.save().combat.hp,story.hp);assert.equal(g.save().combat.index,32);
});
test('casting pauses behind other screens and resumes without applying damage twice',()=>{
 const g=game();g.open('story');g.click('start');g.cast('v');const before=g.save().combat.hp;g.open('shop');g.advance(60);assert.equal(g.save().combat.hp,before);g.open('story');g.advance(1);const after=g.save().combat.hp;assert.ok(after<before);g.advance(4);assert.equal(g.save().combat.hp,after);
});
test('legacy six-slot saves retain all owned characters while adopting a three-member party',()=>{
 const old=game().save();old.team=[19,null,8,9,10,11];old.levels[8]=8;old.levels[9]=9;old.levels[10]=10;old.levels[11]=11;old.coins=123456;old.stage=33;
 old.combat={index:32,round:3,team:old.team,life:{19:140,8:150,9:140,10:140,11:140},hp:100,maxHp:300,won:false,defeated:false};
 const g=game(old);g.open('story');const restored=g.save();assert.equal(restored.team.length,3);assert.equal(restored.levels[11],11);assert.equal(restored.coins,123456);assert.equal(restored.stage,33);assert.equal(restored.combat.gestureVersion,1);assert.equal(restored.combat.phase,'player');assert.equal(restored.combat.life[19],140);
 assert.equal(JSON.parse(g.ctx.localStorage.getItem('mushroom-boss-world-v1-before-three-team')).team.length,6);
});
test('live turn updates keep the gesture canvas and portraits mounted while spells resolve',()=>{
 const g=game();g.open('story');g.click('start');const nodes=new Map();g.page.querySelector=selector=>{
  if(selector==='.spell-effects')return null;
  if(!nodes.has(selector))nodes.set(selector,{dataset:{},style:{setProperty(){}},classList:{toggle(){}},setAttribute(){}});return nodes.get(selector)
 };
 const html=g.page.innerHTML;g.cast('slash');g.advance(1);assert.equal(g.page.innerHTML,html);assert.ok(nodes.get('[data-live="enemy-1"]').value<g.save().combat.enemies[1].maxHp);
});

test('block long press opens a full screen, commits once, and skipping never charges again',async()=>{
 const g=game(),s=g.save(),r=g.ctx.MushroomLucky.grantBlock(s,{tier:'rare'},()=>.5);g.set(s);g.open('team');assert.match(g.page.innerHTML,/data-block=/);
 g.pressBlock(r.block.uid);g.releaseBlock();await new Promise(resolve=>setTimeout(resolve,600));assert.equal(g.save().luckyBlocks.length,1);
 g.pressBlock(r.block.uid);await new Promise(resolve=>setTimeout(resolve,600));assert.equal(g.page.dataset.view,'blockReveal');assert.equal(g.save().luckyBlocks.length,0);const before=JSON.stringify(g.save().levels);g.click('skipReveal');assert.match(g.page.innerHTML,/編成に戻る/);assert.equal(JSON.stringify(g.save().levels),before);g.open('team');assert.equal(g.save().luckyBlocks.length,0);
});
test('mutation picker is a dialog and a fossil remains usable outside its event',()=>{
 const g=game(),s=g.save();s.fossils.star=1;g.set(s);g.open('upgrade');g.click('chooseFossil','19');assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/変異を選ぶ/);g.click('applyFossil','19:star');assert.equal(g.dialog.open,true);assert.equal(g.save().fossils.star,0);assert.equal(g.save().mutations.benitsubu.star,true);g.click('applyFossil','19:star');assert.equal(g.save().fossils.star,0);
});
test('seasonal banners have compact copy and omit character-list controls',()=>{
 const g=game();g.setTime(g.ctx.MUSHROOM_CONFIG.newYear.startAt);g.open('summon');const section=g.page.innerHTML.match(/<section class="gacha-screen compact-season"[^>]*>[\s\S]*?<\/section>/)[0];assert.doesNotMatch(section,/登場キャラクター/);assert.match(section,/gacha-description/);
});
test('formation summaries show only name, level and rarity; tapping opens details before equipping',()=>{
 const g=game(),s=g.save();s.levels[8]=5;g.set(s);g.open('team');const card=g.page.innerHTML.match(/<button class="g-card roster-summary[^>]*data-v="8"[\s\S]*?<\/button>/)[0];assert.match(card,/class="card-level-badge"[^>]*><small>Lv\.<\/small><b>5<\/b>/);assert.doesNotMatch(card,/talent-label|evolution-label|重複|mutation-icon/);const before=JSON.stringify(g.save().team);g.click('characterDetail','8');assert.equal(g.dialog.open,true);assert.equal(JSON.stringify(g.save().team),before);assert.match(g.dialog.innerHTML,/character-stat-grid/);assert.match(g.dialog.innerHTML,/skill-numbers/);g.click('equip','8');assert.equal(g.dialog.open,false);assert.equal(g.save().team[0],8);
});
test('no gacha exposes a character-list section',()=>{const g=game();g.open('summon');assert.doesNotMatch(g.page.innerHTML,/登場キャラクター/);
 const screens=g.page.innerHTML.match(/<section class="gacha-screen [^>]*>[\s\S]*?<\/section>/g);
 assert.ok(screens.length>=2);
 for(const screen of screens){
  assert.match(screen,/<h3>[^<]+<\/h3><img class="music-banner-image"/);
  assert.match(screen,/<details class="summon-info"><summary>ガチャの詳細<\/summary><p class="gacha-description">[\s\S]*?<\/details><\/section>$/);
  for(const button of screen.match(/<button[^>]*>[\s\S]*?<\/button>/g)||[])assert.doesNotMatch(button,/枚/);
 }});
test('guardian blessing gives starting shields without strengthening the enemy',()=>{
 const g=game();let now;for(let n=0;n<4000;n++){const t=g.ctx.MUSHROOM_CONFIG.liveEventSettings.epoch+n*300000;if(g.ctx.MushroomEvents.has('guardiansblessing',t)){now=t;break}}assert.ok(now);g.setTime(now);g.open('story');g.click('start');const f=g.save().combat;assert.ok(f.shields[19]>0);assert.equal(f.enemies[0].maxHp,Math.round(g.ctx.MUSHROOM_CONFIG.stages[0].hp*g.ctx.MUSHROOM_CONFIG.gestureCombat.minionHP));
});

test('multiple mutations remain selectable in one dialog and all three persist',()=>{
 const g=game(),s=g.save();s.fossils={star:1,magma:1,space:1};g.set(s);g.open('upgrade');g.click('chooseFossil','19');for(const type of ['star','magma','space'])g.click('applyFossil','19:'+type);assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/3 \/ 3/);for(const type of ['star','magma','space']){assert.equal(g.save().fossils[type],0);assert.equal(g.save().mutations.benitsubu[type],true)}g.click('cancelFossil');g.open('team');g.click('characterDetail','19');assert.match(g.dialog.innerHTML,/クリティカル率/);assert.match(g.dialog.innerHTML,/skill-number-row/);assert.match(g.dialog.innerHTML,/character-power/);
});
test('actual secret summon has its own extended ceremony and skipping never grants twice',()=>{
 const g=game(null,()=>.999);g.open('summon');const tickets=g.save().tickets;g.click('draw','music');assert.equal(g.page.dataset.view,'summonReveal');assert.match(g.page.innerHTML,/secret-summon/);assert.match(g.page.innerHTML,/SECRET/);assert.ok((g.page.innerHTML.match(/class="summon-star"/g)||[]).length>=48);g.advance(3);assert.notEqual(g.page.dataset.revealComplete,'yes');const before=JSON.stringify(g.save().levels);g.click('skipReveal');assert.equal(g.page.dataset.revealComplete,'yes');assert.equal(g.save().tickets,tickets-1);assert.equal(JSON.stringify(g.save().levels),before);assert.match(g.page.innerHTML,/召喚画面に戻る/);
});
test('ordinary summons have the enhanced ceremony without secret-only layers',()=>{
 const g=game(null,()=>.5);g.open('summon');g.click('draw','music');assert.match(g.page.innerHTML,/summon-cinematic/);assert.doesNotMatch(g.page.innerHTML,/secret-crown|secret-summon/);g.advance(3);assert.equal(g.page.dataset.revealComplete,'yes');
});
test('choosing an upgrade character preserves body and document scroll through DOM replacement',()=>{
 const g=game(),s=g.save();s.levels[8]=5;g.set(s);g.open('upgrade');let body={scrollTop:480,scrollLeft:0},html=g.page.innerHTML;Object.defineProperty(g.page,'innerHTML',{get:()=>html,set(value){html=value;body={scrollTop:0,scrollLeft:0}}});g.page.querySelector=selector=>selector==='.g-body'?body:null;g.ctx.window.scrollY=210;g.ctx.window.scrollX=0;g.ctx.window.scrollTo=(x,y)=>{g.ctx.window.scrollX=x;g.ctx.window.scrollY=y};g.click('pick','8');assert.equal(body.scrollTop,480);assert.equal(g.ctx.window.scrollY,210);assert.match(g.page.innerHTML,/ワタグモ/);
});
test('event deep links jump to the selected active card and restore from the URL',()=>{
 const g=game(),event=g.ctx.MushroomEvents.current()[0],calls=[];g.page.querySelector=selector=>selector==='[data-live-event="'+event.id+'"]'?{classList:{add(){}},scrollIntoView:options=>calls.push(options),focus(){}}:null;g.ctx.window.openGame('events',event.id);assert.match(g.page.innerHTML,new RegExp('data-live-event="'+event.id+'"'));assert.equal(calls.length,1);g.ctx.location.hash='#events/'+event.id;g.ctx.window.restoreGameRoute();assert.equal(calls.length,2);
});
test('new story, event and legend battles send entry cues and wait for the story cue',()=>{
 const g=game(null,()=>.99),cues=[];g.ctx.window.MushroomUI={busy:false,stageIntro(meta){cues.push(meta);this.busy=true},cancelStageIntro(){this.busy=false},reduced(){return true}};g.open('story');g.click('start');assert.equal(cues[0].kind,'story');assert.equal(cues[0].number,'1-1');const before=g.save().combat.uid;g.advance(3);g.cast();assert.equal(g.save().combat.stats.inputs,0);assert.equal(g.save().combat.clock,0);g.click('start');assert.equal(g.save().combat.uid,before);g.ctx.window.MushroomUI.busy=false;g.cast();assert.equal(g.save().combat.stats.inputs,1);g.open('events');const event=g.ctx.MushroomEvents.stageCurrent()[0];g.click('eventStart',event.id);assert.equal(cues.at(-1).kind,'event');assert.equal(cues.at(-1).number,null);assert.equal(cues.at(-1).title,event.name);g.open('events');const legend=g.ctx.MushroomEvents.legendCurrent()[0];g.click('legendStart',legend.id);assert.equal(cues.at(-1).kind,'legend');assert.equal(cues.at(-1).number,null);assert.equal(cues.at(-1).title,legend.name);
});

test('formation Lv is a single corner badge rather than a caption row',()=>{const g=game();g.open('team');const card=g.page.innerHTML.match(/<button class="g-card roster-summary[^>]*>[\s\S]*?<\/button>/)[0];assert.equal((card.match(/class="card-level-badge"/g)||[]).length,1);assert.match(card,/card-level-badge[^>]*><small>Lv\.<\/small><b>1<\/b>/);assert.doesNotMatch(card.match(/<span class="roster-meta">[\s\S]*?<\/span>/)[0],/Lv/)});
test('home banner navigation selects the named limited gacha without drawing or spending',()=>{const g=game(),s=g.save();g.setTime(g.ctx.MUSHROOM_CONFIG.newYear.startAt);const before=JSON.stringify(g.save());g.ctx.window.openSummonBanner('newyear');assert.equal(g.page.dataset.view,'summon');assert.match(g.page.innerHTML,/data-v="2" class="active"/);assert.equal(JSON.stringify(g.save()),before);g.setTime(g.ctx.MUSHROOM_CONFIG.newYear.endAt);g.ctx.window.openSummonBanner('newyear');assert.match(g.page.innerHTML,/この限定ガチャは開催期間外です/);assert.equal(g.save().tickets,s.tickets)});
test('Lv250 shows mastery badge and capped upgrade UI without a purchase button',()=>{
 const g=game(),s=g.save();s.levels[19]=250;g.set(s);g.open('team');assert.match(g.page.innerHTML,/card-level-badge mastered/);assert.match(g.page.innerHTML,/mastery-sprite/);g.open('upgrade');g.click('pick','19');assert.match(g.page.innerHTML,/Lv\.250 MAX/);assert.match(g.page.innerHTML,/覚醒/);assert.doesNotMatch(g.page.innerHTML,/data-do="upgrade"/);assert.doesNotMatch(g.page.innerHTML,/Lv\.250 → 251/);
});
test('weekly mission tab updates on Monday boundary without reloading the page',()=>{
 const g=game(),start=Date.parse('2026-12-28T00:00:00+09:00');g.setTime(start+7*86400000-1000);g.open('missions');g.click('missionTab','event');assert.match(g.page.innerHTML,/week-2026-12-28-weekly-wins-30/);g.setTime(start+7*86400000);assert.match(g.page.innerHTML,/week-2027-01-04-weekly-wins-30/);assert.doesNotMatch(g.page.innerHTML,/week-2026-12-28-weekly-wins-30/);
});

test('new year gold ticket button launches the secret reveal without spending event tickets',()=>{
 const g=game(),s=g.save();s.goldTickets=1;s.eventTickets=0;g.set(s);g.setTime(g.ctx.MUSHROOM_CONFIG.newYear.startAt);g.open('summon');assert.match(g.page.innerHTML,/data-do="goldDraw" data-v="newyear"/);g.click('goldDraw','newyear');const after=g.save();assert.equal(after.goldTickets,0);assert.equal(after.eventTickets,0);assert.equal(after.lastSummon.bannerId,'newyear');assert.ok(g.ctx.MUSHROOM_CONFIG.banners.find(b=>b.id==='newyear').secretIds.includes(g.ctx.MUSHROOM_CONFIG.characters[after.lastSummon.i].id));assert.match(g.page.innerHTML,/secret-summon/);
});
test('level69 cannot chain; level70 can cast one followup and proficiency persists',()=>{
 for(const level of [69,70]){const g=game(),s=g.save();s.levels[19]=level;s.stage=100;s.xp=19**2*g.ctx.MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;g.set(s);g.open('story');g.click('start');g.cast('slash');g.advance(1.5);assert.equal(g.save().combat.phase,level===70?'chain':'enemy');if(level===70){g.cast('circle');g.advance(1.5);assert.equal(g.save().combat.phase,'enemy');assert.equal(g.save().combat.stats.chainSuccess,1);assert.equal(g.save().proficiency.benitsubu.xp,7)}}
});
test('five continuous story victories stop for a saved three-card choice; selected blessing has its own reveal',()=>{
 const g=game(),s=g.save();s.levels[19]=40;g.ctx.MUSHROOM_CONFIG.characters[19].atk=1e8;g.set(s);g.open('story');g.click('start');for(let i=0;i<5;i++){g.hit();g.hit();assert.equal(g.save().combat.won,true);if(i<4)g.click('nextStage')}
 assert.equal(g.save().hunt.clears,5);assert.equal(g.save().hunt.pending.choices.length,3);assert.match(g.page.innerHTML,/blessing-cards/);const id=g.save().hunt.pending.choices[0];g.click('chooseBlessing',id);assert.equal(g.save().hunt.pending,null);assert.match(g.page.innerHTML,/blessing-selected/);assert.equal(g.save().hunt.picks.length,1);g.click('chooseBlessing',id);assert.equal(g.save().hunt.picks.length,1);g.click('continueBlessing');g.click('nextStage');assert.equal(g.save().combat.index,5);g.click('endHunt');assert.equal(g.save().hunt,null);assert.match(g.page.innerHTML,/討伐終了/);g.click('closeHunt');g.open('story');assert.match(g.page.innerHTML,/討伐開始/);
});
test('hunt away timer survives menu visits and expires at two minutes; herb and branch routes are real screens',()=>{
 const g=game();g.open('story');g.click('start');g.open('shop');const left=g.save().hunt.awayAt;g.setTime(left+119999);assert.equal(g.save().hunt.active,true);g.open('jobs');assert.equal(g.save().hunt.awayAt,left);g.setTime(left+120000);assert.equal(g.save().hunt,null);assert.match(g.page.innerHTML,/討伐終了/);g.click('closeHunt');g.open('herbs');assert.match(g.page.innerHTML,/プレイヤーLv.10/);const s=g.save();s.xp=19**2*g.ctx.MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;s.herbs=100;g.set(s);g.open('potionShop');g.click('brew');assert.equal(g.save().herbs,0);assert.equal(g.save().potions,1);g.open('branches');assert.match(g.page.innerHTML,/branch-tree/);g.click('branchPick','19:slash:focus');assert.equal(g.save().proficiency.benitsubu.choices.slash,'focus');
});
test('an offline hunt that has passed the away deadline loads as ended and cannot restore temporary boosts',()=>{const fresh=game().save();fresh.hunt={active:true,id:'offline',start:-300000,clears:5,seen:[0,1,2,3,4],bonuses:{attack:1},picks:['might'],pending:null,awayAt:-200000,rewards:{coins:100,materials:5,xp:5}};fresh.proficiency={benitsubu:{xp:60,choices:{slash:'focus'}}};const g=game(fresh);g.open('home');assert.equal(g.save().hunt,null);assert.match(g.page.innerHTML,/討伐終了/);assert.equal(g.save().proficiency.benitsubu.xp,60);g.click('closeHunt');g.open('story');assert.match(g.page.innerHTML,/討伐開始/);assert.equal(g.save().combat,null)});
test('mastery offers five horizontal traits per spell, preserves rail position, and saves the third choice',()=>{
 const g=game(),s=g.save();s.xp=19**2*g.ctx.MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;s.proficiency={benitsubu:{xp:100,choices:{}}};g.set(s);g.open('branches');assert.equal((g.page.innerHTML.match(/class="branch-options"/g)||[]).length,3);assert.equal((g.page.innerHTML.match(/data-do="branchPick"/g)||[]).length,15);
 let row={dataset:{branchKind:'slash'},scrollLeft:215,querySelector(){return null}},html=g.page.innerHTML;g.page.querySelectorAll=selector=>selector==='.branch-options'?[row]:[];Object.defineProperty(g.page,'innerHTML',{get:()=>html,set(value){html=value;row={dataset:{branchKind:'slash'},scrollLeft:0,querySelector(){return null}}}});g.click('branchPick','19:slash:keen');assert.equal(row.scrollLeft,215);assert.equal(g.save().proficiency.benitsubu.choices.slash,'keen');assert.match(g.page.innerHTML,/急所の刃/);
});
test('Lv120 retains awakening and can be upgraded instead of displaying MAX',()=>{const g=game(),s=g.save();s.levels[19]=120;s.coins=1e9;s.materials=1e9;g.set(s);g.open('upgrade');g.click('pick','19');assert.match(g.page.innerHTML,/Lv\.120 → 121/);assert.match(g.page.innerHTML,/data-do="upgrade"/);g.click('upgrade');assert.equal(g.save().levels[19],121)});
test('rebirth confirmation can cancel safely and confirms to owned Lv0 with paid relevel and live battle',()=>{
 const g=game(),s=g.save();s.levels[19]=200;s.coins=1e9;s.materials=1e9;g.set(s);g.open('upgrade');g.click('pick','19');g.click('rebirthPreview','19');assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/Lv.0/);assert.match(g.dialog.innerHTML,/基礎倍率 ×2/);g.click('cancelRebirth');assert.equal(g.save().levels[19],200);g.click('rebirthPreview','19');g.click('rebirthConfirm','19');assert.equal(g.save().levels[19],0);assert.equal(g.save().rebirths.benitsubu,1);assert.equal(g.dialog.open,false);g.open('team');assert.match(g.page.innerHTML,/aria-label="レベル0"/);g.click('characterDetail','19');assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/リボーン/);g.click('closeCharacter');g.open('upgrade');g.click('pick','19');const before=g.save().coins;g.click('upgrade');assert.equal(g.save().levels[19],1);assert.ok(g.save().coins<before);g.open('story');g.click('start');assert.ok(g.save().combat.life[19]>0);
});
test('reborn level0 character remains equipped and can fight before releveling',()=>{const g=game(),s=g.save();s.levels[19]=0;s.rebirths={benitsubu:3};g.set(s);g.open('team');g.click('characterDetail','19');g.click('equip','19');g.open('story');g.click('start');assert.equal(g.save().combat.team[0],19);assert.ok(g.save().combat.life[19]>0);g.cast('slash');assert.equal(g.save().combat.phase,'casting')});
test('material shortage offers the largest current pack and purchases directly once without an order dialog',()=>{
 const g=game(),s=g.save();s.coins=1e8;s.materials=0;g.set(s);let notice,dismisses=0,bursts=0;g.ctx.window.MushroomUI={materialNotice(meta,buy,close){notice={meta,buy,close}},dismissMaterialNotice(){dismisses++;notice.close()},coinSpend(){bursts++}};g.open('upgrade');g.click('pick','19');g.click('upgrade');assert.ok(notice);assert.equal(g.dialog.open,false);const max=Math.max(...g.ctx.MUSHROOM_CONFIG.shopCatalog.filter(o=>o.rewards?.materials).map(o=>o.rewards.materials));assert.ok(notice.meta.amount>0&&notice.meta.amount<=max);assert.equal(notice.meta.canBuy,true);const before=g.save(),button={getBoundingClientRect:()=>({left:40,top:50,width:60,height:30})};notice.buy(button);assert.equal(g.save().materials,before.materials+notice.meta.amount);assert.equal(g.save().coins,before.coins-notice.meta.price);assert.equal(bursts,1);assert.equal(dismisses,1);assert.equal(g.dialog.open,false);const paid=g.save().coins;notice.buy(button);assert.equal(g.save().coins,paid);assert.equal(bursts,1);
});
test('expired material notice cannot charge, and failed upgrades do not scatter coins',()=>{
 const g=game(),s=g.save();s.coins=1e8;s.materials=0;g.set(s);let notice,bursts=0;g.ctx.window.MushroomUI={materialNotice(meta,buy,close){notice={meta,buy,close}},dismissMaterialNotice(){notice.close()},coinSpend(){bursts++}};g.open('upgrade');g.click('pick','19');g.click('upgrade');assert.equal(bursts,0);const before=JSON.stringify(g.save());g.setTime(g.ctx.MUSHROOM_CONFIG.shopRotation.refreshMs+1);const coins=g.save().coins;notice.buy({getBoundingClientRect:()=>({left:0,top:0,width:20,height:20})});assert.equal(g.save().coins,coins);assert.equal(bursts,0);
});
test('successful coin spending emits from clicked buttons, including upgrade that earns a level reward',()=>{
 const g=game(),s=g.save();s.coins=1e8;s.materials=100;s.xp=39;g.set(s);let origin=null,count=0;g.ctx.window.MushroomUI={coinSpend(p){origin=p;count++},materialNotice(){}};g.open('upgrade');g.click('pick','19');g.page.addEventListener=()=>{};g.page.querySelector=()=>null;
 // Public click path captures the origin before rendering replaces the button.
 g.click('upgrade','',{getBoundingClientRect:()=>({left:100,top:200,width:40,height:20})});assert.equal(count,1);assert.equal(origin.x,120);assert.equal(origin.y,210);
 g.open('shop');const offer=g.ctx.MUSHROOM_CONFIG.shopCatalog.find(o=>o.id==='potion');for(let i=0;i<100;i++){g.setTime(i*g.ctx.MUSHROOM_CONFIG.shopRotation.refreshMs);g.open('shop');if(g.page.innerHTML.includes('data-v="potion"'))break}g.click('offer','potion');assert.equal(count,1);g.click('cancel');assert.equal(count,1);g.click('offer','potion');g.click('buy');assert.equal(count,2);
});
test('fifteen trait previews show bespoke art and never change selected traits, currency, or mastery',()=>{
 const g=game(),s=g.save();s.xp=19**2*g.ctx.MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;s.proficiency={benitsubu:{xp:100,choices:{slash:'focus'}}};g.set(s);g.open('branches');assert.equal((g.page.innerHTML.match(/data-do="previewBranch"/g)||[]).length,15);assert.equal((g.page.innerHTML.match(/class="trait-card-art/g)||[]).length,15);const before=g.save();for(const key of ['slash:focus','slash:ricochet','slash:keen','circle:fortify','circle:mend','circle:lunar','v:storm','v:charged','v:shatter','slash:siphon','slash:echo','circle:aegis','circle:sanctuary','v:nova','v:comet']){g.click('previewBranch',key);assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/trait-preview-arena/);assert.equal(JSON.stringify(g.save()),JSON.stringify(before));g.click('closeBranchPreview');assert.equal(g.dialog.open,false)}
});
test('mastery detail shows numeric XP, remaining threshold and two selected traits per spell',()=>{
 const g=game(),s=g.save();s.xp=19**2*g.ctx.MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;s.proficiency={benitsubu:{xp:299,choices:{slash:'focus'}}};g.set(s);g.open('team');g.click('characterDetail','19');assert.match(g.dialog.innerHTML,/mastery-detail/);assert.match(g.dialog.innerHTML,/>299<\/b>/);assert.match(g.dialog.innerHTML,/300まであと 1/);g.click('closeCharacter');const updated=g.save();updated.proficiency.benitsubu.xp=300;g.set(updated);g.open('branches');g.click('branchPick','19:slash:keen');assert.deepEqual(Array.from(g.save().proficiency.benitsubu.choices.slash),['focus','keen']);g.click('branchPick','19:slash:echo');assert.deepEqual(Array.from(g.save().proficiency.benitsubu.choices.slash),['focus','keen']);g.open('team');g.click('characterDetail','19');assert.match(g.dialog.innerHTML,/一極の刃 ＋ 急所の刃/);assert.match(g.dialog.innerHTML,/各技2特性を選択可能/);
});
test('old 40-10 completion resumes at41-1 with collection and claims intact;80-0 is the new final clear',()=>{
 const old=game().save();delete old.campaignVersion;old.completed=true;old.stage=400;old.claims['stage-400']=true;old.proficiency={benitsubu:{xp:350,choices:{slash:'focus'}}};const resumed=game(old);assert.equal(resumed.save().stage,401);assert.equal(resumed.save().completed,false);assert.equal(resumed.save().claims['stage-400'],true);assert.equal(resumed.save().proficiency.benitsubu.xp,350);resumed.open('story');assert.match(resumed.page.innerHTML,/41-1/);
 const g=game(),s=g.save();s.stage=790;s.levels[19]=40;g.set(s);g.ctx.MUSHROOM_CONFIG.stages[789].hp=10;g.ctx.MUSHROOM_CONFIG.stages[789].atk=1;g.open('story');g.click('start');g.hit();g.hit();assert.equal(g.save().completed,true);assert.equal(g.save().stage,790);assert.doesNotMatch(g.page.innerHTML,/data-do="nextStage"/);
});
test('repeat summon keeps the previous banner and single, ten or gold mode; animation double taps cannot spend again',()=>{
 for(const [action,mode,wallet,cost]of [['draw','single','tickets',1],['drawTen','ten','tickets',10],['goldDraw','gold','goldTickets',1]]){const g=game(undefined,()=>.999999),s=g.save();s.tickets=30;s.goldTickets=3;g.set(s);for(let n=0;n<100;n++){g.setTime(10000+n*300000);if(!g.ctx.MushroomEvents.has('refund'))break}g.open('summon');g.click(action,'music');assert.equal(g.save().lastSummon.summonMode,mode);g.click('skipReveal');assert.match(g.page.innerHTML,/もう一度引く/);assert.doesNotMatch(g.page.innerHTML,/編成する/);const before=g.save()[wallet];g.click('repeatSummon');assert.equal(g.save()[wallet],before-cost);assert.equal(g.save().lastSummon.bannerId,'music');assert.equal(g.save().lastSummon.summonMode,mode);const paid=g.save()[wallet];g.click('repeatSummon');assert.equal(g.save()[wallet],paid)}
});
test('repeat summon rechecks insufficient tickets and new year expiry before spending',()=>{
 const g=game(undefined,()=>.999999),s=g.save();s.tickets=1;g.set(s);g.open('summon');g.click('draw','music');g.click('skipReveal');const pulls=g.save().pulls.music;g.click('repeatSummon');assert.equal(g.save().tickets,0);assert.equal(g.save().pulls.music,pulls);
 const ny=game(undefined,()=>.999999),state=ny.save();state.goldTickets=3;state.eventTickets=3;ny.set(state);ny.setTime(ny.ctx.MUSHROOM_CONFIG.newYear.startAt);ny.open('summon');ny.click('goldDraw','newyear');ny.click('skipReveal');const gold=ny.save().goldTickets;ny.setTime(ny.ctx.MUSHROOM_CONFIG.newYear.endAt);ny.click('repeatSummon');assert.equal(ny.save().goldTickets,gold);assert.equal(ny.save().eventTickets,3);assert.match(ny.page.innerHTML,/終了/);
});
test('SUMMON TACTICS moves below all formation content after OK and stays there after reopening and reloading',()=>{
 const g=game();g.open('team');assert.ok(g.page.innerHTML.indexOf('SUMMON TACTICS')<g.page.innerHTML.indexOf('team-strength'));assert.match(g.page.innerHTML,/data-do="ackTeamTactics"/);const team=JSON.stringify(g.save().team);g.click('ackTeamTactics');assert.equal(g.save().teamTacticsAcknowledged,true);assert.ok(g.page.innerHTML.indexOf('SUMMON TACTICS')>g.page.innerHTML.lastIndexOf('強化へ'));assert.doesNotMatch(g.page.innerHTML,/data-do="ackTeamTactics"/);assert.equal(JSON.stringify(g.save().team),team);g.open('home');g.open('team');assert.ok(g.page.innerHTML.indexOf('SUMMON TACTICS')>g.page.innerHTML.indexOf('所持キャラクター'));const resumed=game(g.save());resumed.open('team');assert.ok(resumed.page.innerHTML.indexOf('SUMMON TACTICS')>resumed.page.innerHTML.lastIndexOf('強化へ'));
});
test('team shows finite rarity rail and stacked inventory; luck is only consumed once after confirmation',()=>{
 const g=game();let s=g.save();s.luckItems={2:3,4:0,8:2,16:0};g.ctx.MushroomLucky.grantBlock(s,{tier:'rare'},()=>.99);g.ctx.MushroomLucky.grantBlock(s,{tier:'rare'},()=>.99);g.set(s);g.open('team');assert.match(g.page.innerHTML,/roster-rail/);assert.match(g.page.innerHTML,/data-do="rosterJump"/);assert.match(g.page.innerHTML,/stack-count">×2/);assert.match(g.page.innerHTML,/data-do="rosterHome"/);
 g.click('luckPreview','8');assert.equal(g.dialog.open,true);assert.match(g.dialog.innerHTML,/ラック ×8 を使いますか/);assert.equal(g.save().luckItems[8],2);g.click('cancelLuck');assert.equal(g.save().luckItems[8],2);g.click('luckPreview','8');g.click('activateLuck','8');assert.equal(g.dialog.open,false);assert.equal(g.save().luckItems[8],1);assert.equal(g.save().luckFactor,8);g.click('activateLuck','8');assert.equal(g.save().luckItems[8],1);
});

test('only live facilities can be entered, including by direct link and after expiry',()=>{
 const g=game(),X=g.ctx.MushroomExpansion;
 for(const [id,label] of Object.entries({adventvoyage:'聖樹竜ノエル',characterfusion:'胞子フュージョン工房',blockfusion:'変異なしブロック',livecodes:'festival-code'})){
  let now=Date.UTC(2027,1,1),room;
  for(let i=0;i<3000&&!room;i++,now+=300000)room=X.opened(now).find(e=>e.id===id);
  assert.ok(room);g.setTime(room.start);g.ctx.window.openGame('eventHub',id);assert.ok(g.page.innerHTML.includes(label));
  if(id==='characterfusion'){const before=JSON.stringify(g.save());g.click('festivalPrepare','character:19');assert.ok(g.dialog.open);assert.equal(JSON.stringify(g.save()),before)}
  g.setTime(room.end);assert.equal(g.dialog.open,false);assert.equal(g.page.dataset.view,'events');
  g.ctx.window.openGame('eventHub',id);assert.equal(g.page.dataset.view,'events');
 }
});
test('posting selection previews the course without starting it; launch enters selected event',()=>{
 const g=game();g.open('story');const e=g.ctx.MushroomEvents.stageCurrent(10000)[0];
 const delays=[],scrolls=[];
 g.ctx.setTimeout=(fn,delay)=>{delays.push({fn,delay});return delays.length-1};
 g.ctx.clearTimeout=i=>{if(delays[i])delays[i].cancelled=true};
 g.page.querySelector=selector=>selector==='.contract .g-btn'?{scrollIntoView:args=>scrolls.push(args)}:null;
 g.click('notice',e.key);assert.ok(!g.save().combat);assert.ok(g.page.innerHTML.includes('data-do="eventStart" data-v="'+e.id+'"'));
 assert.equal(scrolls.length,0);
 assert.equal(delays.at(-1).delay,1000);
 delays.at(-1).fn();
 assert.equal(scrolls[0].block,'center');
 assert.ok(!g.save().combat);
 g.click('eventStart',e.id);assert.equal(g.save().combat.eventId,e.id)
});
test('team can claim a completed fusion outside the event and returns from its reveal',()=>{
 const g=game(),s=g.save(),index=g.ctx.MUSHROOM_CONFIG.characters.findIndex(c=>c.id==='fuse-1');
 s.festival.spore={endsAt:20000,reward:index,candidates:[{i:index,weight:100}]};
 g.set(s);g.setTime(19999);g.open('team');
 assert.match(g.page.innerHTML,/data-fusion-ready="false"/);
 assert.doesNotMatch(g.page.innerHTML,/data-do="claimFusion"/);
 g.click('claimFusion');assert.ok(g.save().festival.spore);
 g.setTime(20000);g.open('team');assert.match(g.page.innerHTML,/data-fusion-ready="true"/);
 g.click('claimFusion');assert.equal(g.page.dataset.view,'fusionReveal');
 assert.match(g.page.innerHTML,/fusion-sparks/);
 assert.equal(g.save().levels[index],1);
 assert.equal(g.save().festival.spore,undefined);
 g.click('go','team');assert.equal(g.page.dataset.view,'team');
 assert.doesNotMatch(g.page.innerHTML,/data-do="claimFusion"/);
});
test('news shows all releases in descending order with older entries collapsed',()=>{
 const g=game();g.open('news');
 assert.match(g.page.innerHTML,/アップデート履歴/);
 const versions=Array.from(g.page.innerHTML.matchAll(/<small>第(\d+)版<\/small>/g),m=>Number(m[1]));
 assert.deepEqual(versions,Array.from({length:108},(_,i)=>108-i));
 assert.match(g.page.innerHTML,/<details class="news-archive">/);
});
test('party order arrows swap two slots, retain ownership, and save immediately',()=>{
 const g=game(),s=g.save();s.levels[0]=3;s.team=[19,0,null];g.set(s);g.open('team');
 assert.match(g.page.innerHTML,/data-do="moveParty" data-v="1"/);
 g.click('moveParty','1');
 assert.deepEqual(Array.from(g.save().team),[0,19,null]);
 g.click('moveParty','2');
 assert.deepEqual(Array.from(g.save().team),[0,null,19]);
 assert.equal(g.save().levels[0],3);
});
test('leaving the hunt record dismisses it before returning home',()=>{
 const g=game(),s=g.save();s.lastHunt={pending:true,clears:1,rewards:{coins:100},reason:'manual'};g.set(s);
 g.open('home');
 assert.equal(g.page.dataset.view,'huntEnd');
 g.open('team');assert.equal(g.save().lastHunt.pending,false);
 g.open('home');assert.equal(g.page.hidden,true);
 g.open('huntEnd');assert.equal(g.page.hidden,true);
});

test('closing the page while the hunt record is open marks it read in the save',()=>{
 const g=game(),s=g.save();s.lastHunt={pending:true,clears:1,rewards:{coins:100},reason:'manual'};g.set(s);
 g.open('home');assert.equal(g.page.dataset.view,'huntEnd');
 g.leavePage();assert.equal(g.save().lastHunt.pending,false);
 const returned=game(g.save());returned.open('home');assert.equal(returned.page.hidden,true);
});

test("trail milestones are retroactive, one-time and award no tickets",()=>{
 const g=game(),s=g.save();g.open("story");
 assert.match(g.page.innerHTML,/次の目標　1-5/);
 g.click("claimTrail","1-5");assert.equal(g.save().claims["trail-1-5"],undefined);
 s.stage=6;g.set(s);g.open("story");
 assert.match(g.page.innerHTML,/1-5 クリア報酬/);
 const before=g.save();
 g.click("claimTrail","1-5");
 assert.equal(g.save().materials,before.materials+25);
 assert.equal(g.save().potions,before.potions+2);
 assert.equal(g.save().tickets,before.tickets);
 g.click("claimTrail","1-5");
 assert.equal(g.save().materials,before.materials+25);
});

test("trail support unlocks after two recorded defeats and stops after three claims",()=>{
 const g=game(),s=g.save();
 s.resolve={"story-0":1};g.set(s);g.open("story");
 assert.doesNotMatch(g.page.innerHTML,/支援を受け取る/);
 for(const index of [0,1,2,3]){
  const current=g.save();current.stage=index+1;current.resolve["story-"+index]=2;g.set(current);g.open("story");
  const before=g.save().potions;
  g.click("claimTrail","support");
  assert.equal(g.save().potions,before+(index<3?3:0));
  g.click("claimTrail","support");
  assert.equal(g.save().potions,before+(index<3?3:0));
 }
});

test("an actual party reorder completes daily, weekly and permanent missions independently",()=>{
 const g=game(),state=g.save();
 state.team=[19,null,null];g.set(state);
 g.open("team");g.click("slot","0");g.click("moveParty","1");
 assert.equal(g.save().activityTotals.partyChanges,1);
 g.open("daily");assert.match(g.page.innerHTML,/data-v="expedition-partyChanges"/);
 const before=g.save().materials;g.click("dailyClaim","expedition-partyChanges");
 assert.equal(g.save().materials,before+3);
 g.click("dailyClaim","expedition-partyChanges");assert.equal(g.save().materials,before+3);
 g.open("missions");assert.match(g.page.innerHTML,/data-do="claim" data-v="expedition-partyChanges-1"/);
 g.click("claim","expedition-partyChanges-1");assert.equal(g.save().materials,before+9);
 g.setTime(86400000);
 g.open("daily");assert.doesNotMatch(g.page.innerHTML,/data-v="expedition-partyChanges"/);
});

test("the tenth eligible win displays and deposits the spore gold ticket immediately",()=>{
 const g=game(),C=g.ctx.MUSHROOM_CONFIG,E=g.ctx.MushroomEvents;
 const when=require('./helpers/event-time.cjs')(C,E);
 const s=g.save();s.sporeStoryClears=9;s.levels[19]=40;C.characters[19].atk=1e8;
 g.set(s);g.setTime(when('spore'));g.open('story');g.click('start');g.hit();g.hit();
 assert.equal(g.save().combat.won,true);
 assert.equal(g.save().combat.rewards.goldTickets,1);
 assert.equal(g.save().goldTickets,s.goldTickets+1);
 assert.equal(g.save().sporeStoryClears,0);
});

test("a visible strawberry gift reveals one new character on the eighth tap",()=>{
 const g=game(),E=g.ctx.MushroomEvents;
 const when=require("./helpers/event-time.cjs")(g.ctx.MUSHROOM_CONFIG,E);
 const event=E.current(when("strawberry")).find(e=>e.id==="strawberry");
 const display={},gift={id:"strawberry-gift",hidden:true,style:{setProperty(){}},querySelector:()=>display};
 const doc=g.ctx.document,query=doc.querySelector;
 doc.getElementById=id=>id==="strawberry-gift"?gift:g.page;
 doc.querySelector=selector=>selector==="dialog[open]"?null:query(selector);
 g.ctx.window.innerWidth=360;
 g.open("home");g.setTime(event.start+120000);
 assert.equal(gift.hidden,false);
 for(let i=0;i<7;i++)gift.onclick();
 assert.equal(display.textContent,"タップ 7 / 8");
 assert.notEqual(g.page.dataset.view,"strawberryReveal");
 gift.onclick();
 assert.equal(gift.hidden,true);
 assert.equal(g.page.dataset.view,"strawberryReveal");
 assert.match(g.page.innerHTML,/ストロベリー限定/);
 assert.equal(g.save().festival.lastStrawberryGift,event.start+120000);
});
