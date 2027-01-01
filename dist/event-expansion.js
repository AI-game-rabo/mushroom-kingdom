(function(root){'use strict';
const C=root.MUSHROOM_CONFIG,E=root.MushroomEvents,L=root.MushroomLucky;
const specs=[
 ['mutationresonance','変異共鳴祭','mutation',15,'3種の変異率が最低8%に。より強い変異イベントの確率を優先。','star','alchemy','#edacff','facilities'],
 ['fossildiscovery','化石発掘祭','mutation',20,'バイトの化石発見率2倍。通常ストーリーを3回クリアごとに化石1個（1開催3個まで）。','mutationfossil','crystals','#b7efff','summon'],
 ['luckwell','幸運の泉','lucky',5,'ラック対応召喚の上位レア抽選重み×3。ほかのラックとは最大倍率だけ適用。','luckyday','luck','#b5ff7d','home'],
 ['luckyparcel','幸運補給便','lucky',25,'通常ストーリー5回クリアでラック1個。1開催1回・日本時間の1日2回まで。×16は稀。','luckyblocks','rainbow','#a0f7ff','rest'],
 ['secretwind','秘宝の追い風','lucky',15,'ラック対応召喚のシークレット抽選重み1.25倍。','space','galaxy','#c7a4ff','summon'],
 ['growthhour','育成の祝祭','buff',15,'仲間強化のコイン・素材が20%OFF。他の強化セールとは安い方を適用。','research','xp','#ffeaa1','facilities'],
 ['workwind','追い風の作業日','buff',20,'開催中に出発するバイトの所要時間が25%短縮。派遣時に時間を確定。','jobrush','gears','#a4ffe0','facilities'],
 ['materialbounty','素材大収穫','reward',20,'ストーリー討伐の強化素材2倍。ほかの報酬イベントとは大きい倍率だけ適用。','research','crystals','#9ff0ff','rest'],
 ['coincomet','金貨の彗星','reward',20,'ストーリー討伐のコイン2.5倍。ほかの報酬イベントとは大きい倍率だけ適用。','rewards3','coinfall','#ffd169','home'],
 ['blockawakening','ブロック覚醒祭','block',25,'ブロック開封で素材20個追加。変異なしブロックは35%で変異が1つ付く。','luckyblocks','blocks','#b1caff','summon'],
 ['characterfusion','胞子フュージョン工房','fuse',25,'同キャラの余剰3体・コイン25,000・素材100で融合段階+1。攻撃とHPが4%ずつ上昇、5段階まで。','mutationfossil','alchemy','#f5b2ff','facilities'],
 ['blockfusion','星屑ブロック精錬所','fuse',25,'変異なしの同種ブロック3個を上位1個へ精錬。開催中だけ利用できる大型施設。','luckyblocks','crystals','#a5d8ff','summon'],
 ['adventvoyage','天空船のアドベント','advent',25,'開催中に1日1回受取。別々の日に7回受け取ると限定「蒼穹船長アステル」。連続ログイン不要。','legendary','royal','#ffe9a1','rest'],
 ['livecodes','時空コード観測所','code',25,'5分ごとに変わる合言葉を入力。1コード1回・1日3回まで。専用端末で現在のコードを確認。','precisionfestival','reticles','#a8efff','summon']
];
const glyphs=[
 'M30 50L100 10 170 50V150L100 190 30 150ZM60 65L140 135M140 65L60 135M100 30V170',
 'M20 160L60 40 100 90 140 20 180 160ZM50 140H150M100 90V180M40 175H160',
 'M100 20C20 20 20 100 100 100C180 100 180 180 100 180C20 180 20 100 100 100C180 100 180 20 100 20',
 'M15 70H185L160 160H40ZM60 70V30H140V70M100 75V150M80 115H120',
 'M15 150Q70 10 150 40L180 10M150 40L165 80M25 180Q110 70 185 100',
 'M20 180L55 110 90 160 130 60 180 20M130 60V110M130 60H80M40 30H70M55 15V45',
 'M10 70H125Q180 70 160 30Q140 10 125 40M10 110H170M25 150H120Q165 150 145 180Q120 200 110 175',
 'M30 160L15 70 70 20 125 70 110 160ZM90 170L85 100 145 45 190 105 175 180ZM40 60H100',
 'M10 25L75 90M20 60L55 95M110 65A60 60 0 1 0 110 185A60 60 0 1 0 110 65M110 85V165M85 105H135M85 145H135',
 'M30 50L100 15 170 50V155L100 190 30 155ZM30 50L100 90 170 50M100 90V190M75 105L90 120 130 75',
 'M30 60A40 40 0 1 0 30 140A40 40 0 1 0 30 60M170 60A40 40 0 1 0 170 140A40 40 0 1 0 170 60M70 100H130M100 70V130',
 'M15 40H65V90H15ZM135 40H185V90H135ZM75 125H125V185H75ZM40 100L90 120M160 100L110 120M100 40V105',
 'M20 105Q100 165 180 105L155 170H45ZM100 105V15L165 85H100M45 90L75 55M30 190H170',
 'M20 25H180V155H20ZM40 55L70 80 40 105M90 110H140M60 175H140M100 155V175'
];
const definitions=specs.map(([id,name,category,duration,description,art,family,color,music],i)=>({id,name,category,duration,period:duration,offset:0,description,art:'art/events/'+art+'.webp',icon:category==='fuse'?'art/ui/upgrade.png':category==='advent'?'art/ui/team.png':category==='code'?'art/ui/settings.svg':family==='coinfall'?'art/ui/coins.png':family==='blocks'?'art/lucky/legendary.webp':category==='lucky'?'art/ui/luck.png':category==='mutation'?'art/ui/mutation-fossil.png':'art/ui/events.png',family,color,palette:[color,'#fff1c0',i%2?'#9eeaff':'#e8b5ff'],kind:['star','shard','bubble','diamond','star','arrow','diamond','shard','coin','square','cross','hex','star','cross'][i],path:glyphs[i],music,...(id==='luckwell'?{luck:3}:{})}));
const guildIds=['adventvoyage','characterfusion','blockfusion','livecodes'];
guildIds.forEach((id,i)=>get(id).art='art/guild-'+i+'.webp');
function opened(now=Date.now()){return E.current(now).filter(e=>guildIds.includes(e.id))}
C.liveEvents.push(...definitions);C.eventExpansion={fusion:{copies:3,coins:25000,materials:100,max:5,bonus:.04},blockFusion:{rare:{coins:15000,materials:80,output:'legendary'},legendary:{coins:75000,materials:300,output:'secret'}},code:{periodMs:300000,graceMs:30000,dailyCap:3,relicRate:.0025},advent:{days:7,character:'new33'}};
const advent=C.characters.find(c=>c.id===C.eventExpansion.advent.character);if(advent){Object.assign(advent,{name:'蒼穹船長アステル',rarity:'legendary',role:'アドベント限定',disabled:false,stageExclusive:true,atk:70,hp:400,combatRole:'ranger',element:'tide',talent:'resonance'});advent.gestureSkills={slash:'アステル・蒼穹の砲火',circle:'アステル・星帆の護幕',v:'アステル・流星航路',ultimate:'アステル・暁光フリート'};advent.signature=advent.gestureSkills.ultimate;}
const baseNormalize=E.normalize;E.normalize=function(s){baseNormalize(s);s.festival=s.festival||{};for(const key of ['fusions','claims','codeDays','codeClaims','story','parcelDays'])s.festival[key]=s.festival[key]||{};s.festival.advent=s.festival.advent||{count:0,lastDate:null,complete:false};for(const key of Object.keys(s.festival.fusions))s.festival.fusions[key]=Math.max(0,Math.min(5,Math.floor(Number(s.festival.fusions[key])||0)));return s};
function get(id){return definitions.find(e=>e.id===id)}
function active(id,now=Date.now()){const e=E.current(now).find(e=>e.id===id);if(!e)throw Error('この施設のイベントは開催していません。');return e;}
function need(ok,message){if(!ok)throw Error(message)}
function transaction(s,fn){const next=JSON.parse(JSON.stringify(s));E.normalize(next);const result=fn(next);Object.assign(s,next);return result;}
function grant(s,rewards){for(const [key,n]of Object.entries(rewards)){if(/^luck(2|4|8|16|32|50)$/.test(key))L.grantLuck(s,Number(key.slice(4)),n);else if(key.startsWith('fossil_')){const type=key.slice(7);s.fossils[type]=(s.fossils[type]||0)+n}else s[key]=(s[key]||0)+n}}
function fusionMultiplier(s,id){return 1+Math.min(5,Math.max(0,s.festival?.fusions?.[id]||0))*C.eventExpansion.fusion.bonus}
function fuseCharacter(s,i,now=Date.now()){return transaction(s,t=>{active('characterfusion',now);const c=C.characters[i],r=C.eventExpansion.fusion;need(c&&!c.disabled&&E.owns(t,i),'所持している仲間を選んでください。');need((t.festival.fusions[c.id]||0)<r.max,'融合段階は最大です。');need((t.duplicateCounts[c.id]||0)>=r.copies,'余剰の同キャラ3体が必要です。');need(t.coins>=r.coins&&t.materials>=r.materials,'コインまたは素材が足りません。');t.duplicateCounts[c.id]-=r.copies;t.coins-=r.coins;t.materials-=r.materials;t.festival.fusions[c.id]=(t.festival.fusions[c.id]||0)+1;return {i,level:t.festival.fusions[c.id]};})}
function fuseBlocks(s,tier,now=Date.now(),rand=Math.random){return transaction(s,t=>{active('blockfusion',now);const r=C.eventExpansion.blockFusion[tier];need(r,'精錬できない種類です。');const block=t.luckyBlocks.find(b=>b.tier===tier&&!b.mutation);need(block&&block.count>=3,'変異なしの同種ブロック3個が必要です。');need(t.coins>=r.coins&&t.materials>=r.materials,'コインまたは素材が足りません。');block.count-=3;if(!block.count)t.luckyBlocks=t.luckyBlocks.filter(b=>b.uid!==block.uid);t.coins-=r.coins;t.materials-=r.materials;E.recordActivity(t,'festivalActions',1,now);return L.grantBlock(t,{tier:r.output,source:'fusion'},rand,now);})}
const adventRewards=[
 {loot:{coins:50000},block:'rare'},
 {loot:{luck2:2,materials:160}},
 {loot:{coins:130000,materials:100}},
 {loot:{fossil_star:1,fossil_magma:1,fossil_space:1}},
 {loot:{materials:400},block:'legendary'},
 {loot:{luck4:1,coins:220000}},
 {loot:{materials:250}},
];
function adventStatus(s,now=Date.now()){
 E.normalize(s);
 const saved=s.festival.advent;
 // A completed legacy calendar already awarded Aster. Keep partial claims and today's lock.
 const total=saved.rotation===1?saved.count:saved.complete?0:Math.min(6,saved.count||0);
 const claimedToday=saved.lastDate===E.dailyKey(now);
 const justCompleted=claimedToday&&total>0&&total%7===0;
 const count=justCompleted?7:total%7,week=Math.floor((total-Number(justCompleted))/7);
 const id='advent-'+(week%6+1);
 return {total,count,week,claimedToday,next:Math.min(7,count+1),days:adventRewards,character:C.characters.findIndex(c=>c.id===id)};
}
function claimAdvent(s,now=Date.now()){
 return transaction(s,t=>{
  active('adventvoyage',now);
  const status=adventStatus(t,now);
  need(!status.claimedToday,'今日は受取済みです。');
  const gift=status.days[status.count];
  grant(t,gift.loot);
  if(gift.block)L.grantBlock(t,{tier:gift.block,source:'adventvoyage'},Math.random,now);
  const character=status.next===7?status.character:null;
  if(character!==null){
   const id=C.characters[character].id;
   if(E.owns(t,character))t.duplicateCounts[id]=(t.duplicateCounts[id]||0)+1;
   else t.levels[character]=1;
  }
  t.festival.advent={rotation:1,count:status.total+1,lastDate:E.dailyKey(now)};
  E.recordActivity(t,'festivalActions',1,now);
  return {character,rewards:gift.loot,block:gift.block};
 });
}
function liveCode(now=Date.now()){const event=E.current(now).find(e=>e.id==='livecodes');if(!event)return null;const slot=Math.floor(now/C.eventExpansion.code.periodMs),end=Math.min(event.end,(slot+1)*C.eventExpansion.code.periodMs),digits=Math.floor(E.hash('livecode-'+event.key+'-'+slot)*0xffffffff).toString(36).toUpperCase().padStart(6,'0').slice(-6);return {code:'MUSH-'+digits,key:event.key+'-'+slot,start:Math.max(event.start,slot*C.eventExpansion.code.periodMs),end,eventKey:event.key}}
function claimCode(s,value,now=Date.now(),rand=Math.random){
 return transaction(s,t=>{
  const current=liveCode(now);
  need(current&&now<current.end,'コードの開催期間が終了しました。');
  const entered=String(value).normalize('NFKC').toUpperCase()
   .replace(/[\s\u200b-\u200f\u2060\ufeff]/gu,'')
   .replace(/[\u2010-\u2015\u2212\u30fc]/gu,'-');
  const previous=liveCode(now-C.eventExpansion.code.graceMs);
  const code=entered===current.code?current:
   previous&&entered===previous.code&&E.dailyKey(previous.start)===E.dailyKey(now)?previous:null;
  need(code,'コードが違うか、更新されています。表示中のコードをご確認ください。');
  const date=E.dailyKey(now),count=t.festival.codeDays[date]||0;
  need(!t.festival.codeClaims[code.key],'このコードは受取済みです。');
  need(count<C.eventExpansion.code.dailyCap,'今日の受取上限に達しました。');

  const relic=rand()<C.eventExpansion.code.relicRate;
  const normalIds=new Set(C.banners.filter(b=>!b.event&&!b.eventMutation&&(b.wallet||'tickets')==='tickets'&&b.startAt===undefined&&b.endAt===undefined).flatMap(b=>b.secretIds||[]));
  const pool=C.characters.filter(c=>!c.disabled&&c.rarity==='secret'&&(relic?c.codeRelic:!c.stageExclusive&&normalIds.has(c.id)));
  need(pool.length>0,'コード報酬の抽選対象を確認してください。');
  const character=pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))];
  const i=C.characters.indexOf(character);
  const duplicate=E.owns(t,i);
  if(duplicate)t.duplicateCounts[character.id]=(t.duplicateCounts[character.id]||0)+1;
  else t.levels[i]=1;
  t.festival.codeClaims[code.key]=true;
  t.festival.codeDays[date]=count+1;
  E.recordActivity(t,'festivalActions',1,now);
  return {i,relic,duplicate};
 });
}
function storyBonus(s,now=Date.now(),rand=Math.random){E.normalize(s);const rewards={},events=E.current(now);for(const id of ['fossildiscovery','luckyparcel']){const e=events.find(v=>v.id===id);if(!e)continue;const state=s.festival.story[e.key]||(s.festival.story[e.key]={wins:0,paid:0});state.wins++;if(id==='fossildiscovery'&&state.wins%3===0&&state.paid<3){const type=Object.keys(C.mutationTypes)[Math.min(2,Math.floor(rand()*3))];rewards['fossil_'+type]=(rewards['fossil_'+type]||0)+1;state.paid++;}if(id==='luckyparcel'&&state.wins>=5&&!state.paid){const day=E.dailyKey(now);if((s.festival.parcelDays[day]||0)<2){const factor=L.rollLuck(rand);rewards['luck'+factor]=(rewards['luck'+factor]||0)+1;s.festival.parcelDays[day]=(s.festival.parcelDays[day]||0)+1;state.paid++;}}}grant(s,rewards);return rewards;}
const baseRates=E.rates;E.rates=function(b,now=Date.now(),luck=1){const rates=baseRates(b,now,luck);if(b.ignoreLuck||!E.has('secretwind',now))return rates;rates.secret*=1.25;const sum=Object.values(rates).reduce((a,v)=>a+v,0);return Object.fromEntries(Object.entries(rates).map(([k,v])=>[k,v/sum*100]));};
const baseOpen=L.openBlock;L.openBlock=function(s,uid,rand=Math.random,now=Date.now()){return transaction(s,t=>{const before=t.luckyBlocks.find(b=>b.uid===uid),wasMutated=!!before?.mutation,result=baseOpen(t,uid,rand,now);if(E.has('blockawakening',now)){t.materials+=20;result.bonusRewards={materials:20};if(!wasMutated&&rand()<.35){const type=Object.keys(C.mutationTypes)[Math.min(2,Math.floor(rand()*3))],id=C.characters[result.i].id;t.mutations[id]={...t.mutations[id],[type]:true};result.mutation={...t.mutations[id]}}}return result;});};
// The three ranks use distinct reward pools. Exclusive rewards never enter summons.
const fusionRanks=[['琥珀の胞子騎士','翡翠の森番','紅蓮の工匠'],['紫晶の魔導士','黎明の守護者'],['天耀の星将','深淵の星王','極光の創造主']];
const fusionFirst=C.characters.length;
const fusionPools=fusionRanks.map((names,rank)=>names.map((name,slot)=>{
 const index=C.characters.length;
 const atk=[60,100,150][rank]+slot*[5,9,16][rank];
 const hp=[345,540,760][rank]+slot*[30,45,70][rank];
 const rarity=rank===0?"legendary":"secret";
 C.characters.push({id:'fuse-'+(index-fusionFirst+1),name,atk,hp,rarity,automaticEvolution:true,role:'フューズ限定',stageExclusive:true,combatRole:'ranger',element:'tide',talent:'resonance',art:'art/characters/fuse-'+(index-fusionFirst+1)+'.gif',signature:name+'の閃光',gestureSkills:{slash:name+'・裂光',circle:name+'・星環',v:name+'・流星',ultimate:name+'・黎明の閃光'}});
 return index;
}));
function fusionCandidates(slots){
 if(slots.length!==3)return [];
 const materials=slots.map(i=>C.characters[i]);
 const rank=Math.max(...materials.map(c=>['common','rare','legendary','secret'].indexOf(c.rarity)));
 if(rank<1)return [];
 const high=materials.filter(c=>c.rarity==='secret').some(c=>c.atk+c.hp/6>=220);
 const weights=rank===3?(high?[48,34,18]:[72,23,5]):rank===2?[68,32]:[55,30,15];
 return fusionPools[rank-1].map((i,k)=>({i,weight:weights[k]}));
}
function startSporeFusion(s,slots,now=Date.now()){
 return transaction(s,t=>{
  active('characterfusion',now);
  need(!t.festival.spore,'すでにフューズ中です。');
  need(slots.length===3,'素材を3体選んでください。');
  for(const i of slots){
   const c=C.characters[i];
   need(c&&!c.disabled&&E.owns(t,i)&&(t.duplicateCounts[c.id]||0)>0,'交換できる余剰ストックが足りません。');
   t.duplicateCounts[c.id]--;
  }
  const candidates=fusionCandidates(slots);
  need(candidates.length,'レア以上の仲間を1体以上選んでください。');
  let roll=Math.random()*100;
  const reward=candidates.find(c=>(roll-=c.weight)<0)||candidates.at(-1);
  t.festival.spore={endsAt:now+3600000,reward:reward.i,candidates};
 });
}
function claimSporeFusion(s,now=Date.now()){
 return transaction(s,t=>{
  const job=t.festival.spore;
  need(job&&now>=job.endsAt,'フューズが完了するまでお待ちください。');
  const i=job.reward,c=C.characters[i];
  if(E.owns(t,i))t.duplicateCounts[c.id]=(t.duplicateCounts[c.id]||0)+1;
  else t.levels[i]=1;
  E.recordActivity(t,'festivalActions',1,now);
  delete t.festival.spore;
  return i;
 });
}
get('characterfusion').description='余剰の仲間3体から限定の仲間をフューズします。完成まで1時間。閉館後も結果を受け取れます。';
['朱焔竜','翠嵐竜','蒼雷竜','黒曜竜','白銀竜','紫閃竜','黄金竜','虹冠竜'].forEach((name,k)=>{
 const id='rainbow-dragon-'+(k+1);
 C.characters.push({id,name,art:'art/characters/'+id+'.gif',atk:105+k*3,hp:520+k*15,
 rarity:'secret',role:'レインボードラゴン限定',combatRole:'ranger',element:'tide',
 talent:'resonance',signature:'虹閃',gestureSkills:{slash:name+'・虹刃',circle:name+'・彩鱗結界',v:name+'・双翼',ultimate:name+'・虹閃'}});
});
['糖塔のミルフィ','マカロン姫ララ','飴輪のロリカ','菓子箱のボンボ','ミント姫スピカ','チョコ館のカカオ','星糖時計のクロノ','ドーナツのポンデ','綿菓子のふわり','キャラメル機関士'].forEach((name,k)=>{
 const id='candy-'+(k+1);
 C.characters.push({id,name,art:'art/characters/'+id+'.gif',atk:104+k*2,hp:510+k*14,
 rarity:'secret',role:'キャンディイベント限定',combatRole:'ranger',element:'tide',talent:'resonance',
 signature:'シュガーストーム',gestureSkills:{slash:name+'・飴刃',circle:name+'・糖衣の輪',v:name+'・星彩糖',ultimate:name+'・シュガーストーム'}});
});
['聖樹竜ノエル','星夜の舞姫ルナ','冬鹿の騎士アルク','贈り物の番人ギフトン','雪原の配達隊ポラリス','聖夜時計クローネ'].forEach((name,k)=>{
 const id='advent-'+(k+1);
 C.characters.push({id,name,art:'art/characters/'+id+'.gif',atk:80+k*4,hp:420+k*24,
 rarity:'secret',stageExclusive:true,automaticEvolution:true,role:'アドベント限定',combatRole:'ranger',element:'tide',talent:'resonance',
 signature:'聖夜のきらめき',gestureSkills:{slash:name+'・星雪斬',circle:name+'・聖樹の輪',v:name+'・冬星',ultimate:name+'・聖夜のきらめき'}});
});
// Append reward-only characters so the indices in existing saves remain stable.
const codeRelicNames=[
 "琥珀に眠る古竜",
 "銀糸を曳く大蛾の騎手",
 "金箔図書塔の歩行機",
 "鏡の仮面舞手",
 "珊瑚金庫の潜航艇",
 "白磁の三面獅子",
 "黒砂時計の旅人",
 "星屑を綴じる天文機関車",
 "翡翠の門を運ぶ大鹿",
 "赤漆の折箱からくり",
 "翠銅の雷印船長",
 "月骨の翼鯨",
 "深紅の紋章鍛冶",
 "七重封印の浮遊王座"
];
const codeRelicStats=[
 [232,1050,'striker'],[221,982,'ranger'],[213,1075,'guardian'],[226,973,'ranger'],
 [215,1050,'guardian'],[224,1020,'striker'],[230,985,'ranger'],[225,1015,'ranger'],
 [209,1110,'guardian'],[223,1005,'striker'],[227,1000,'ranger'],[233,1025,'striker'],
 [226,1045,'striker'],[235,1075,'guardian']
];
codeRelicNames.forEach((name,slot)=>{
 const [atk,hp,combatRole]=codeRelicStats[slot];
 const id='code-relic-'+(slot+1);
 C.characters.push({
  id,name,atk,hp,combatRole,art:'art/characters/'+id+'.gif',
  rarity:'secret',role:'コード限定',stageExclusive:true,codeRelic:true,automaticEvolution:true,
  element:'tide',talent:'resonance',signature:'時空解放',
  gestureSkills:{slash:name+'・時空断ち',circle:name+'・封印結界',v:name+'・残響',ultimate:name+'・時空解放'}
 });
});
get('livecodes').description='合言葉1回につきシークレット1体。通常ガチャのシークレットが基本で、0.25%でコード限定のシークレット1体が出現。合言葉は5分ごとに更新、1日3回まで。';
get('adventvoyage').description='開催中に日本時間で1日1回受取。7日分で限定の仲間を1体獲得し、翌日から次のカレンダーへ進みます。受け取れない日があっても進捗は残ります。';
const strawberryArt='art/events/strawberry-gift.webp';
const strawberryEvent={
 id:'strawberry',name:'ストロベリーイベント',duration:15,period:15,art:strawberryArt,icon:strawberryArt,
 color:'#ff91b4',family:'royal',music:'home',
 description:'2分ごとにプレゼントが出現。8回タップして開けると限定シークレット1体。上位ほど出現率が低く、最上位は0.1%。'
};
C.liveEvents.push(strawberryEvent);
const strawberryRoster=[
 ['苺皇の蒸気砲車',280,1350,.1,'striker'],
 ['紅苺の掘削巨兵',260,1230,.25,'breaker'],
 ['白花の苺飛空艇',240,1115,.65,'mage'],
 ['いちご荷揚げ隊長',205,980,2,'guardian'],
 ['花冠の赤苺機兵',175,800,7,'guardian'],
 ['苺海の潜航隊',143,670,15,'healer'],
 ['苺畑の運搬戦車',118,560,30,'breaker'],
 ['いちご輪駆け隊',96,490,45,'ranger']
].map(([name,atk,hp,weight,combatRole],slot)=>{
 const id='strawberry-'+(slot+1),i=C.characters.length;
 C.characters.push({id,name,atk,hp,combatRole,art:'art/characters/'+id+'.gif',
  rarity:'secret',role:'ストロベリー限定',stageExclusive:true,automaticEvolution:true,
  element:'leaf',talent:'resonance',signature:'紅実の大行進',
  gestureSkills:{slash:name+'・苺刃',circle:name+'・白花結界',v:name+'・紅花弾',ultimate:name+'・紅実の大行進'}});
 return {i,weight};
});
const strawberryInterval=120000,strawberryTaps=8;
function strawberryGift(now=Date.now()){
 const e=E.current(now).find(event=>event.id==='strawberry');
 if(!e)return null;
 const slot=Math.floor((now-e.start)/strawberryInterval);
 if(slot<1)return null;
 const start=e.start+slot*strawberryInterval;
 return {start,end:Math.min(e.end,start+strawberryInterval)};
}
function openStrawberry(s,slot,taps,now=Date.now(),rand=Math.random){
 return transaction(s,t=>{
  const gift=strawberryGift(now);
  need(gift&&gift.start===slot,'このプレゼントの時間が終了しました。');
  need(taps>=strawberryTaps,'プレゼントを8回タップしてください。');
  need((t.festival.lastStrawberryGift??-Infinity)<gift.start,'このプレゼントは開封済みです。');
  let roll=rand()*100;
  const {i}=strawberryRoster.find(entry=>(roll-=entry.weight)<0)||strawberryRoster.at(-1);
  const id=C.characters[i].id,duplicate=E.owns(t,i);
  if(duplicate)t.duplicateCounts[id]=(t.duplicateCounts[id]||0)+1;
  else t.levels[i]=1;
  t.festival.lastStrawberryGift=gift.start;
  E.recordActivity(t,'festivalActions',1,now);
  return {i,duplicate};
 });
}
const orangeRoster=[
 ['橙冠の重装機兵',310,1460,'guardian'],['白花オレンジ船長',275,1260,'mage'],
 ['橙渦の疾走隊',251,1140,'ranger'],['橙輪の突撃戦車',288,1350,'striker'],
 ['果樹園の圧搾戦車',301,1410,'breaker'],['灯橙の観覧機関車',269,1240,'mage'],
 ['橙海の潜航艇',262,1300,'guardian'],['橙鉱の掘削クレーン',284,1320,'breaker'],
 ['果汁蒸気トライク',245,1120,'ranger']
];
orangeRoster.forEach(([name,atk,hp,combatRole],index)=>{
 const id='orange-'+(index+1);
 C.characters.push({id,name,atk,hp,combatRole,art:'art/characters/'+id+'.gif',rarity:'secret',
  banner:'orange',role:'オレンジ限定',automaticEvolution:true,element:'flame',talent:'resonance',
  signature:'橙光大爆発',gestureSkills:{slash:name+'・橙裂斬',circle:name+'・果皮結界',v:name+'・橙光弾',ultimate:name+'・橙光大爆発'}});
});
root.MushroomExpansion={strawberryGift,strawberryTaps,openStrawberry,fusionCandidates,startSporeFusion,claimSporeFusion,opened,definitions,get,active,grant,fusionMultiplier,fuseCharacter,fuseBlocks,adventStatus,claimAdvent,liveCode,claimCode,storyBonus};if(typeof module==='object')module.exports=root.MushroomExpansion;
})(globalThis);
