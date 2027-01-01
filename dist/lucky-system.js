(function(root){
'use strict';
const C=root.MUSHROOM_CONFIG,E=root.MushroomEvents;
C.mutationTypes={star:{icon:'art/ui/mutation-star.png',name:'スター',color:'#ffe27a',effect:'攻撃 ×1.3'},magma:{icon:'art/ui/mutation-magma.png',name:'マグマ',color:'#ff8156',effect:'HP ×1.8'},space:{icon:'art/ui/mutation-space.png',name:'スペース',color:'#c7a4ff',effect:'攻撃 ×1.4・討伐コイン ×1.25'}};
C.lucky={dropRate:.08,eventDropRate:.20,mutatedSecretRate:.05,dayEventBlockRate:.01,dayChance:.25,cost:1,weights:{rare:72,legendary:25,secret:3},dayWeights:{rare:40,legendary:30,secret:10,mutant:20},pools:{rare:['new1','new2','new3','new4','new5','new6','new7','new8','new9','new10'],legendary:['new17','new18','new19','new20','new21','new22','new23','new24','new25','new26'],secret:['music1','music2','music3','music4','music5','music6','music7','music8','music9','music10','god1','god2','god3','god4','god5']}};
C.banners.push({id:'luckyblock',name:'ラッキーブロックガチャ',cost:1,wallet:'eventTickets',lucky:true,ignoreLuck:true,cover:'art/lucky/banner.webp',description:'ラッキーデー限定・イベント券でブロックを召喚。1%でキャンディかレインボードラゴンのイベントラッキーブロックが出現。編成画面で長押しして開封。'});
const definitions=[['mutationfossil','変異付与イベント','ショップに種類の分かる変異付与化石と3個セットが登場。強化画面で選んだ仲間へ付与。アイテムはイベント終了後も使用可能。'],['luckyblocks','ラッキーブロックイベント','通常召喚のブロック排出が8%から20%に。ショップにブロックパックが登場。'],['packfestival','パックイベント','ショップ6枠すべてがお得なパックに。全パック30%OFF、ラックパックも登場。']];
for(const [id,name,description]of definitions)C.liveEvents.push({id,name,description,offset:{mutationfossil:10,luckyblocks:30,packfestival:45}[id],duration:25,period:25,art:'art/events/'+id+'.webp'});
const dayDefinition={id:'luckyday',name:'ラッキーデー',description:'日本時間0:00に開催するかを決定。開催日だけ今日いっぱい、専用ガチャとラックパックが登場。専用ガチャは変異シークレットブロックが出やすい。',art:'art/events/luckyday.webp'};
function randomKey(key){let n=Math.floor(E.hash(key)*4294967296);n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296}
const dayCache=new Map(),dayCacheKey='mushroom-lucky-day-v2';
let dayCacheLoaded=false;
function luckyDayDecision(now=Date.now()){
 const date=E.dailyKey(now),start=Date.parse(date+'T00:00:00+09:00'),chance=C.lucky.dayChance;
 if(!dayCacheLoaded){dayCacheLoaded=true;try{const saved=JSON.parse(root.localStorage?.getItem(dayCacheKey)||'null');if(saved?.version===2&&Array.isArray(saved.days))for(const record of saved.days.slice(-64)){const expected=Date.parse(record.date+'T00:00:00+09:00');if(Number.isFinite(expected)&&record.start===expected&&record.end===expected+86400000&&record.decidedAt===expected&&record.chance===chance&&typeof record.active==='boolean'&&record.active===(randomKey('luckyday-midnight-v2-'+record.date)<chance))dayCache.set(record.date,Object.freeze(record));}}catch(_){} }
 const cached=dayCache.get(date);if(cached?.chance===chance)return cached;
 const decision=Object.freeze({date,start,end:start+86400000,decidedAt:start,chance,active:randomKey('luckyday-midnight-v2-'+date)<chance});dayCache.set(date,decision);while(dayCache.size>64)dayCache.delete(dayCache.keys().next().value);
 try{root.localStorage?.setItem(dayCacheKey,JSON.stringify({version:2,days:[...dayCache.values()]}));}catch(_){}
 return decision;
}
function luckyDay(now=Date.now()){
 const decision=luckyDayDecision(now);if(!decision.active)return null;
 return {...dayDefinition,start:decision.start,end:decision.end,next:decision.end,key:'luckyday-'+decision.date,active:true,duration:1440,period:1440};
}

E.specialDay=luckyDay;
const normalize=E.normalize;E.normalize=function(s){normalize(s);s.fossils=s.fossils||{};s.luckyBlocks=s.luckyBlocks||[];s.blockSerial=s.blockSerial||0;s.luckUntil=s.luckUntil||0;s.luckFactor=s.luckFactor||2;s.luckItems=s.luckItems||{};
 for(const factor of C.personalLuck.factors)s.luckItems[factor]=Math.max(0,Math.floor(Number(s.luckItems[factor])||0));
 const stacks=new Map();for(const b of s.luckyBlocks){if(!C.lucky.pools[b.tier])continue;const key=b.tier+':'+(b.mutation||'');const count=Math.max(1,Math.floor(Number(b.count)||1));if(stacks.has(key))stacks.get(key).count+=count;else stacks.set(key,{...b,count})}s.luckyBlocks=[...stacks.values()];return s};
function grantLuck(s,factor,count=1){E.normalize(s);if(!C.personalLuck.factors.includes(Number(factor)))throw Error('ラックの倍率が無効です。');s.luckItems[factor]+=Math.max(0,Math.floor(count));}
function rollLuck(rand=Math.random){return Number(weighted(C.personalLuck.dropWeights,rand))}
function activeLuck(s,now=Date.now()){return s.luckUntil>now&&C.personalLuck.factors.includes(s.luckFactor)?s.luckFactor:1}
function activateLuck(s,factor,now=Date.now()){
 E.normalize(s);factor=Number(factor);if(!C.personalLuck.factors.includes(factor)||!(s.luckItems[factor]>0))throw Error('このラックは所持していません。');
 if(activeLuck(s,now)>factor)throw Error('発動中より低い倍率は使えません。');
 s.luckItems[factor]--;s.luckUntil=(s.luckUntil>now&&s.luckFactor===factor?s.luckUntil:now)+C.personalLuck.durationMs;s.luckFactor=factor;return {factor,until:s.luckUntil};
}
const index=(n,rand)=>Math.min(n-1,Math.max(0,Math.floor(rand()*n)));
function weighted(weights,rand){let r=rand()*Object.values(weights).reduce((a,b)=>a+b,0);for(const [key,weight]of Object.entries(weights)){r-=weight;if(r<0)return key}return Object.keys(weights).at(-1)}
function grantBlock(s,{tier,mutation,source='shop',day=false}={},rand=Math.random,now=Date.now()){
 E.normalize(s);
 if(day&&source==='luckyblock'&&!tier&&rand()<C.lucky.dayEventBlockRate){
  tier='secret';
  mutation=rand()<.5?'candy':'rainbowdragon';
 }
 tier=tier||weighted(day?C.lucky.dayWeights:C.lucky.weights,rand);if(tier==='mutant'){tier='secret';mutation=Object.keys(C.mutationTypes)[index(3,rand)]}else if(tier==='secret'&&!mutation&&rand()<C.lucky.mutatedSecretRate)mutation=Object.keys(C.mutationTypes)[index(3,rand)];
 const existing=s.luckyBlocks.find(b=>b.tier===tier&&(b.mutation||null)===(mutation||null));const block=existing||{uid:'block-'+(++s.blockSerial),tier,mutation:mutation||null,source,acquiredAt:now,count:0};block.count++;if(!existing)s.luckyBlocks.push(block);return {block:{...block},bannerId:source,refunded:0};
}
function applyFossil(s,i,type){
 E.normalize(s);if(!C.mutationTypes[type]||!E.owns(s,i)||C.characters[i]?.disabled)throw Error('対象の仲間を選んでください。');
 const id=C.characters[i].id;if(s.mutations[id]?.[type])throw Error('この変異は付与済みです。');if(!(s.fossils[type]>0))throw Error('化石が足りません。');
 s.fossils[type]--;s.mutations[id]={...s.mutations[id],[type]:true};return type;
}
function openBlock(s,uid,rand=Math.random,now=Date.now()){
 E.normalize(s);const at=s.luckyBlocks.findIndex(b=>b.uid===uid);if(at<0)throw Error('開封済みのブロックです。');
 const block=s.luckyBlocks[at],pool=eventBlockPools[block.mutation]||C.lucky.pools[block.tier];if(!pool?.length)throw Error('ブロックの設定を確認してください。');
 const id=pool[index(pool.length,rand)],i=C.characters.findIndex(c=>c.id===id);if(i<0)throw Error('キャラクターが見つかりません。');
 const openedBlock={...block,count:1},dupe=E.owns(s,i);block.count--;if(block.count<=0)s.luckyBlocks.splice(at,1);if(dupe){s.materials+=C.duplicateMaterials;s.duplicateCounts[id]=(s.duplicateCounts[id]||0)+1}else s.levels[i]=1;
 if(block.mutation)s.mutations[id]={...s.mutations[id],[block.mutation]:true};
 E.recordActivity(s,'blocksOpened',1,now);
 return {i,dupe,mutation:{...s.mutations[id]},openedBlock,bannerId:'block-open',refunded:0};
}
const dragonIds=Array.from({length:8},(_,k)=>'rainbow-dragon-'+(k+1));
C.mutationTypes.rainbowdragon={icon:'art/ui/rainbow-dragon.webp',name:'レインボードラゴン',color:'#f5aeff',effect:'攻撃 ×1.2・HP ×1.2'};
C.banners.push({id:'rainbowdragon',name:'レインボードラゴンガチャ',wallet:'eventTickets',allowGold:true,cost:1,
 cover:'art/events/rainbow-dragon.webp',rates:{...C.banners[0].rates},secretIds:dragonIds,
 description:'全コモン・レア・レジェンダリーと限定ドラゴン8体。召喚時に15%でレインボードラゴン変異、10%で限定ラッキーブロックが出現。'});
const candyIds=Array.from({length:10},(_,k)=>'candy-'+(k+1));
const eventBlockPools={rainbowdragon:dragonIds,candy:candyIds};
Object.assign(C.banners.find(b=>b.id==='rainbowdragon'),{eventMutation:'rainbowdragon'});
C.mutationTypes.candy={icon:'art/events/candy.webp',name:'キャンディ',color:'#ff81b8',effect:'攻撃 ×1.15・HP ×1.15'};
C.banners.push({id:'candy',name:'キャンディイベントガチャ',wallet:'eventTickets',allowGold:true,cost:1,
 cover:'art/events/candy-cover.webp',rates:{...C.banners[0].rates},secretIds:candyIds,eventMutation:'candy',blockDropRate:.05,
 description:'全コモン・レア・レジェンダリーと限定キャンディ10体。仲間の獲得時に15%でキャンディ変異、召喚時に5%でイベントラッキーブロックが出現。開封すると限定全10体から1体を変異付きで獲得できます。'});
C.mutationTypes.orange={icon:'art/ui/orange-mutation.webp',name:'オレンジ',color:'#ffab37',effect:'攻撃力 ×2・HP ×2.5',attack:2,health:2.5};
C.banners.push({id:'orange',name:'オレンジガチャ',wallet:'eventTickets',allowGold:true,cost:1,
 cover:'art/events/orange-cover.webp',ignoreLuck:true,rates:{common:75.25,rare:22,legendary:2.5,secret:.25},
 secretIds:Array.from({length:9},(_,i)=>'orange-'+(i+1)),eventMutation:'orange',blockDropRate:0,
 description:'限定シークレット9体の合計排出率は通常の1回召喚で0.25%。ラック補正は適用されません。オレンジ変異は15%。ゴールドチケット1枚で限定シークレット1体確定。'});
function activeLimitedBanners(now=Date.now()){
 return C.banners.map(b=>{
  const endsAt=b.eventMutation?E.summonWindow(b.id,now)?.end:b.lucky?luckyDay(now)?.end:b.endAt;
  if(endsAt===undefined||endsAt<=now||(b.startAt!==undefined&&now<b.startAt))return null;
  return {...b,endsAt};
 }).filter(Boolean);
}
function shopExtras(now=Date.now(),cycle=0){
 const result=[],keys=Object.keys(C.mutationTypes).filter(key=>!eventBlockPools[key]&&key!=='orange'),type=keys[Math.floor(randomKey('fossil-'+cycle)*keys.length)],luckFactor=rollLuck(()=>randomKey('luck-pack-'+cycle));
 if(E.has('mutationfossil',now))for(const amount of [1,3])result.push({id:'fossil-'+type+'-'+amount,name:C.mutationTypes[type].name+'変異付与化石 ×'+amount,base:amount===1?12000:30000,limit:amount===1?5:2,pack:amount>1,fossils:{[type]:amount},requiresEvent:'mutationfossil',description:C.mutationTypes[type].effect+'。所持キャラに付与。'});
 if(E.has('luckyblocks',now)||luckyDay(now))result.push({id:'lucky-block-pack',name:'ラッキーブロックパック',base:28000,limit:2,pack:true,blocks:{rare:2,legendary:1},requiresAny:['luckyblocks','luckyday']});
 if(luckyDay(now)||E.has('packfestival',now))result.push({id:'personal-luck-pack',name:'ラック×'+luckFactor+'パック',base:35000*luckFactor/2,limit:1,pack:true,luckItems:{[luckFactor]:luckFactor===2?2:1},rewards:{tickets:3,eventTickets:2},requiresAny:['luckyday','packfestival'],description:'表示倍率のラックを所持品へ。編成から発動、1個15分。ラック非対応ガチャを除く。'});
 if(luckyDay(now)&&!E.newYearActive(now))result.push({id:'lucky-event-ticket',name:'イベントチケット ×1',base:50000,limit:3,rewards:{eventTickets:1},requiresEvent:'luckyday'});
 return result;
}
function eligible(o,now){return (!o.requiresEvent||E.has(o.requiresEvent,now))&&(!o.requiresAny||o.requiresAny.some(id=>E.has(id,now)))}
root.MushroomLucky={grantLuck,rollLuck,activeLuck,activateLuck,activeLimitedBanners,grantBlock,applyFossil,openBlock,luckyDay,luckyDayDecision,shopExtras,eligible,weighted};if(typeof module==='object')module.exports=root.MushroomLucky;
})(globalThis);
if(typeof module==='object')require('./event-expansion.js');
