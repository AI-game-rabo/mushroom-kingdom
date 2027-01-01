(function(root){
"use strict";
const config=root.MUSHROOM_CONFIG;
config.liveEventSettings={epoch:Date.UTC(2026,0,1),refundEvery:5,refundCap:3,starBase:.01,starEvent:.15,magmaBase:.01,magmaEvent:.12,starAttack:1.3,magmaHealth:1.8};
config.liveEvents=[
 {id:"research",name:"博士の研究",offset:0,duration:40,period:180,description:"強化素材の必要数が50%OFF（端数切上げ）。"},
 {id:"star",name:"スターイベント",offset:20,duration:40,period:180,description:"召喚時のスター変異率 1% → 15%。攻撃力1.3倍。"},
 {id:"luck2",name:"ラック×2",offset:0,duration:30,period:240,luck:2,description:"全ガチャのレア・レジェンダリー・シークレットの抽選重みが2倍。"},
 {id:"luck4",name:"ラック×4",offset:60,duration:30,period:240,luck:4,description:"全ガチャの上位レア度の抽選重みが4倍。"},
 {id:"luck8",name:"ラック×8",offset:120,duration:30,period:240,luck:8,description:"全ガチャの上位レア度の抽選重みが8倍。"},
 {id:"magma",name:"マグマイベント",offset:50,duration:40,period:180,description:"召喚時のマグマ変異率 1% → 12%。HP1.8倍。"},
 {id:"rewards",name:"報酬2倍イベント",offset:80,duration:40,period:180,description:"ボス撃破時のコイン・強化素材・経験値が2倍。倍率の重複加算はありません。"},
 {id:"refund",name:"チケット還元イベント",offset:110,duration:40,period:180,description:"通常券で5回召喚ごとに1枚還元。1開催あたり最大3枚。ゴールドチケットは対象外。"},
 {id:"spore",name:"胞子の森",offset:140,duration:40,period:180,description:"開催中に未クリアのストーリーを10ステージ進めるごとにゴールドチケット1枚。途中の進捗は次回開催に持ち越せます。"}
];
Object.assign(config.liveEventSettings,{spaceBase:.005,spaceEvent:.1,spaceAttack:1.4,spaceReward:1.25});
config.liveEvents.push(
 {id:"rewards3",name:"討伐報酬3倍イベント",description:"ボス撃破のコイン・強化素材・経験値が3倍。2倍イベントと重なると3倍を適用。"},
 {id:"goldmissions",name:"ゴールドチケットミッションイベント",description:"開催中だけ、ボス3体・召喚5回・強化3回の特別ミッションが登場。各ゴールドチケット1枚。"},
 {id:"legendary",name:"レジェンダリーイベント",description:"開催中の通常券10連召喚は10枠目がレジェンダリー確定。1〜9枠は通常抽選。"},
 {id:"space",name:"スペースイベント",description:"召喚時のスペース変異率0.5% → 10%。攻撃1.4倍、出撃中の仲間にいると討伐コイン1.25倍（人数で重複しません）。"}
);
config.liveEvents.forEach((event,i)=>{
 event.offset=event.id==="legendary"?0:event.id==="space"?55:i*5;event.period=60;event.duration=25;
 event.art="art/events/"+event.id+".webp";
 if(event.luck)event.description+=" ラックが重なると最大倍率だけ適用。";
});

for(const [i,[id,name,description]]of [
 ["herbmarket","薬草市","ショップの回復薬を含む商品が50%OFF。ほかのセールとは割引率の大きい方を適用。"],
 ["smithfestival","鍛冶祭","仲間の強化に必要なコインが半額。素材の必要数は変わりません。"],
 ["jobrush","バイト大繁盛","開催中に出発したバイトのコイン・素材報酬が2倍。出発時の報酬を受取まで保持。"],
 ["trainingfestival","修練祭","ストーリー討伐で得られるプレイヤー経験値が1.5倍。"],
 ["guardiansblessing","守護の祝福","開催中に開始した討伐は、味方全員が最大HPの20%分の結界を得て開始。"],
 ["precisionfestival","精密魔法祭","攻撃技のクリティカル率が10ポイント増加。通常攻撃力や敵の強さは変わりません。"]
].entries())config.liveEvents.push({id,name,description,offset:2+i*10,period:60,duration:20,art:"art/events/"+id+".webp"});

const eventDurations={luck2:5,luck4:5,luck8:5,refund:5,guardiansblessing:5,precisionfestival:5,research:15,star:15,magma:15,smithfestival:15,herbmarket:15,rewards:20,rewards3:20,trainingfestival:20,jobrush:20};
config.liveEvents.forEach(event=>{event.duration=eventDurations[event.id]||25;event.period=event.duration;event.offset=0});

function occurrence(event,now=Date.now()){
 const period=event.period*60000;
 const base=config.liveEventSettings.epoch+event.offset*60000;
 const start=base+Math.floor((now-base)/period)*period;
 const end=start+event.duration*60000;
 return {...event,start,end,active:now>=start&&now<end,next:start+period,key:event.id+"-"+start};
}
function hash(text){let n=2166136261;for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0)/4294967296}
function regularEventLimit(now=Date.now()){
 const hour=new Date(now+9*3600000).getUTCHours();return hour>=11&&hour<14?6:4;
}
function scheduleHash(key){let n=Math.floor(hash(key)*4294967296);n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296}
const rainbowDragon={id:"rainbowdragon",name:"レインボードラゴンイベント",duration:40,
 art:"art/events/rainbow-dragon-festival.webp",icon:"art/ui/rainbow-dragon.webp",color:"#f5aeff",
 family:"rainbow",kind:"star",description:"限定召喚が開放。仲間にレインボードラゴン変異が付くチャンスと、限定ラッキーブロックが登場。"};
const candyEvent={id:"candy",name:"キャンディイベント",duration:40,
 art:"art/events/candy-festival.webp",icon:"art/events/candy.webp",color:"#ff81b8",family:"rainbow",kind:"star",
 description:"限定召喚が開放。キャンディ変異と、イベント限定の全10体が候補のラッキーブロックが登場。"};
const orangeEvent={id:"orange",name:"オレンジイベント",duration:40,
 art:"art/events/orange-cover.webp",icon:"art/ui/orange-mutation.webp",color:"#ffab37",family:"royal",
 description:"オレンジガチャが開放。限定シークレット9体は合計0.25%、ゴールドチケットで確定。仲間の獲得時に15%でオレンジ変異（攻撃力×2・HP×2.5）。"};
function limitedEventWindow(event,now,offset){
 const dayStart=Date.parse(dailyKey(now)+"T00:00:00+09:00");
 const interval=4*3600000,origin=dayStart+offset*3600000;
 const evening=dayStart+20*3600000,duration=40*60000;
 const featured=Math.floor(dayStart/86400000)%2===0?rainbowDragon:candyEvent;
 const eveningActive=now>=evening&&now<evening+duration&&event===featured;
 const start=eveningActive?evening:origin+Math.floor((now-origin)/interval)*interval;
 const end=start+duration;
 return now<end?{...event,start,end,next:end,active:true,key:event.id+"-"+start}:null;
}
const rainbowWindow=now=>limitedEventWindow(rainbowDragon,now,1);
const candyWindow=now=>limitedEventWindow(candyEvent,now,3);
const orangeWindow=now=>limitedEventWindow(orangeEvent,now,2);
const currentLimited=now=>rainbowWindow(now)||candyWindow(now)||orangeWindow(now);
function summonWindow(id,now=Date.now()){
 if(id==="rainbowdragon")return rainbowWindow(now);
 if(id==="candy")return candyWindow(now);
 if(id==="orange")return orangeWindow(now);
 return null;
}
function normalCurrent(now=Date.now()){
 const date=dailyKey(now),dayStart=Date.parse(date+"T00:00:00+09:00"),dayEnd=dayStart+86400000,minute=60000;
 const special=root.MushroomEvents?.specialDay?.(now),events=special?[special]:[];
 const group=duration=>config.liveEvents.filter(e=>e.duration===duration).slice().sort((a,b)=>scheduleHash(date+"-"+a.id)-scheduleHash(date+"-"+b.id));
 function slot(duration,start,counter,lane=0,until=dayEnd){
  let pool=group(duration);
  if(duration===5){const lucky=pool.filter(e=>e.luck),normal=pool.filter(e=>!e.luck);pool=scheduleHash("luck-slot-"+start)<.07?lucky:normal;}
  // Disjoint lanes keep overlapping events distinct and stable until their end.
  if(duration===20||duration===25)pool=pool.filter((_,i)=>i%(duration===20?2:3)===lane);
  if(!pool.length)return;const event=pool[((counter%pool.length)+pool.length)%pool.length],end=Math.min(start+duration*minute,until);
  if(now<start||now>=end)return;
  events.push({...event,start,end,duration:(end-start)/minute,next:end,active:true,key:event.id+"-"+start});
 }
 for(const duration of [5,15]){const counter=Math.floor((now-dayStart)/(duration*minute));slot(duration,dayStart+counter*duration*minute,counter);}
 const counter=Math.floor((now-dayStart)/(45*minute)),start=dayStart+counter*45*minute,short=now<start+20*minute;
 const limited=currentLimited(now);
 if(limited)events.push(limited);
 slot(short?20:25,short?start:start+20*minute,counter);
 // The fourth slot is the all-day draw, or an ordinary 25-minute event.
 if(!special){const n=Math.floor((now-dayStart)/(25*minute));slot(25,dayStart+n*25*minute,n,1);}
 if(regularEventLimit(now)===6){
  const from=dayStart+11*3600000,to=dayStart+14*3600000;
  for(const duration of [20,25]){const n=Math.floor((now-from)/(duration*minute));slot(duration,from+n*duration*minute,n,duration===20?1:2,to);}
 }
 return events;
}

config.megaEvents={unlockMs:10*60*1000,staggerMs:6000,durationMs:5*60*1000,count:8};
let megaState=null;
function megaStatus(now=Date.now()){
 const active=!!megaState&&now>=megaState.start&&now<megaState.end;
 return {active,start:megaState?.start||0,end:megaState?.end||0,count:active?megaState.events.filter(e=>now>=e.start&&now<e.end).length:0,total:config.megaEvents.count};
}
function startMega(start=Date.now(),now=start){
 if(megaStatus(now).active)return {...megaState,events:megaState.events.map(e=>({...e}))};
 const settings=config.megaEvents,end=start+(settings.count-1)*settings.staggerMs+settings.durationMs;
 if(!Number.isFinite(start)||start>now||now>=end)return null;
 const regular=config.liveEvents.filter(e=>!e.luck).slice().sort((a,b)=>scheduleHash('mega-'+start+'-'+a.id)-scheduleHash('mega-'+start+'-'+b.id));
 const lucky=config.liveEvents.filter(e=>e.luck);if(scheduleHash('mega-luck-'+start)<.07&&lucky.length)regular.splice(settings.count-1,0,lucky[Math.floor(scheduleHash('mega-luck-type-'+start)*lucky.length)]);
 const events=regular.slice(0,settings.count).map((event,i)=>{const at=start+i*settings.staggerMs;return {...event,start:at,end:at+settings.durationMs,next:at+settings.durationMs,duration:settings.durationMs/60000,active:true,mega:true,key:'mega-'+start+'-'+event.id}});
 megaState={start,end,events};return {...megaState,events:events.map(e=>({...e}))};
}
function eventLimit(now=Date.now()){return megaStatus(now).active?config.megaEvents.count:regularEventLimit(now)+(currentLimited(now)?1:0)}
function current(now=Date.now()){
 const normal=normalCurrent(now);if(!megaStatus(now).active)return normal;
 const boosted=megaState.events.filter(e=>now>=e.start&&now<e.end),daily=normal.filter(e=>e.id==='luckyday'||!!summonWindow(e.id,now));
 const selected=[...daily,...boosted],seen=new Set(selected.map(e=>e.id)),cap=Math.min(config.megaEvents.count,Math.max(regularEventLimit(now),selected.length));
 return [...selected,...normal.filter(e=>!seen.has(e.id))].slice(0,cap);
}

function stageCurrent(now=Date.now()){
 const period=config.eventStageSettings.refreshMs,start=Math.floor(now/period)*period;
 const count=1+Math.floor(hash("stage-count-"+start)*config.eventStageSettings.maxActive);
 return config.eventStages.slice().sort((a,b)=>hash(a.id+start)-hash(b.id+start)).slice(0,count)
 .map(e=>({...e,start,end:start+period,key:e.id+"-"+start}));
}
function legendCurrent(now=Date.now()){
 const period=config.legendStageSettings.refreshMs,start=Math.floor(now/period)*period;
 return config.legendStages.slice().sort((a,b)=>hash("legend-"+a.id+start)-hash("legend-"+b.id+start))
 .slice(0,config.legendStageSettings.maxActive).map(e=>({...e,start,end:start+period,key:e.id+"-"+start}));
}
function nextEvent(now=Date.now()){
 const pending=megaStatus(now).active?megaState.events.find(e=>e.start>now&&current(e.start).some(active=>active.key===e.key)):null;
 const currentIds=new Set(current(now).map(e=>e.key));
 for(let time=(Math.floor(now/300000)+1)*300000;time<=now+3600000;time+=300000){
  const added=current(time).filter(e=>!currentIds.has(e.key));
  if(added.length){if(pending&&pending.start<time)return {time:pending.start,names:pending.name,art:pending.art};return {time,names:added.map(e=>e.name).join("・"),art:added[0].art};}
 }
 if(pending)return {time:pending.start,names:pending.name,art:pending.art};
 return {time:now+300000,names:"イベント更新",art:"art/events/research.webp"};
}
function has(id,now){return current(now).some(e=>e.id===id)}
function rates(banner,now=Date.now(),personalLuck=1){
 const luck=banner.ignoreLuck?1:Math.max(1,personalLuck,...current(now).map(e=>e.luck||1));
 const entries=Object.entries(banner.rates||config.rarityRates).map(([id,value])=>[id,value*(id==="common"?1:luck)]);
 const total=entries.reduce((sum,v)=>sum+v[1],0);
 return Object.fromEntries(entries.map(([id,value])=>[id,value/total*100]));
}
function newYearActive(now=Date.now()){return now>=config.newYear.startAt&&now<config.newYear.endAt}
function newYearState(now=Date.now()){return now<config.newYear.startAt?"upcoming":now<config.newYear.endAt?"active":"ended"}
function recordActivity(save,metric,amount=1,now=Date.now()){
 const lifetime=save.activityTotals||=(Object.create(null));
 lifetime[metric]=(lifetime[metric]||0)+amount;
 const date=dailyKey(now);
 if(save.activityDay?.date!==date)save.activityDay={date,counts:{}};
 const daily=save.activityDay.counts;
 daily[metric]=(daily[metric]||0)+amount;
 const progress=(save.eventProgress||={})[weekWindow(now).key]||={};
 progress[metric]=(progress[metric]||0)+amount;
}
function recordProgress(save,metric,now=Date.now()){
 recordActivity(save,metric,1,now);
 const event=current(now).find(e=>e.id==="goldmissions");
 const keys=[...(event?[event.key]:[]),...(newYearActive(now)?[config.newYear.id,config.newYear.id+"-"+weekWindow(now).key]:[])];
 for(const key of keys){
  const progress=save.eventProgress[key]||(save.eventProgress[key]={wins:0,pulls:0,upgrades:0});
  progress[metric]=(progress[metric]||0)+1;
 }
}
function weekWindow(now=Date.now()){
 const local=new Date(now+9*3600000),weekday=(local.getUTCDay()+6)%7;
 const start=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate()-weekday)-9*3600000;
 return {key:'week-'+new Date(start+9*3600000).toISOString().slice(0,10),start,end:start+7*86400000};
}
function dailyKey(now=Date.now()){return new Date(now+9*3600000).toISOString().slice(0,10)}
function owns(save,i){return !!config.characters[i]&&((save.levels[i]||0)>0||(save.rebirths?.[config.characters[i].id]||0)>0)}
function normalize(save){
 save.rebirths=save.rebirths||{};
 for(const key of Object.keys(save.rebirths))save.rebirths[key]=Math.min(config.rebirth.max,Math.max(0,Math.floor(Number(save.rebirths[key])||0)));
 save.mutations=save.mutations||{};
 if(save.levels)save.levels=save.levels.map(level=>Math.min(config.upgrade.maxLevel,Math.max(0,Math.floor(Number(level)||0))));
 save.duplicateCounts=save.duplicateCounts||{};
 save.evolutions=save.evolutions||{};
 save.eventProgress=save.eventProgress||{};
 save.goldTickets=save.goldTickets||0;
 save.eventTickets=save.eventTickets||0;
 save.jobLevels=save.jobLevels||{};save.combatStats=save.combatStats||{};save.resolve=save.resolve||{};save.medals=save.medals||{};
 save.goldMilestones=save.goldMilestones||{};
 save.eventRefund=save.eventRefund||{};
 const key=dailyKey();
 if(!save.daily||save.daily.date!==key)save.daily={date:key,wins:0,pulls:0,upgrades:0,claims:{}};
 return save;
}
root.MushroomEvents={rainbowWindow,candyWindow,summonWindow,startMega,megaStatus,hash,occurrence,current,has,rates,dailyKey,weekWindow,owns,normalize,recordProgress,recordActivity,stageCurrent,eventLimit,nextEvent,legendCurrent,newYearActive,newYearState};
if(typeof module==="object")module.exports=root.MushroomEvents;
})(globalThis);
