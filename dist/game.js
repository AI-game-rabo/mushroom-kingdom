(function(){
"use strict";
const E=globalThis.MushroomEvents;
const K=globalThis.MushroomCombat||(typeof require==="function"?require("./combat-engine.js"):null);
const L=globalThis.MushroomLucky||(typeof require==="function"?require("./lucky-system.js"):null);
const X=globalThis.MushroomExpansion;
const G=globalThis.MushroomGesture||(typeof require==="function"?require("./gesture-input.js"):null);
const C=globalThis.MUSHROOM_CONFIG, chars=C.characters, day=86400000;
const owns=(s,i)=>E.owns(s,i);
const rebirthCount=(s,i)=>Math.min(C.rebirth.max,Math.max(0,s.rebirths?.[chars[i]?.id]||0));
const rebirthMultiplier=(s,i)=>C.rebirth.multipliers[rebirthCount(s,i)];
function rebirth(s,i){
 E.normalize(s);demand(owns(s,i)&&s.levels[i]>=C.rebirth.level,"リボーンにはキャラLv.200が必要です。");demand(rebirthCount(s,i)<C.rebirth.max,"リボーンは6回までです。");demand(!s.hunt?.active&&!busy(s,i),"討伐とバイトを終了してからリボーンしてください。");s.rebirths[chars[i].id]=rebirthCount(s,i)+1;s.levels[i]=0;return rebirthMultiplier(s,i);
}
const names={coins:"コイン",gems:"ジェム",tickets:"召喚券",materials:"強化素材",pollen:"花粉",potions:"回復薬",herbs:"薬草",xp:"プレイヤー経験値",goldTickets:"ゴールドチケット",eventTickets:"イベントチケット",fossil_star:"スター変異付与化石",luckyRare:"レアラッキーブロック"};
for(const [type,meta]of Object.entries(C.mutationTypes))names['fossil_'+type]=meta.name+'変異付与化石';
for(const factor of C.personalLuck.factors)names['luck'+factor]='ラック ×'+factor;
const cloneSave=value=>JSON.parse(JSON.stringify(value));
let workingSave=null,lastStoredRaw,storageReference=null,saveDirty=false,pendingOperations=0;
function ensureSaveStorage(){
 if(storageReference===localStorage)return;
 storageReference=localStorage;workingSave=null;lastStoredRaw=localStorage.getItem(C.saveKey);saveDirty=false;pendingOperations=0;
}
const huntBlessings=[
 {id:'might',name:'烈火の種',icon:'upgrade',stat:'attack',amount:.15,label:'攻撃力 +15%'},
 {id:'vigor',name:'生命の雫',icon:'potion',stat:'health',amount:.20,label:'最大HP +20%'},
 {id:'precision',name:'星眼の紋',icon:'mutation-star',stat:'critical',amount:.05,label:'クリティカル率 +5pt'},
 {id:'wealth',name:'黄金の胞子',icon:'coins',stat:'coins',amount:.25,label:'討伐コイン +25%'},
 {id:'wisdom',name:'英知の芽',icon:'player-level',stat:'xp',amount:.20,label:'討伐経験値 +20%'},
 {id:'supply',name:'豊穣の根',icon:'gem',stat:'materials',amount:.20,label:'討伐素材 +20%'}
];
const branchNodes=[
 {kind:'slash',xp:0,title:'横線',options:[
  {id:'focus',name:'一極の刃',text:'斬撃威力2倍。ブレイク蓄積+35で敵の構えも砕く。'},
  {id:'ricochet',name:'渡りの刃',text:'撃破すると、残る敵全員へ同じ威力で追撃。'},
  {id:'keen',name:'急所の刃',text:'クリティカル率+30pt。クリティカル倍率が3倍になる。'},
  {id:'siphon',name:'紅命の牙',text:'斬撃で与えたダメージの20%を自分のHPに吸収。'},
  {id:'echo',name:'星砕の波動斬',text:'斬撃が波動を生み、他の敵全員にも60%の威力で攻撃。'}]},
 {kind:'circle',xp:30,title:'結界',options:[
  {id:'fortify',name:'深根の護り',text:'結界量2倍。防御するたび必殺ゲージも回復（最大20）。'},
  {id:'mend',name:'若葉の息吹',text:'控えを含む味方全員のHPを35%回復。'},
  {id:'lunar',name:'月輪の護り',text:'必殺ゲージ+60。控えの必殺ゲージも+20。'},
  {id:'aegis',name:'蒼天の守護陣',text:'控えを含む味方全員に、最大HP35%の追加結界。'},
  {id:'sanctuary',name:'不滅の聖殿',text:'自分のHPを15%回復し、次の敵攻撃を1回半減。'}]},
 {kind:'v',xp:100,title:'V字',options:[
  {id:'storm',name:'花嵐の術',text:'嵐の威力1.8倍。必殺ゲージ獲得も+15。'},
  {id:'charged',name:'星導の術',text:'全体攻撃1.25倍。必殺ゲージ+50、控えにも+15。'},
  {id:'shatter',name:'砕殻の術',text:'全敵のブレイク蓄積+60。撃破できれば必殺ゲージ+20。'},
  {id:'nova',name:'日輪の大爆発',text:'全体攻撃1.35倍。自分に最大HP40%の結界を展開。'},
  {id:'comet',name:'三連星の終焉',text:'全体へ3連撃（合計威力2.1倍）。ブレイク蓄積も+45。'}]}
];
function journeyNormalize(s){s.herbs=Math.max(0,Math.floor(s.herbs||0));s.proficiency=s.proficiency||{};for(const p of Object.values(s.proficiency)){p.xp=Math.max(0,Math.floor(Number(p.xp)||0));p.choices=p.choices||{}}return s}
function huntBonus(s,key){return s.hunt?.active?(s.hunt.bonuses[key]||0):0}
function beginHunt(s,now=Date.now()){
 journeyNormalize(s);if(huntExpired(s,now))endHunt(s,"away",now);if(!s.hunt?.active)s.hunt={active:true,id:now+'-'+Math.random().toString(36).slice(2,7),start:now,clears:0,seen:[],bonuses:{},picks:[],pending:null,awayAt:null,rewards:{coins:0,materials:0,xp:0}};
 s.hunt.awayAt=null;return s.hunt;
}
function endHunt(s,reason='manual',now=Date.now()){
 if(!s.hunt?.active)return null;
 s.lastHunt={...cloneSave(s.hunt),end:now,reason,pending:true};s.hunt=null;s.combat=null;s.storyCombat=null;s.idle=false;return s.lastHunt;
}
function huntExpired(s,now=Date.now()){return !!s.hunt?.active&&s.hunt.awayAt!==null&&s.hunt.awayAt!==undefined&&now-s.hunt.awayAt>=120000}
function huntPresence(s,present,now=Date.now()){
 if(!s.hunt?.active)return false;
 if(huntExpired(s,now)){endHunt(s,'away',now);return true}
 if(present)s.hunt.awayAt=null;else s.hunt.awayAt??=now;return false;
}
function huntClear(s,index,rewards,rand=Math.random){
 const h=s.hunt;if(!h?.active||h.seen.includes(index))return false;
 h.seen.push(index);h.clears++;for(const k of ['coins','materials','xp'])h.rewards[k]+=(rewards[k]||0);
 if(h.clears%5===0){const pool=huntBlessings.slice(),choices=[];for(let n=0;n<3;n++)choices.push(pool.splice(Math.min(pool.length-1,Math.floor(rand()*pool.length)),1)[0].id);h.pending={at:h.clears,choices};return true}return false;
}
function chooseBlessing(s,id){
 const h=s.hunt;demand(h?.active&&h.pending?.choices.includes(id),'この強化は選択できません。');const b=huntBlessings.find(b=>b.id===id);
 h.bonuses[b.stat]=(h.bonuses[b.stat]||0)+b.amount;h.picks.push(id);h.pending=null;h.reveal=id;return b;
}
function proficiency(s,i){return s.proficiency?.[chars[i].id]||{xp:0,choices:{}}}
function branchCapacity(s,i){return proficiency(s,i).xp>=300?2:1}
function selectedBranches(s,i,kind){const node=branchNodes.find(n=>n.kind===kind);return K.traitIds(proficiency(s,i).choices,kind).filter(id=>node?.options.some(o=>o.id===id)).slice(0,branchCapacity(s,i))}
function traits(s,i){return playerLevel(s)>=20?Object.fromEntries(branchNodes.filter(n=>proficiency(s,i).xp>=n.xp).map(n=>[n.kind,selectedBranches(s,i,n.kind)])):{}}
function learn(s,i,amount){if(playerLevel(s)<20||!owns(s,i))return;journeyNormalize(s);const p=s.proficiency[chars[i].id]||(s.proficiency[chars[i].id]={xp:0,choices:{}});p.xp+=amount}
function setBranch(s,i,kind,id){
 journeyNormalize(s);demand(playerLevel(s)>=20&&owns(s,i),'プレイヤーLv.20で解放されます。');demand(!s.hunt?.active,'討伐終了後に拠点で変更できます。');const node=branchNodes.find(n=>n.kind===kind);demand(node&&node.options.some(o=>o.id===id)&&proficiency(s,i).xp>=node.xp,'熟練度が足りません。');const p=s.proficiency[chars[i].id]||(s.proficiency[chars[i].id]={xp:0,choices:{}});const current=selectedBranches(s,i,kind),capacity=branchCapacity(s,i);let next;if(current.includes(id))next=current.filter(v=>v!==id);else if(capacity===1)next=[id];else {demand(current.length<2,'2個選択済みです。先に1個外してください。');next=[...current,id]}p.choices[kind]=capacity===1?(next[0]||null):next;
}
function gatherHerbs(s,count){demand(playerLevel(s)>=10,'プレイヤーLv.10で解放されます。');demand(Number.isInteger(count)&&count>0&&count<=100,'採集数が無効です。');journeyNormalize(s);s.herbs+=count;E.recordActivity(s,"herbsGathered",count);return count}
function brewPotion(s){journeyNormalize(s);demand(playerLevel(s)>=10,'プレイヤーLv.10で解放されます。');demand(s.herbs>=100,'薬草が100個必要です。');s.herbs-=100;s.potions=(s.potions||0)+1;E.recordActivity(s,"potionsBrewed");return 1}

const initial=(now=Date.now())=>journeyNormalize(E.normalize({...C.initial,potions:0,version:C.version,start:now,levels:chars.map(c=>c.id==="benitsubu"?1:0),team:[19,null,null],stage:1,wins:0,xp:0,pulls:{},jobs:{},claims:{},result:null,completed:false,idle:false,combat:null,slotMigration:true,levelRewarded:1,xpResetVersion:1,startCorrectionVersion:1,campaignVersion:2}));
const read=()=>{
 ensureSaveStorage();
 const raw=localStorage.getItem(C.saveKey);
 if(workingSave&&raw===lastStoredRaw&&workingSave.levelRewarded!==undefined&&workingSave.xpResetVersion===1&&workingSave.slotMigration&&workingSave.startCorrectionVersion===1&&workingSave.team.length===3&&workingSave.campaignVersion===2)return journeyNormalize(E.normalize(cloneSave(workingSave)));
 let save=raw?JSON.parse(raw):initial(),changed=false;
 if(save.version<3){
  const old=save;save=initial(old.start);
  for(const key of ["coins","gems","tickets","materials","stage","wins","xp","claims"])if(old[key]!==undefined)save[key]=old[key];
  save.xpResetVersion=0;save.startCorrectionVersion=0;changed=true;
 }
 if(save.team.length>3){
  const key=C.saveKey+"-before-three-team";if(raw&&!localStorage.getItem(key))localStorage.setItem(key,raw);
  save.team=save.team.slice(0,3);changed=true;
 }
 if(save.idle===undefined)save.idle=false;
 if(save.completed===undefined)save.completed=false;
 // Apply the requested ticket/stage correction once, then allow normal progress.
 if(save.startCorrectionVersion!==1){
  const backupKey=C.saveKey+"-before-start-correction";
  if(raw&&!localStorage.getItem(backupKey))localStorage.setItem(backupKey,raw);
  save.tickets=10;save.stage=1;save.combat=null;save.result=null;
  save.completed=false;save.idle=false;save.startCorrectionVersion=1;changed=true;
 }
 if(save.result){
  const result=save.result;
  for(const key of ["coins","materials","pollen","xp"])save[key]+=(result[key]||0);
  save.wins++;save.result=null;changed=true;
 }
 save.levels.push(...Array(Math.max(0,chars.length-save.levels.length)).fill(0));
 // The owner requested a one-time restart of player XP at zero.
 // Preserve the pre-correction save for recovery and keep all owned characters.
 if(save.xpResetVersion!==1){
  const backupKey=C.saveKey+"-before-xp-correction";
  if(raw&&!localStorage.getItem(backupKey))localStorage.setItem(backupKey,raw);
  save.xp=0;save.levelRewarded=1;save.xpResetVersion=1;
  delete save.lastLevelReward;
  save.combat=null;save.idle=false;
  save.team=save.team.map((id,index)=>index===0?id:null);
  changed=true;
 }
 // Party-slot migration must never manufacture player experience.
 save.slotMigration=true;
 if(save.levelRewarded===undefined)save.levelRewarded=playerLevel(save);
 if(save.campaignVersion!==2){if(save.completed&&save.stage<=400){save.stage=Math.min(C.stages.length,save.stage+1);save.completed=false;}save.campaignVersion=2;changed=true;}
 E.normalize(save);journeyNormalize(save);
 if(huntExpired(save)){endHunt(save,"away");changed=true;}
 workingSave=cloneSave(save);lastStoredRaw=raw;saveDirty=false;pendingOperations=0;
 if(changed)write(save);
 return cloneSave(save);
};
function playerLevel(s){return Math.floor(Math.sqrt(Math.max(0,s.xp)/C.playerProgression.xpPerLevelSquared))+1}
function slotOpen(s,index){return playerLevel(s)>=C.playerProgression.slotLevels[index]}
function grantLevelRewards(s){
 const current=playerLevel(s),previous=s.levelRewarded??current;
 if(current<=previous)return null;
 const count=current-previous;
 const rewards=Object.fromEntries(Object.entries(C.levelRewards).map(([key,value])=>[key,value*count]));
 const tickets=(Math.floor(current/C.levelTicketRewards.every)-Math.floor(previous/C.levelTicketRewards.every))*C.levelTicketRewards.amount;
 if(tickets>0)rewards.tickets=tickets;
 for(const [key,amount]of Object.entries(rewards))s[key]=(s[key]||0)+amount;
 s.levelRewarded=current;
 s.lastLevelReward={from:previous,to:current,rewards};
 return s.lastLevelReward;
}
let saveState={state:"idle",time:0};
function notifySave(state){
 saveState=state;
 if(typeof window!=="undefined"&&window.onSaveStatus)window.onSaveStatus(state);
}
function rememberSave(s){
 ensureSaveStorage();grantLevelRewards(s);
 if(workingSave&&JSON.stringify(workingSave)===JSON.stringify(s))return false;
 workingSave=cloneSave(s);saveDirty=true;
 return true;
}
function flushPending(force=false){
 if(!workingSave||(!saveDirty&&!force))return false;
 notifySave({state:"saving",time:workingSave.savedAt||0});
 try{
  const saved=cloneSave(workingSave);saved.savedAt=Date.now();
  const raw=JSON.stringify(saved);localStorage.setItem(C.saveKey,raw);
  workingSave=saved;lastStoredRaw=raw;saveDirty=false;pendingOperations=0;
  notifySave({state:"saved",time:saved.savedAt});return true;
 }catch(error){notifySave({state:"error",time:workingSave.savedAt||0});throw error}
}
const write=s=>{
 rememberSave(s);flushPending(true);
 Object.assign(s,cloneSave(workingSave));
};
function queueSave(s,checkpoint=false,countOperation=true){
 const changed=rememberSave(s);
 if(changed&&countOperation)pendingOperations++;
 if(checkpoint||pendingOperations>=C.savePolicy.operationLimit){
  flushPending();
  Object.assign(s,cloneSave(workingSave));
 }else if(saveDirty&&saveState.state!=="pending"&&saveState.state!=="error"){
  notifySave({state:"pending",time:workingSave.savedAt||0});
 }
}
const eventFor=id=>C.events.find(e=>e.id===id);
const active=(s,e,now=Date.now(),exchange=false)=>now>=s.start+e.from*day&&now<s.start+(exchange?(e.exchangeTo??e.to):e.to)*day;
const price=(s,o,now)=>o.rotation?(o.sale??o.base):o.sale!==undefined&&active(s,o,now)?o.sale:o.base;
const demand=(condition,msg)=>{if(!condition)throw Error(msg)};
const busy=(s,i)=>Object.values(s.jobs).some(j=>j.char===i);
function evolutionStage(s,i){
 const level=s.levels[i];
 let form=1;
 for(const threshold of C.evolution.thresholds)if(level>=threshold)form++;
 if(chars[i].rarity==="secret"&&!chars[i].automaticEvolution&&form===4&&s.evolutions?.[chars[i].id]!==4)form=3;
 return form;
}
function evolveSecret(s,i){
 E.normalize(s);
 const c=chars[i],requirement=C.evolution.requirements[c.id];
 demand(requirement&&s.levels[i]>=120,"シークレットの第4進化にはLv.120が必要です。");
 demand(s.evolutions[c.id]!==4,"第4形態へ進化済みです。");
 demand((s.duplicateCounts[requirement.commonId]||0)>=requirement.copies,"指定コモンの重複ストックが足りません。");
 s.duplicateCounts[requirement.commonId]-=requirement.copies;s.evolutions[c.id]=4;
}
const mastered=(s,i)=>s.levels[i]>=C.mastery.level;
const power=(s,i)=>Math.round((s.mutations?.[chars[i].id]?.orange?C.mutationTypes.orange.attack:1)*(s.mutations?.[chars[i].id]?.candy?1.15:1)*(s.mutations?.[chars[i].id]?.rainbowdragon?1.2:1)*(X?.fusionMultiplier(s,chars[i].id)||1)*rebirthMultiplier(s,i)*(1+huntBonus(s,"attack"))*(mastered(s,i)?C.mastery.attackMultiplier:1)*(chars[i].atk+Math.max(0,s.levels[i]-1)*C.upgrade.atkPerLevel)*Math.pow(C.upgrade.attackGrowth,Math.max(0,s.levels[i]-1))*C.evolution.multipliers[evolutionStage(s,i)-1]*(s.mutations?.[chars[i].id]?.star?C.liveEventSettings.starAttack:1)*(s.mutations?.[chars[i].id]?.space?C.liveEventSettings.spaceAttack:1));
const vitality=(s,i)=>Math.round((s.mutations?.[chars[i].id]?.orange?C.mutationTypes.orange.health:1)*(s.mutations?.[chars[i].id]?.candy?1.15:1)*(s.mutations?.[chars[i].id]?.rainbowdragon?1.2:1)*(X?.fusionMultiplier(s,chars[i].id)||1)*rebirthMultiplier(s,i)*(1+huntBonus(s,"health"))*(mastered(s,i)?C.mastery.healthMultiplier:1)*(chars[i].hp+Math.max(0,s.levels[i]-1)*C.upgrade.hpPerLevel)*Math.pow(C.upgrade.healthGrowth,Math.max(0,s.levels[i]-1))*C.evolution.multipliers[evolutionStage(s,i)-1]*(s.mutations?.[chars[i].id]?.magma?C.liveEventSettings.magmaHealth:1));
function skillStats(s,i,now=Date.now()){
 return K.skillStats(chars[i],power(s,i),vitality(s,i),(E.has("precisionfestival",now)?C.characterCombat.precisionEventBonus:0)+huntBonus(s,"critical"),traits(s,i));
}
function combatPower(s,i,now=Date.now()){
 if(i===null||!owns(s,i))return 0;
 const skills=skillStats(s,i,now),expected=k=>skills[k].normal*(1+skills[k].criticalChance*(skills[k].criticalMultiplier-1));
 return Math.round(vitality(s,i)*.25+(expected("slash")+expected("v")*2+expected("ultimate")*2)/3+skills.circle.shield*.2+(skills.circle.heal+skills.ultimate.heal)*.5+skills.ultimate.shield*.1);
}
function teamPower(s,now=Date.now()){return [...new Set(s.team.filter(i=>i!==null&&owns(s,i)))].reduce((sum,i)=>sum+combatPower(s,i,now),0)}
function shopOffers(now=Date.now()){
 const cycle=Math.floor(now/C.shopRotation.refreshMs);
 const packs=C.shopCatalog.filter(o=>o.pack),singles=C.shopCatalog.filter(o=>!o.pack);
 let selected=[packs[cycle*2%packs.length],packs[(cycle*2+1)%packs.length],...Array.from({length:4},(_,i)=>singles[(cycle*4+i)%singles.length])];
 const festival=E.has("packfestival",now),extras=L.shopExtras(now,cycle).filter(o=>!festival||o.pack);
 if(E.newYearActive(now))extras.unshift({id:"newyear-event-ticket",name:"イベントチケット ×"+(festival?3:1),base:festival?135000:C.newYear.ticketPrice,limit:C.newYear.ticketStock,seasonal:true,pack:festival,rewards:{eventTickets:festival?3:1},description:"開催中のイベントチケットガチャに使用可能。"});
 if(festival)selected=Array.from({length:6},(_,i)=>packs[(cycle+i)%packs.length]);
 extras.slice(0,5).forEach((item,i)=>selected[5-i]=item);
 return selected.map((item,index)=>{
  const sale=festival||!item.seasonal&&(index===(cycle*5+1)%6||index===(cycle*5+3)%6);
  const herbs=E.has("herbmarket",now)&&(item.rewards?.potions||item.item==="potions");
  // Tie rare discounts to the item and rotation so reloading cannot reroll a price.
  const roll=sale?E.hash("shop-sale-"+cycle+"-"+item.id):1;
  const rare=roll<.01?70:roll<.05?50:0;
  const discount=Math.max(festival?30:0,sale?[15,25,35][cycle%3]:0,herbs?50:0,rare);
  const ids=item.characterBanner?[item.characterBanner].flat().flatMap(id=>C.banners.find(b=>b.id===id)?.secretIds||[]):[];
  const featured=ids.length?ids[Math.floor(E.hash("shop-character-"+item.id+"-"+cycle)*ids.length)]:null;
  return {...item,...(featured?{featured}:{}),wallet:"coins",rotation:true,cycle,...(discount>0?{sale:Math.max(1,Math.floor(item.base*(100-discount)/100)),discount}: {})};
 });
}
function stockRemaining(s,o){
 if(!o.rotation)return Infinity;
 return o.limit-(s.shopStock?.cycle===o.cycle?(s.shopStock.counts[o.id]||0):0);
}
function materialRecommendation(s,now=Date.now()){
 return shopOffers(now).map(o=>({...o,materialAmount:o.rewards?.materials||(o.item==='materials'?o.amount:0),currentPrice:price(s,o,now)})).filter(o=>o.wallet==='coins'&&o.materialAmount>0&&stockRemaining(s,o)>0&&L.eligible(o,now)&&(!o.seasonal||E.newYearActive(now))).sort((a,b)=>b.materialAmount-a.materialAmount||a.currentPrice-b.currentPrice||a.id.localeCompare(b.id))[0]||null;
}
function exchange(s,o,quoted,now,rand=Math.random){
 demand(o,"商品が見つかりません。");
 demand(L.eligible(o,now),"この商品の販売イベントが終了しました。");
 demand(!o.seasonal||E.newYearActive(now),"イベントチケットの販売期間が終了しました。");
 if(o.rotation){
  demand(o.cycle===Math.floor(now/C.shopRotation.refreshMs),"商品が更新されました。現在の商品をご確認ください。");
  const latest=shopOffers(now).find(item=>item.id===o.id);
  demand(latest&&price(s,latest,now)===quoted,"価格が更新されました。");o=latest;
  demand(stockRemaining(s,o)>0,"この商品の購入可能数に達しました。");
 }
 demand(!o.event||active(s,eventFor(o.event),now,true),"交換期間が終了しました。");
 const cost=price(s,o,now); demand(cost===quoted,"価格が変わりました。現在価格をご確認ください。");
 demand(s[o.wallet]>=cost,names[o.wallet]+"が足りません。");let character=null;
 if(o.featured){
  character=chars.findIndex(c=>c.id===o.featured&&!c.disabled&&c.rarity==="secret");
  demand(character>=0,"このパックの仲間が見つかりません。");
 }else if(o.secretBanner){
  const target=C.banners.find(b=>b.id===o.secretBanner),pool=bannerPool(target,"secret");
  demand(pool.length>0,"対象シークレットがありません。");
  character=pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))].i;
 }
 s[o.wallet]-=cost;
 if(o.rotation){
  if(s.shopStock?.cycle!==o.cycle)s.shopStock={cycle:o.cycle,counts:{}};
  s.shopStock.counts[o.id]=(s.shopStock.counts[o.id]||0)+1;
 }
 if(character!==null){
  if(owns(s,character)){
   s.materials+=C.duplicateMaterials;
   if(o.featured){const id=chars[character].id;s.duplicateCounts[id]=(s.duplicateCounts[id]||0)+1;}
  }else s.levels[character]=1;
 }
 E.normalize(s);
 if(o.fossils)for(const [key,amount]of Object.entries(o.fossils))s.fossils[key]=(s.fossils[key]||0)+amount;
 if(o.blocks)for(const [tier,count]of Object.entries(o.blocks))for(let i=0;i<count;i++)L.grantBlock(s,{tier,source:o.id},rand,now);
 if(o.eventBlocks)for(const [mutation,count]of Object.entries(o.eventBlocks))for(let i=0;i<count;i++)L.grantBlock(s,{tier:"secret",mutation,source:o.id},rand,now);
 if(o.luckMs)L.grantLuck(s,2,Math.max(1,Math.ceil(o.luckMs/C.personalLuck.durationMs)));
 if(o.luckItems)for(const [factor,count]of Object.entries(o.luckItems))L.grantLuck(s,Number(factor),count);
 if(o.rewards)for(const [key,amount]of Object.entries(o.rewards))s[key]=(s[key]||0)+amount;
 else if(o.item)s[o.item]=(s[o.item]||0)+o.amount;
 if(!o.event)E.recordActivity(s,"shopPurchases",1,now);
 return character;

}
function upgradeCost(s,i,now=Date.now()){
 return {coins:Math.ceil(Math.max(1,s.levels[i])*C.upgrade.baseCoins*(E.has("smithfestival",now)?.5:E.has("growthhour",now)?.8:1)),materials:Math.ceil(Math.max(1,s.levels[i])*C.upgrade.baseMaterials*(E.has("research",now)?.5:E.has("growthhour",now)?.8:1))};
}
function upgrade(s,i,now=Date.now()){E.normalize(s);const lv=s.levels[i],cost=upgradeCost(s,i,now);
 demand(owns(s,i)&&lv<C.upgrade.maxLevel,"強化できない仲間です。");
 demand(s.coins>=cost.coins&&s.materials>=cost.materials,"コインまたは素材が足りません。");
 s.coins-=cost.coins;s.materials-=cost.materials;s.levels[i]++;s.daily.upgrades++;s.xp+=5;E.recordProgress(s,"upgrades",now);
}
function bannerPool(b,rarity){
 return chars.map((c,i)=>({c,i})).filter(v=>!v.c.disabled&&!v.c.stageExclusive&&v.c.rarity===rarity&&(rarity!=="secret"||(b.secretIds||[]).includes(v.c.id)));
}
function drawCharacter(s,b,rand=Math.random,now=Date.now(),gold=false,forcedRarity=null){
 E.normalize(s);
 const wallet=b.wallet||"tickets";
 demand(!b.eventMutation||E.summonWindow(b.id,now),"限定イベントガチャは開催期間外です。");
 demand(b.startAt===undefined||now>=b.startAt,"召喚の開催前です。");
 demand(b.endAt===undefined||now<b.endAt,"召喚期間が終了しました。");
 demand(!b.event||active(s,eventFor(b.event),now),"召喚期間が終了しました。");
 demand(!gold||wallet==="tickets"||b.allowGold===true,"このガチャはイベントチケット専用です。");
 demand(gold?s.goldTickets>0:(s[wallet]||0)>=b.cost,gold?"ゴールドチケットが足りません。":names[wallet]+"が足りません。");
 demand(!gold||(b.secretIds||[]).length>0,"このガチャには限定シークレットがありません。");
 let count=(s.pulls[b.id]||0)+1,roll=rand()*100;
 const entries=Object.entries(E.rates(b,now,L.activeLuck(s,now)));let rarity=entries[entries.length-1][0];
 for(const [key,rate] of entries){roll-=rate;if(roll<0){rarity=key;break}}
 if(gold)rarity="secret";else if(forcedRarity)rarity=forcedRarity;
 const pool=bannerPool(b,rarity);
 demand(pool.length>0,"排出対象の設定を確認してください。");
 const i=pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))].i;
 const dupe=owns(s,i);if(gold)s.goldTickets--;else s[wallet]-=b.cost;s.pulls[b.id]=count;
 if(dupe){s.materials+=C.duplicateMaterials;s.duplicateCounts[chars[i].id]=(s.duplicateCounts[chars[i].id]||0)+1;}else s.levels[i]=1;
 const settings=C.liveEventSettings;
 const mutation=s.mutations[chars[i].id]||{};
 if(rand()<Math.max(E.has("mutationresonance",now)?.08:0,(E.has("star",now)?settings.starEvent:settings.starBase)))mutation.star=true;
 if(rand()<Math.max(E.has("mutationresonance",now)?.08:0,(E.has("magma",now)?settings.magmaEvent:settings.magmaBase)))mutation.magma=true;
 if(rand()<Math.max(E.has("mutationresonance",now)?.08:0,(E.has("space",now)?settings.spaceEvent:settings.spaceBase)))mutation.space=true;
 if(b.eventMutation&&rand()<.15)mutation[b.eventMutation]=true;
 s.mutations[chars[i].id]=mutation;s.daily.pulls++;E.recordProgress(s,"pulls",now);
 if(b.eventMutation||b.startAt!==undefined)E.recordActivity(s,"limitedPulls",1,now);
 const refundEvent=E.current(now).find(e=>e.id==="refund");let refunded=0;
 if(!gold&&wallet==="tickets"&&refundEvent){
  const state=s.eventRefund[refundEvent.key]||(s.eventRefund[refundEvent.key]={pulls:0,returned:0});
  state.pulls++;
  if(state.pulls%settings.refundEvery===0&&state.returned<settings.refundCap){s.tickets++;state.returned++;refunded=1}
 }
 return {i,dupe,mutation:{...mutation},refunded,bannerId:b.id};

}
function draw(s,b,rand=Math.random,now=Date.now(),gold=false,forcedRarity=null){
 E.normalize(s);
 if(b.lucky){
  demand(!gold,"このガチャはイベントチケット専用です。");
  demand(L.luckyDay(now),"ラッキーデーの開催中のみ召喚できます。");demand((s.eventTickets||0)>=b.cost,"イベントチケットが足りません。");
  const result=L.grantBlock(s,{source:b.id,day:true},rand,now);s.eventTickets-=b.cost;s.pulls[b.id]=(s.pulls[b.id]||0)+1;s.daily.pulls++;E.recordProgress(s,"pulls",now);E.recordActivity(s,"limitedPulls",1,now);return result;
 }
 const trial=cloneSave(s),result=drawCharacter(trial,b,rand,now,gold,forcedRarity);
 if(!gold&&!forcedRarity&&rand()<(b.eventMutation?(b.blockDropRate??.10):E.has("luckyblocks",now)?C.lucky.eventDropRate:C.lucky.dropRate)){
  // Retain the paid pull and mission progress, but grant an unopened block instead of a character.
  trial.levels=s.levels.slice();trial.materials=s.materials;trial.duplicateCounts=cloneSave(s.duplicateCounts);trial.mutations=cloneSave(s.mutations);
  const block=L.grantBlock(trial,b.eventMutation?{tier:"secret",mutation:b.eventMutation,source:b.id}:{source:b.id},rand,now);block.refunded=result.refunded;Object.assign(s,trial);return block;
 }
 Object.assign(s,trial);return result;
}
function drawTen(s,b,rand=Math.random,now=Date.now()){
 const wallet=b.wallet||"tickets";
 demand((s[wallet]||0)>=b.cost*10,"10連召喚には"+names[wallet]+(b.cost*10)+"枚が必要です。");
 const trial=JSON.parse(JSON.stringify(s)),guaranteed=!b.lucky&&E.has("legendary",now),results=[];
 for(let index=0;index<10;index++){
  results.push(draw(trial,b,rand,now,false,guaranteed&&index===9?"legendary":null));
 }
 Object.assign(s,trial);
 return {batch:true,results,bannerId:b.id,guaranteed};
}
function reward(s){demand(s.result,"受取済みです。");const r=s.result;
 for(const k of ["coins","materials","pollen","xp"])s[k]+=r[k];
 s.wins++;if(r.index<C.stages.length)s.stage=Math.max(s.stage,Math.min(C.stages.length,r.index+2));s.result=null;
}
function jobInfo(s,j,now=Date.now()){
 const level=s.jobLevels?.[j.id]||1,settings=C.jobUpgrade,n=level-1,multiplier=1+n*settings.coinBonus+n*n*settings.quadraticBonus;
 const rewards=Object.fromEntries(Object.entries(j.baseRewards||{coins:j.coins,materials:j.materials}).map(([key,amount])=>[key,Math.ceil(amount*multiplier)]));
 return {level,...rewards,rewards,multiplier,seconds:Math.ceil((E.has("workwind",now)?.75:1)*j.seconds*Math.max(settings.minTimeFactor,1-n*settings.timeReduction))};
}
function jobUpgradeCost(s,j){const level=jobInfo(s,j).level;return {coins:Math.ceil(C.jobUpgrade.baseCoins*Math.pow(C.jobUpgrade.growth,level-1)),materials:Math.ceil(C.jobUpgrade.baseMaterials*Math.pow(1.2,level-1))}}
function upgradeJob(s,j){
 demand(j&&C.jobs.some(v=>v.id===j.id),"施設が見つかりません。");E.normalize(s);
 const level=jobInfo(s,j).level,cost=jobUpgradeCost(s,j);demand(level<C.jobUpgrade.maxLevel,"施設は最大レベルです。");demand(s.coins>=cost.coins&&s.materials>=cost.materials,"コインまたは素材が足りません。");
 s.coins-=cost.coins;s.materials-=cost.materials;s.jobLevels[j.id]=level+1;
}
function jobRewards(s,j,i,now=Date.now()){const bonus=E.has("jobrush",now)?2:1,base=jobInfo(s,j),matched=(j.specialties||[]).includes(chars[i]?.combatRole);return Object.fromEntries(Object.entries(base.rewards).map(([key,value])=>[key,Math.ceil(value*(matched?1.35:1)*bonus)]))}
function jobFinds(s,j,rand=Math.random,now=Date.now()){
 const level=jobInfo(s,j).level,finds={},quality=1+Math.floor((level-1)/5);
 if(rand()<Math.min(.5,((j.fossilChance||.05)+(level-1)*.003)*(E.has("fossildiscovery",now)?2:1))){const type=Object.keys(C.mutationTypes)[Math.min(2,Math.floor(rand()*3))];finds['fossil_'+type]=quality;}
 if(rand()<Math.min(.35,(j.potionChance||.1)+(level-1)*.005))finds.potions=quality;
 if(rand()<(j.luckChance||.02)+(level-1)*.001)finds['luck'+L.rollLuck(rand)]=1;
 return finds;
}
function assign(s,j,i,now,rand=Math.random){demand(!s.jobs[j.id]&&!busy(s,i),"派遣中です。");demand(s.levels[i]>=j.minLevel,"レベルが足りません。");demand(C.battle.allowDispatched||!s.team.slice(0,3).includes(i),"出撃枠の仲間は派遣できません。");const info=jobInfo(s,j,now);s.jobs[j.id]={char:i,end:now+info.seconds*1000,seconds:info.seconds,rewards:jobRewards(s,j,i,now),finds:jobFinds(s,j,rand,now),facilityLevel:info.level};E.recordActivity(s,"jobsAssigned",1,now);}
function collect(s,j,now){demand(s.jobs[j.id]&&s.jobs[j.id].end<=now,"まだ受け取れません。");const expedition=s.jobs[j.id],rewards={...(expedition.rewards||{coins:j.coins,materials:j.materials})};for(const [key,n]of Object.entries(expedition.finds||{}))if(key!=="luck32"&&key!=="luck50")rewards[key]=(rewards[key]||0)+n;grantEventRewards(s,rewards);delete s.jobs[j.id];E.recordActivity(s,"jobsCollected",1,now);return rewards;}
function allMissions(s,now=Date.now()){
 const event=E.current(now).find(e=>e.id==="goldmissions");
 const tasks=[["wins",10,"開催中にボスを10体討伐"],["pulls",20,"開催中にガチャを20回引く"],["upgrades",12,"開催中に仲間を12回強化"]];
 const temporary=event?tasks.map(([metric,goal,name])=>({id:event.key+"-"+metric,name,metric,goal,eventKey:event.key,end:event.end,rewards:{goldTickets:1}})):[];
 const week=E.weekWindow(now);
 const weekly=C.weeklyMissions.map(m=>({...m,id:week.key+'-'+m.id,eventKey:week.key,start:week.start,end:week.end,weekly:true}));
 const seasonal=E.newYearActive(now)?C.newYearMissions.map(m=>({...m,id:week.key+'-'+m.id,eventKey:C.newYear.id+"-"+week.key,end:Math.min(week.end,m.end),weekly:true})):[];
 return [...weekly,...seasonal,...temporary,...C.missions];
}
function missionProgress(s,mission){
 if(mission.eventKey)return s.eventProgress?.[mission.eventKey]?.[mission.metric]||0;
 switch(mission.metric){
  case "wins":return s.wins;
  case "stage":return s.completed?C.stages.length:Math.max(0,s.stage-1);
  case "pulls":return Object.values(s.pulls).reduce((sum,count)=>sum+count,0);
  case "owned":return chars.filter((c,i)=>!c.disabled&&owns(s,i)).length;
  case "characterLevel":return Math.max(0,...s.levels);
  case "playerLevel":return playerLevel(s);
  case "perfectDodges":case "breaks":case "bestCombo":return s.combatStats?.[mission.metric]||0;
  case "legendWins":return Math.max(s.legendStageWins||0,s.activityTotals?.legendWins||0);
  case "eventWins":return Math.max(s.eventStageWins||0,s.activityTotals?.eventWins||0);
  default:return s.activityTotals?.[mission.metric]||0;
 }
}
function claimMission(s,id,now=Date.now()){
 const mission=allMissions(s,now).find(m=>m.id===String(id));
 demand(mission&&!s.claims[mission.id],"受取済み、または無効なミッションです。");
 demand(missionProgress(s,mission)>=mission.goal,"ミッションの条件を達成していません。");
 grantEventRewards(s,mission.rewards);
 s.claims[mission.id]=true;
 return mission;
}
function resumeSuggestion(s,now=Date.now()){
 const stageLabel=C.stages[Math.max(0,s.stage-1)]?.label||"1-1";
 const fight=s.combat;
 const unfinished=fight&&!fight.won&&!fight.defeated&&!huntExpired(s,now);
 if(unfinished){
  const special=!!(fight.eventId||fight.legendId);
  const place=special?"イベント討伐":"ステージ "+(C.stages[fight.index]?.label||stageLabel);
  return {route:special?"eventFight":"story",title:"討伐の続きへ",detail:place+"で中断しています。",label:"続ける",icon:"story"};
 }
 if(s.festival?.spore?.endsAt<=now)
  return {route:"team",title:"フューズが完成しました",detail:"編成で新しい仲間を受け取れます。",label:"編成へ",icon:"team"};
 if(fight?.defeated&&!huntExpired(s,now)){
  const i=fight.team?.find(id=>id!==null&&owns(s,id)&&s.levels[id]<C.upgrade.maxLevel);
  if(i!==undefined){
   const cost=upgradeCost(s,i,now);
   if(s.coins>=cost.coins&&s.materials>=cost.materials)
    return {route:"upgrade",index:i,title:"仲間を強化しよう",detail:chars[i].name+"を強化して再挑戦できます。",label:"強化へ",icon:"upgrade"};
  }
 }
 const job=C.jobs.findIndex(j=>s.jobs?.[j.id]?.end<=now);
 if(job>=0)return {route:"jobs",index:job,title:"バイト報酬が届いています",detail:C.jobs[job].name+"から受け取れます。",label:"受取へ",icon:"job"};
 if(s.hunt?.pending||s.lastHunt?.pending||fight?.won||huntExpired(s,now))
  return {route:s.lastHunt?.pending||huntExpired(s,now)?"huntEnd":fight?.eventId||fight?.legendId?"eventFight":"story",title:"前回の討伐を確認",detail:"討伐の結果や進行状況を確認できます。",label:"確認する",icon:"story"};
 if(s.resumeView==="upgrade"){
  const i=s.team?.find(id=>id!==null&&owns(s,id)&&s.levels[id]<C.upgrade.maxLevel);
  if(i!==undefined)return {route:"upgrade",index:i,title:"強化画面に戻る",detail:chars[i].name+"の育成を続けられます。",label:"強化へ",icon:"upgrade"};
 }
 if(allMissions(s,now).some(m=>!s.claims?.[m.id]&&missionProgress(s,m)>=m.goal))
  return {route:"missions",title:"ミッション報酬を受け取れます",detail:"達成済みのミッションがあります。",label:"確認する",icon:"mission"};
 return {route:"story",title:"次の討伐へ",detail:"ステージ "+stageLabel+"から冒険を続けましょう。",label:"討伐へ",icon:"story"};
}
const sporeClearGoal=10;
if(typeof document==="undefined"){module.exports={creditSporeClear,resumeSuggestion,initial,draw,drawCharacter,reward,upgrade,exchange,assign,collect,read,write,upgradeCost,playerLevel,slotOpen,shopOffers,stockRemaining,materialRecommendation,missionProgress,claimMission,grantLevelRewards,allMissions,evolutionStage,evolveSecret,power,vitality,battleRewards,drawTen,queueSave,flushPending,eventStageRewards,legendDrop,trainingReward,jobRewards,jobFinds,jobInfo,jobUpgradeCost,upgradeJob,skillStats,combatPower,teamPower,grantEventRewards,owns,rebirth,rebirthCount,rebirthMultiplier,journeyNormalize,beginHunt,endHunt,huntPresence,huntExpired,huntClear,chooseBlessing,huntBonus,proficiency,branchCapacity,selectedBranches,setBranch,learn,gatherHerbs,brewPotion,huntBlessings,branchNodes,applyFossil:L.applyFossil,openBlock:L.openBlock};return}
let gardenController=null,rebirthDialog=null,materialOffer=null,branchPreviewDialog=null,lastReboundStamp="";
if(!localStorage.getItem(C.saveKey))write(initial());
window.gameSaveState=()=>saveState;
window.saveGameNow=()=>{
 try{
  const s=read();s.combat=battle;write(s);
  return {ok:true,time:s.savedAt};
 }catch(e){return {ok:false,message:"保存できませんでした。端末の空き容量とブラウザの保存設定をご確認ください。"}}
};
window.gameStats=()=>{const s=read();return {...s,combat:battle?cloneSave(battle):null,playerLevel:playerLevel(s),levelReward:s.lastLevelReward}};
let revealAt=0,lastRevealSound="";
let page,view,slot=0,selected=19,stage=0,banner=0,job=0,detail=null,offer=null,quote=0,battle=null,msg="",rolling=null,inflight=false,orderDialog=null,gestureController=null,lastSpellStamp="",lastEnemyStamp="",attackImages=new Map(),mutationDialog=null,characterDialog=null,detailCharacter=19,holdTimer=null,holdOrigin=null;
const titles={strawberryReveal:"ストロベリーの贈り物",codeReveal:"コード報酬",fusionReveal:"フューズ結果",eventHub:"星祭りの特設施設",herbs:"薬草の庭",potionShop:"回復薬店",branches:"熟練の枝",blessing:"連続討伐の祝福",huntEnd:"討伐の記録",settings:"設定",daily:"デイリー",story:"ボス討伐",team:"パーティ編成",summon:"召喚",jobs:"バイト",shop:"ショップ",missions:"ミッション",events:"イベント",news:"お知らせ",upgrade:"仲間の強化",exchange:"季節の交換所",fight:"ボス討伐",result:"討伐結果",blockReveal:"ブロック開封",summonReveal:"召喚の扉"};
const btn=(label,action,param="",cls="")=>'<button class="g-btn '+cls+'" data-do="'+action+'" data-v="'+param+'">'+(buttonIcon(action,param)?'<img class="small-icon" src="art/ui/'+buttonIcon(action,param)+'.png" alt="">':'')+label+'</button>';
const buttonIcon=(action,param)=>({upgrade:"upgrade",evolve:"upgrade",jobUpgrade:"upgrade",chooseFossil:"mutation-fossil",auto:"auto",draw:"ticket",banner:"summon",assign:"job",start:"story",claim:"mission"}[action] || (action==="go" && ({events:"events",exchange:"exchange",summon:"summon",story:"story",upgrade:"upgrade"}[param])));
const img=(i,size="")=>i===null?'<span>空き枠</span>':'<img class="g-sprite '+(chars[i]?.facing==='right'?'faces-right ':'')+size+'" alt="'+(chars[i]?.name||"空き枠")+'" src="'+(window.gameAssetURL?window.gameAssetURL(chars[i].art):chars[i].art)+'">';
const date=n=>new Date(n).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
const period=(s,e)=>date(s.start+e.from*day)+" 〜 "+date(s.start+e.to*day);
const row=(title,body,action="")=>'<article class="g-row"><div><strong>'+title+'</strong><p>'+body+'</p></div>'+action+'</article>';
const resourceIcons={coins:"art/ui/coins.png",gems:"art/ui/gem.png",tickets:"art/ui/ticket.png",materials:"art/gem.svg",potions:"art/ui/potion.png",herbs:"art/ui/herb.png",goldTickets:"art/ui/exchange.png",fossil_star:"art/ui/mutation-fossil.png",luckyRare:"art/lucky/rare.webp",xp:"art/ui/player-level.png",eventTickets:"art/ui/ticket.png"};
const luckArt=factor=>C.personalLuck.factors.includes(Number(factor))&&Number(factor)!==2?'art/ui/luck-'+factor+'.webp':'art/ui/luck.png';
const resourceIcon=(key)=>{const fossil=key.startsWith('fossil_'),luck=/^luck(2|4|8|16|32|50)$/.test(key),label=fossil?(C.mutationTypes[key.slice(7)]?.name||'')+'変異付与化石':luck?'ラック ×'+key.slice(4):names[key]||key;return '<img class="resource-icon '+(key==='eventTickets'?'event-ticket-icon':'')+'" src="'+(fossil?'art/ui/mutation-fossil.png':luck?luckArt(key.slice(4)):resourceIcons[key])+'" alt="'+label+'" title="'+label+'">'};
function rewardIcons(rewards){
 return '<span class="reward-icons">'+Object.entries(rewards).map(([key,amount])=>'<span title="'+(names[key]||key)+' ×'+amount+'">'+resourceIcon(key)+(/^luck(2|4|8|16|32|50)$/.test(key)?'<b>×'+key.slice(4)+'</b><small>'+amount+'個</small>':'<b>'+amount.toLocaleString("ja-JP")+'</b>')+(key.startsWith('fossil_')?'<small>'+C.mutationTypes[key.slice(7)]?.name+'</small>':'')+'</span>').join("")+'</span>';
}
const wallet=s=>'<div class="g-wallet resource-wallet">'+["materials","potions","goldTickets","eventTickets"].map(key=>'<span>'+resourceIcon(key)+'<b>'+s[key].toLocaleString()+'</b></span>').join("")+'</div>';
const mutationIcons=m=>Object.entries(C.mutationTypes).filter(([key])=>m?.[key]).map(([key,type])=>'<img class="mutation-icon" src="'+type.icon+'" alt="'+type.name+'変異" title="'+type.name+'変異">').join("");

const routes=new Set(["strawberryReveal","codeReveal","fusionReveal","eventHub","herbs","potionShop","branches","blessing","huntEnd","team","story","jobs","shop","missions","events","summon","exchange","upgrade","news","daily","summonReveal","settings","eventFight","blockReveal"]);
function dismissHuntRecord(s){
 if(s.lastHunt)s.lastHunt.pending=false;
 s.combat=null;s.storyCombat=null;battle=null;
}
function showScreen(key,index=null){
  clearTimeout(noticeScrollTimer);
  if(!page){
    page=document.getElementById("game-page");
    page.addEventListener("change",e=>{
     if(e.target.dataset.fusionSlot!==undefined){
      fusionSlots[Number(e.target.dataset.fusionSlot)]=e.target.value===""?null:Number(e.target.value);
      fusionSlots=Array.from({length:3},(_,i)=>fusionSlots[i]??null);
      render();return;
     }
     if(e.target.dataset.jobSelect===undefined)return;const k=Number(e.target.dataset.jobSelect),id=Number(e.target.value),el=page.querySelector('[data-worker="'+k+'"]'),pay=page.querySelector('[data-job-rewards="'+k+'"]');
     if(el)el.innerHTML=img(id);if(pay)pay.innerHTML=rewardIcons(jobRewards(read(),C.jobs[k],id));
    });
    const cancelHold=()=>{clearTimeout(holdTimer);holdTimer=null;holdOrigin=null};
    page.addEventListener("pointerdown",e=>{const block=e.target.closest("[data-block]");if(!block||e.button>0)return;cancelHold();holdOrigin={x:e.clientX,y:e.clientY};holdTimer=setTimeout(()=>{cancelHold();openLuckyBlock(block.dataset.block)},550)});
    page.addEventListener("pointermove",e=>{if(holdOrigin&&Math.hypot(e.clientX-holdOrigin.x,e.clientY-holdOrigin.y)>12)cancelHold()});
    for(const event of ["pointerup","pointercancel","pointerleave"])page.addEventListener(event,cancelHold);
    page.addEventListener("contextmenu",e=>{if(e.target.closest("[data-block]"))e.preventDefault()});
    page.addEventListener("keydown",e=>{const block=e.target.closest("[data-block]");if(block&&["Enter"," "].includes(e.key)){e.preventDefault();openLuckyBlock(block.dataset.block)}});
    page.addEventListener("click",e=>{
      const button=e.target.closest("[data-do]");
      if(button)action(button.dataset.do,button.dataset.v,button);
    });
  }
  clearTimeout(holdTimer);holdTimer=null;holdOrigin=null;
  if(view==="huntEnd"&&key!=="huntEnd"){
   const s=read();dismissHuntRecord(s);queueSave(s,true,false);
  }
  view=routes.has(key)?key:"home";
  if(view==="huntEnd"&&!read().lastHunt?.pending)view="home";
  if(view==="story")noticeKey="main";
  if(view==="eventHub"){
   const room=X.opened().find(e=>!index||e.id===index);
   if(room)festivalTab=room.id;else if(index==="characterfusion"&&read().festival.spore)festivalTab=index;else view="events";
  }
  if(view==="story"&&isSpecialBattle(battle)){
   const s=read();battle=s.storyCombat||null;s.combat=battle;delete s.storyCombat;write(s);
  }
  if(view==="eventFight")view=isSpecialBattle(battle)?(battle.won||battle.defeated?"result":"fight"):"events";
  msg="";offer=null;detail=view==="events"?index:null;
  if(view==="story"){if(battle){stage=battle.index;view=battle.won||battle.defeated?"result":"fight"}else stage=read().stage-1}
  if(view==="summonReveal"&&!rolling)view="summon";
  const journey=read();if(["story","fight","result","blessing"].includes(view)&&(journey.hunt?.pending||journey.hunt?.reveal))view="blessing";if(journey.lastHunt?.pending&&["story","home","fight"].includes(view)&&!journey.hunt?.active)view="huntEnd";
  window.MushroomAudio?.scene(view==="result"?(battle?.won?"victory":"defeat"):view);
  updateHuntPresence();
  const home=view==="home";
  document.querySelector(".world").hidden=!home;
  page.hidden=home;
  for(const button of document.querySelectorAll("#dock [data-game]")){
    const current=button.dataset.game===key;
    button.classList.toggle("active",current);
    if(current)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
  }
  document.title=(titles[view]||"ホーム")+" | キノコ王国無双";
  if(["summonReveal","blockReveal"].includes(view))page.dataset.revealComplete="no";
  if(view==="fight"&&battle)K.hydrate(battle,Date.now());

  if(view!=="fight")window.MushroomUI?.cancelStageIntro?.();
  if(home){gardenController?.dispose();gardenController=null;gestureController?.dispose();gestureController=null;releaseAttackImages();page.innerHTML=""}else render();
  window.scrollTo(0,0);if(window.updateGameViewport)window.updateGameViewport();
  if(view==="events"&&detail!==null)jumpToEvent(detail);
}
function jumpToEvent(target){
 const list=E.current(),event=list.find(e=>e.id===String(target))||(typeof target==="number"?list[target]:null);if(!event)return;
 const card=page.querySelector('[data-live-event="'+event.id+'"]');if(!card)return;
 card.classList.add("event-jump-target");card.scrollIntoView?.({block:"start",behavior:window.MushroomUI?.reduced?.()?"auto":"smooth"});card.focus?.({preventScroll:true});
}
function restoreRoute(){
  const [key,index]=location.hash.slice(1).split("/");
  let target=null;if(index!==undefined){try{target=decodeURIComponent(index)}catch(e){target=null}}
  showScreen(key||"home",target!==null&&/^\d+$/.test(target)?Number(target):target);
}
function open(key,index=null){
  const hash="#"+key+((key==="events"||key==="eventHub")&&index!==null?"/"+encodeURIComponent(index):"");
  if(location.hash!==hash)history.pushState(null,"",hash);
  showScreen(key,index);
}
window.addEventListener("popstate",restoreRoute);
window.openGame=open;
const returningPlayer=(()=>{try{return !!localStorage.getItem(C.saveKey)}catch(_){return false}})();
let resumeNoticeShown=false;
function showResumeNotice(){
 if(!returningPlayer||resumeNoticeShown)return;
 resumeNoticeShown=true;
 const suggestion=resumeSuggestion(read());
 const notice=document.createElement("aside");
 notice.className="resume-notice";
 notice.setAttribute("aria-label","前回の続き");
 notice.innerHTML='<img class="resume-icon" alt=""><div role="status"><small>前回の続き</small><strong></strong><p></p></div><button class="resume-action" type="button"></button><button class="resume-close" type="button" aria-label="閉じる">×</button>';
 notice.querySelector("img").src="art/ui/"+suggestion.icon+".png";
 notice.querySelector("strong").textContent=suggestion.title;
 notice.querySelector("p").textContent=suggestion.detail;
 const button=notice.querySelector(".resume-action");
 button.textContent=suggestion.label;
 let timer=null;
 function dismiss(){
  if(notice.dataset.leaving)return;
  clearTimeout(timer);notice.dataset.leaving="yes";
  setTimeout(()=>notice.remove(),340);
 }
 notice.querySelector(".resume-close").onclick=dismiss;
 button.onclick=()=>{
  dismiss();
  if(suggestion.route==="jobs")workSite=suggestion.index;
  if(suggestion.route==="upgrade")selected=suggestion.index;
  open(suggestion.route);
 };
 document.body.append(notice);
 timer=setTimeout(dismiss,6000);
}
window.restoreGameRoute=restoreRoute;
window.showGameResumeNotice=showResumeNotice;
const rarityName={common:"コモン",rare:"レア",legendary:"レジェンダリー",secret:"シークレット"};
const levelBadge=(s,i)=>'<span class="card-level-badge'+(mastered(s,i)?' mastered':'')+'" aria-label="レベル'+s.levels[i]+'"><small>Lv.</small><b>'+s.levels[i]+'</b></span>';
function roster(s,mode){
 return '<div class="g-grid">'+chars.map((c,i)=>{
 if(!owns(s,i)||c.disabled)return "";
 const form=evolutionStage(s,i);
 if(mode==="team")return '<button class="g-card roster-summary rarity-'+c.rarity+'" data-do="characterDetail" data-v="'+i+'" aria-label="'+c.name+'の詳細">'+levelBadge(s,i)+img(i,"evo-"+form+(mastered(s,i)?" mastery-sprite":""))+'<strong>'+c.name+'</strong><span class="roster-meta"><small class="rarity-label">'+rarityName[c.rarity]+'</small></span></button>';
 return '<button data-role="'+c.combatRole+'" class="g-card rarity-'+c.rarity+' '+(mode==="upgrade"&&i===selected?"chosen":"")+'" data-do="'+(mode==="team"?"equip":"pick")+'" data-v="'+i+'">'+img(i,"evo-"+form+(mastered(s,i)?" mastery-sprite":""))+'<strong>'+c.name+'</strong><small>'+K.roles[c.combatRole].name+' / '+K.elements[c.element]+mutationIcons(s.mutations[c.id])+' · Lv.'+s.levels[i]+'</small><small class="talent-label">'+C.combatTalents[c.talent].name+'</small><span class="evolution-label">第'+form+'形態</span>'+(c.rarity==="common"?'<small>重複 ×'+(s.duplicateCounts[c.id]||0)+'</small>':'')+'</button>';
 }).join("")+'</div>';
}
function teamRosterUI(s){
 const groups=Object.entries(rarityName).map(([key,label])=>({key,label,ids:chars.map((c,i)=>({c,i})).filter(({c,i})=>c.rarity===key&&!c.disabled&&owns(s,i)).map(v=>v.i)}));
 const intro='<section class="roster-index" data-roster-home><small>CHARACTER COLLECTION</small><h3>レア度を選ぶ</h3>'+groups.map(g=>'<button data-do="rosterJump" data-v="'+g.key+'" '+(!g.ids.length?'disabled':'')+' class="rarity-'+g.key+'"><span>'+g.label+'</span><b>'+g.ids.length+'</b></button>').join('')+'</section>';
 return '<div class="roster-rail" tabindex="0" aria-label="所持キャラクター 横スクロール">'+intro+groups.filter(g=>g.ids.length).map(g=>'<button class="roster-return rarity-'+g.key+'" data-roster-start="'+g.key+'" data-do="rosterHome"><b>←</b><span>レア度へ</span><small>'+g.label+'</small></button>'+g.ids.map(i=>{const c=chars[i],form=evolutionStage(s,i);return '<button class="g-card roster-summary rarity-'+c.rarity+'" data-do="characterDetail" data-v="'+i+'" aria-label="'+c.name+'の詳細">'+levelBadge(s,i)+img(i,"evo-"+form+(mastered(s,i)?' mastery-sprite':''))+'<strong>'+c.name+'</strong><span class="roster-meta"><small class="rarity-label">'+rarityName[c.rarity]+'</small></span></button>'}).join('')).join('')+'</div>';
}
function rosterWarp(rarity){const rail=page?.querySelector('.roster-rail'),target=rarity?rail?.querySelector('[data-roster-start="'+rarity+'"]'):rail?.querySelector('[data-roster-home]');if(!rail||!target)return;rail.scrollTo({left:Math.max(0,target.offsetLeft-10),behavior:read().effectsLite?'auto':'smooth'});window.MushroomAudio?.play('navigate');}
function luckInventoryUI(s){
 const active=L.activeLuck(s),minutes=C.personalLuck.durationMs/60000;
 return '<section class="luck-inventory"><header><h3><img src="art/ui/luck.png" alt="">ラック</h3>'+(active>1?'<span class="personal-luck">×'+active+' '+countdownElement(s.luckUntil)+'</span>':'<small>1個 '+minutes+'分</small>')+'</header><div class="luck-stacks">'+C.personalLuck.factors.map(factor=>'<button data-do="luckPreview" data-v="'+factor+'" class="luck-stack luck-'+factor+'" '+(!(s.luckItems[factor]>0)||active>factor?'disabled':'')+'><img src="'+luckArt(factor)+'" alt=""><b>×'+factor+'</b><span>'+s.luckItems[factor]+'個</span></button>').join('')+'</div></section>';
}
let luckDialog=null,pendingLuckFactor=null;
function showLuck(factor){
 const s=read();demand(s.luckItems[factor]>0,'このラックは所持していません。');
 if(!luckDialog){luckDialog=document.createElement('dialog');luckDialog.className='order-dialog luck-dialog';document.body.append(luckDialog);luckDialog.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)action(b.dataset.do,b.dataset.v)})}
 const active=L.activeLuck(s),extension=active===factor;
 luckDialog.innerHTML='<div class="order-content"><img class="luck-confirm-icon" src="'+luckArt(factor)+'" alt=""><h3>ラック ×'+factor+' を使いますか？</h3><p>1個消費・15分間。'+(extension?'発動中の残り時間に15分追加します。':active>1?'現在のラックを上書きし、残り時間は15分になります。':'')+'</p><small>イベントとの重複は最大倍率を適用。正月・ラッキーブロックガチャには無効です。</small><div class="g-actions">'+btn('発動する','activateLuck',factor,'green')+btn('戻る','cancelLuck')+'</div></div>';
 pendingLuckFactor=Number(factor);if(!luckDialog.open)luckDialog.showModal();
}
let receiptTimer=null;
function showJobReceipt(rewards){
 let notice=document.getElementById('job-receipt');if(!notice){notice=document.createElement('aside');notice.id='job-receipt';notice.className='job-receipt';notice.setAttribute('role','status');document.body.append(notice)}clearTimeout(receiptTimer);notice.innerHTML='<strong>バイト回収</strong>'+rewardIcons(rewards);notice.hidden=false;receiptTimer=setTimeout(()=>{notice.hidden=true},5000);
}
function teamOrderControls(s){
 const id=s.team[slot];
 if(id==null||!slotOpen(s,slot))return "";
 const move=(label,target)=>target>=0&&target<3&&slotOpen(s,target)?btn(label,"moveParty",target):"";
 const controls=move("← 左へ",slot-1)+move("右へ →",slot+1);
 return controls?'<div class="party-order" aria-label="出撃順の並べ替え"><small>出撃順</small><strong>'+chars[id].name+'</strong>'+controls+'</div>':"";
}
function teamUI(s){
 const frontline=s.team.slice(0,3).filter(id=>id!==null&&owns(s,id));
 const doctrine='<section class="party-doctrine '+(s.teamTacticsAcknowledged?'acknowledged':'')+'"><small>SUMMON TACTICS</small><h3>3体編成・戦場には1体</h3><p>交代は1ターンを消費。戦闘不能後の交代も敵のターンになるので、早めに判断しよう。ジェスチャーは全キャラ共通、技名と効果はキャラごとに異なります。</p><div>'+frontline.map(id=>'<span class="role-chip" data-role="'+chars[id].combatRole+'">'+K.roles[chars[id].combatRole].name+' / '+K.elements[chars[id].element]+'</span>').join("")+'</div>'+teamOrderControls(s)+(s.teamTacticsAcknowledged?'':btn('OK','ackTeamTactics','','green'))+'</section>';
 return fusionInbox(s.festival.spore)+(s.teamTacticsAcknowledged?'':doctrine)+'<div class="team-strength"><img src="art/ui/team.png" alt=""><div><small>全体戦闘力</small><b>'+teamPower(s).toLocaleString()+'</b></div></div><h3>召喚パーティ</h3><div class="g-party">'+[0,1,2].map(index=>{const id=s.team[index]??null;return '<button class="g-slot '+(index===slot?'chosen':'')+' rarity-'+(chars[id]?.rarity||'empty')+'" data-do="slot" data-v="'+index+'">'+(id===null?'':levelBadge(s,id))+img(id)+'<b>'+(chars[id]?.name||"空き枠")+'</b><small>'+(id===null?"編成可能":rarityName[chars[id].rarity])+'</small></button>'}).join("")+'</div>'+btn("選択中の枠を外す","unequip","","amber")+blockInventoryUI(s)+'<h3>所持キャラクター</h3>'+teamRosterUI(s)+btn("強化へ","go","upgrade")+(s.teamTacticsAcknowledged?doctrine:"");
}
function blockImage(block){if(block.mutation==="candy")return '<img class="block-icon" src="art/lucky/candy.webp" alt="キャンディイベントラッキーブロック">';if(block.mutation==="rainbowdragon")return '<img class="block-icon" src="art/lucky/rainbow-dragon.webp" alt="イベントラッキーブロック">';return '<img class="block-icon" src="art/lucky/'+block.tier+'.webp" alt="'+({rare:"レア",legendary:"レジェンダリー",secret:"シークレット"}[block.tier])+'ラッキーブロック">'}
function blockInventoryUI(s){
 return luckInventoryUI(s)+(s.luckyBlocks.length?'<section class="block-inventory"><header><h3>ラッキーブロック</h3><small>長押しで1個開封</small></header><div class="g-grid">'+s.luckyBlocks.map(b=>'<button class="g-card block-card rarity-'+b.tier+'" data-block="'+b.uid+'" aria-label="'+(b.mutation?C.mutationTypes[b.mutation].name+'変異・':'')+'ラッキーブロック '+b.count+'個">'+blockImage(b)+'<span class="stack-count">×'+b.count+'</span><strong>'+({rare:'レア',legendary:'レジェンダリー',secret:'シークレット'}[b.tier])+'</strong>'+(b.mutation?'<span class="mutation-badge">'+C.mutationTypes[b.mutation].name+'</span>':'')+'</button>').join('')+'</div></section>':'');
}
function openLuckyBlock(uid){return mutate(s=>{rolling=L.openBlock(s,uid);s.lastBlockOpening=rolling},()=>{revealAt=Date.now();window.MushroomAudio?.preload?.();window.MushroomAudio?.play("summonStart");open("blockReveal")},true)}
const trailMilestones=[
 {label:"1-5",title:"パーティを整える",tip:"編成で仲間を出撃枠に入れておくと、戦闘中に交代できます。",route:"team",action:"編成を見る",reward:{coins:6000,materials:25,potions:2}},
 {label:"2-5",title:"主力を育てる",tip:"よく使う仲間から育てると、攻撃力とHPをまとめて伸ばせます。",route:"upgrade",action:"強化へ",reward:{coins:14000,materials:55,potions:3}},
 {label:"4-5",title:"結界で反撃に備える",tip:"敵の攻撃がきついときは、円を描いて結界を張ってから攻めましょう。",route:"upgrade",action:"強化へ",reward:{coins:24000,materials:95,potions:4}},
 {label:"6-5",title:"熟練の技を試す",tip:"プレイヤーLv.20で熟練の枝が解放されます。よく使う技に特性を選べます。",route:"branches",action:"熟練の枝へ",reward:{coins:38000,materials:150,potions:5,fossil_star:1}}
].map(goal=>({...goal,index:C.stages.findIndex(stage=>stage.label===goal.label)}));
const trailSupport={materials:30,potions:3};
function trailStatus(s){
 const cleared=goal=>goal.index>=0&&(s.completed||s.stage>goal.index+1);
 const waiting=trailMilestones.filter(goal=>!s.claims["trail-"+goal.label]);
 const claimable=waiting.filter(cleared);
 const next=waiting.find(goal=>!cleared(goal));
 const index=s.stage-1,key="trail-support-"+index;
 const used=Object.keys(s.claims).filter(id=>id.startsWith("trail-support-")&&s.claims[id]).length;
 const support=!s.completed&&index<=trailMilestones.at(-1).index&&!s.claims[key]&&used<3&&(s.resolve?.["story-"+index]||0)>=2;
 return {claimable,next,support,remaining:Math.max(0,3-used),supportKey:key};
}
function claimTrail(s,label){
 const status=trailStatus(s);
 if(label==="support"){
  demand(status.support,"再挑戦支援の受取条件を確認してください。");
  grantEventRewards(s,trailSupport);
  s.claims[status.supportKey]=true;
  return;
 }
 const goal=status.claimable.find(item=>item.label===label);
 demand(goal,"この到達報酬はまだ受け取れません。");
 grantEventRewards(s,goal.reward);
 s.claims["trail-"+label]=true;
}
window.gameTrailStatus=()=>trailStatus(read());
function trailPanel(s){
 const {claimable,next,support,remaining}=trailStatus(s);
 if(!claimable.length&&!next&&!support)return "";
 const claimRows=claimable.map(goal=>'<div class="trail-reward"><span><strong>'+goal.label+' クリア報酬</strong>'+rewardIcons(goal.reward)+'</span>'+btn("受け取る","claimTrail",goal.label,"amber")+'</div>').join("");
 const focus=next?'<div class="trail-goal"><strong>次の目標　'+next.label+' をクリア</strong><p>'+next.tip+'</p>'+rewardIcons(next.reward)+btn(next.action,"go",next.route,"green")+'</div>':"";
 const recovery=support?'<div class="trail-reward"><span><strong>再挑戦支援 · 残り'+remaining+'回</strong>'+rewardIcons(trailSupport)+'</span>'+btn("支援を受け取る","claimTrail","support","green")+'</div>':"";
 return '<section class="trail-panel" aria-labelledby="trail-title"><h3 id="trail-title">冒険者の道しるべ</h3>'+recovery+claimRows+focus+'</section>';
}
let noticeKey="main",noticeScrollTimer;
function sporeProgress(s){return Math.max(0,Math.floor(Number(s.sporeStoryClears)||0))%sporeClearGoal}
function creditSporeClear(s,index,now=Date.now()){
 if(s.completed||s.stage!==index+1||!E.has("spore",now))return 0;
 const count=sporeProgress(s)+1;
 s.sporeStoryClears=count%sporeClearGoal;
 if(count<sporeClearGoal)return 0;
 s.goldTickets=(s.goldTickets||0)+1;
 return 1;
}
function storyUI(s){
 const st=C.stages[s.stage-1],cleared=s.completed?C.stages.length:s.stage-1;
 const notices=[{key:"main",category:"物語 "+st.label,name:st.name,art:"art/kingdom.webp",action:"start",value:s.stage-1},
 ...E.stageCurrent().map(e=>({...e,art:e.cover,category:"期間限定",action:"eventStart",value:e.id})),
 ...E.legendCurrent().map(e=>({...e,category:"伝説",action:"legendStart",value:e.id}))];
 if(cleared&&!s.hunt?.active)for(const i of new Set([cleared-1,0]))notices.push({key:"practice"+i,category:"修練 "+C.stages[i].label,name:C.stages[i].name,art:"art/battle-arena.webp",action:"practice",value:i});
 const active=notices.find(e=>e.key===noticeKey)||notices[0];noticeKey=active.key;
 const sheets=notices.map(e=>`<button class="notice" data-do="notice" data-v="${e.key}" aria-pressed="${e===active}"><small>${e.category}</small><img src="${e.art}" alt=""><strong>${e.name.replace(/ステージ$/,'')}</strong></button>`).join('');
 const detail=active.action==='eventStart'?rewardIcons(eventStageRewards(active)):active.action==='legendStart'?active.bosses.map(b=>chars.find(c=>c.id===b.id).name).join(' ・ '):active.action==='practice'?'クリア済みのコースをもう一度':s.completed?C.campaign.finalLabel+' 全ステージ制覇！':'子分3体を倒し、ボスと護衛に挑め';
 return `<section class="quest-wood"><h3>討伐掲示板</h3><div class="papers">${sheets}</div></section><section class="contract"><div><strong>${active.category}　${active.name}</strong><div>${detail}</div>${active.end?'残り '+countdownElement(active.end):''}</div>${btn(active.action==='practice'?'修練開始':'討伐開始',active.action,active.value,'amber')}</section>${trailPanel(s)}<details class="field-guide"><summary>戦い方と操作ガイド</summary><p>敵をタップして狙い、横線・円・V字で通常技、Z字で必殺。交代は1ターン、回復薬は自分のターンに1回使えます。</p>${btn("操作ガイド","tutorialReplay","all")}</details>`;
}
const seasonDate=new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit",hourCycle:"h23"});
function summonBanners(){return C.banners.filter(b=>(!b.lucky||L.luckyDay())&&(!b.eventMutation||E.summonWindow(b.id)))}
function summonUI(s){
 const banners=summonBanners();banner=Math.min(banner,banners.length-1);
 const tabs='<nav class="gacha-tabs" aria-label="ガチャ切替">'+banners.map((b,i)=>'<button data-do="banner" data-v="'+i+'" class="'+(i===banner?'active':'')+'">'+b.name.replace(/ガチャ$/,"")+'</button>').join("")+'</nav>';
 return tabs+'<div class="gacha-carousel" id="gacha-carousel" tabindex="0" aria-label="左右にスワイプしてガチャ切替">'+banners.map((b,i)=>{
 const now=Date.now(),available=(!b.lucky||!!L.luckyDay(now))&&(b.startAt===undefined||now>=b.startAt)&&(b.endAt===undefined||now<b.endAt);
 const wallet=b.wallet||"tickets";
 const gold=wallet==="tickets"||b.allowGold===true;
 const until=b.eventMutation?E.summonWindow(b.id,now)?.end:b.lucky?L.luckyDay(now)?.end:b.endAt;
 const period=b.startAt===undefined||b.endAt===undefined?'':'<p class="season-period">'+seasonDate.format(b.startAt)+'〜'+seasonDate.format(b.endAt)+'（日本時間）</p>';
 const stock='<div class="ticket-stock"><span>'+resourceIcon(wallet)+names[wallet]+' <b>×'+(s[wallet]||0)+'</b></span>'+(gold?'<span>ゴールド <b>×'+(s.goldTickets||0)+'</b></span>':'')+'</div>';
 const actions=available?'<div class="gacha-actions">'+btn("1回召喚","draw",b.id,"purple")+btn("10連召喚","drawTen",b.id,"purple")+(gold?btn("ゴールドチケットで召喚","goldDraw",b.id,"amber"):"")+'</div>':'<p class="season-period">'+(b.lucky?'ラッキーデー限定':now<b.startAt?'開催前です':'このガチャは終了しました')+'</p>';
 const links=available&&wallet!=="tickets"?'<div class="season-links">'+(b.lucky?"":btn("イベントミッション","seasonMissions","","green"))+btn("ショップへ","go","shop")+'</div>':'';
 const info='<details class="summon-info"><summary>ガチャの詳細</summary><p class="gacha-description">'+b.description+'</p><p>'+names[wallet]+'　1回 '+b.cost+'枚 ／ 10連 '+(b.cost*10)+'枚</p>'+(gold?'<p>ゴールドチケット　1回 1枚</p>':'')+period+'</details>';
 return '<section class="gacha-screen '+(b.wallet==='eventTickets'?'compact-season':'')+'" data-banner-index="'+i+'" data-theme="'+b.id+'"><h3>'+b.name+'</h3><img class="music-banner-image" src="'+b.cover+'" width="2172" height="724" alt="">'+(available&&until?'<div class="closing-time">終了まで '+countdownElement(until)+'</div>':'')+stock+actions+(available&&!b.lucky&&E.has("legendary")?'<p class="guarantee-note">10連は10枠目レジェンダリー確定。</p>':'')+links+info+'</section>';
 }).join("")+'</div>';
}
function connectGachaCarousel(){
 const carousel=page.querySelector("#gacha-carousel");
 if(!carousel)return;
 carousel.scrollLeft=banner*carousel.clientWidth;
 carousel.addEventListener("scroll",()=>{
  const index=Math.max(0,Math.min(summonBanners().length-1,Math.round(carousel.scrollLeft/carousel.clientWidth)));
  if(banner!==index) for(const info of carousel.querySelectorAll("details[open]"))info.open=false;
  banner=index;
  for(const tab of page.querySelectorAll(".gacha-tabs button"))tab.classList.toggle("active",Number(tab.dataset.v)===index);
 },{passive:true});
 carousel.addEventListener("keydown",event=>{
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
   event.preventDefault();banner=Math.max(0,Math.min(summonBanners().length-1,banner+(event.key==="ArrowRight"?1:-1)));
   carousel.scrollTo({left:banner*carousel.clientWidth,behavior:"smooth"});
  }
 });
}
window.openSummonBanner=id=>{
 const list=summonBanners(),index=list.findIndex(b=>b.id===id);if(index<0)return;const b=list[index],now=Date.now();
 if((b.startAt!==undefined&&now<b.startAt)||(b.endAt!==undefined&&now>=b.endAt)||(b.lucky&&!L.luckyDay(now))){open("summon");msg="この限定ガチャは開催期間外です。";render();return}
 banner=index;rolling=null;open("summon");
};
function beginSummon(gold,bannerId,ten=false){
 if(bannerId){const target=summonBanners().findIndex(b=>b.id===bannerId);demand(target>=0,"ガチャが見つかりません。");banner=target;}
 return mutate(s=>{const selectedBanner=summonBanners()[banner];demand(selectedBanner&&(!bannerId||selectedBanner.id===bannerId),"ガチャの開催期間が終了しました。");rolling=ten?drawTen(s,selectedBanner):draw(s,selectedBanner,Math.random,Date.now(),gold);rolling.bannerId=selectedBanner.id;rolling.summonMode=gold?"gold":ten?"ten":"single";s.lastSummon=rolling;},()=>{
  revealAt=Date.now();window.MushroomAudio?.preload?.();window.MushroomAudio?.play("summonStart",{haptic:[15,30,15]});open("summonReveal");
 },true);
}
function repeatSummonControl(result){
 const mode=result.summonMode||(result.batch?'ten':'single'),b=C.banners.find(b=>b.id===result.bannerId),wallet=mode==='gold'?'goldTickets':b?.wallet||'tickets',cost=mode==='gold'?1:(b?.cost||1)*(mode==='ten'?10:1);
 return btn('もう一度引く','repeatSummon','','purple')+(b?'<small class="repeat-summon-cost">'+resourceIcon(wallet)+' '+cost+'枚 · '+(mode==='ten'?'10連召喚':mode==='gold'?'シークレット確定':'1回召喚')+'</small>':'');
}
function repeatLastSummon(){
 demand(view==='summonReveal'&&Date.now()-revealAt>=revealDuration(),'演出が終わってから引けます。');const result=rolling||read().lastSummon;demand(result,'召喚結果を確認できません。');
 if(!result.bannerId){open('summon');return}
 const mode=result.summonMode||(result.batch?'ten':'single');return beginSummon(mode==='gold',result.bannerId,mode==='ten');
}
function revealMeta(result){
 const items=result?(result.batch?result.results:[result]):[],order={common:0,rare:1,legendary:2,secret:3};
 const rarity=items.reduce((best,item)=>{const next=item.block?.tier||chars[item.i]?.rarity||"common";return order[next]>order[best]?next:best},"common");
 return {rarity,secret:items.some(item=>!item.block&&chars[item.i]?.rarity==="secret")};
}
function revealDuration(){const result=rolling||(view==="blockReveal"?read().lastBlockOpening:read().lastSummon),meta=revealMeta(result);return read().effectsLite||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?C.summonVisuals.reduced:C.summonVisuals[meta.rarity]}
function summonCinematic(meta,lite){
 const count=lite?0:meta.secret?48:meta.rarity==="legendary"?28:16;
 return '<div class="summon-cinematic" aria-hidden="true"><div class="summon-aurora"></div><div class="summon-sigil"></div><div class="summon-halo halo-one"></div><div class="summon-halo halo-two"></div>'+Array.from({length:count},(_,i)=>'<i class="summon-star" style="--sx:'+(5+(i*37)%90)+'%;--sy:'+(6+(i*53)%87)+'%;--sd:'+(i%11*.12)+'s;--sr:'+(i*137.5)+'deg"></i>').join('')+(meta.secret?'<div class="secret-crown"><span></span><b>SECRET</b><span></span></div>':'')+'</div>';
}
function revealUI(){
 const elapsed=Date.now()-revealAt,revealed=elapsed>=revealDuration();
 const result=rolling||(view==="blockReveal"?read().lastBlockOpening:read().lastSummon);
 if(!result)return row("召喚","召喚結果を確認できません。",btn("召喚へ","go","summon"));
 const results=result.batch?result.results:[result];
 const order={common:0,rare:1,legendary:2,secret:3};
 const featured=results.reduce((best,item)=>order[item.block?.tier||chars[item.i].rarity]>order[best.block?.tier||chars[best.i].rarity]?item:best,results[0]);
 const rarity=featured.block?.tier||chars[featured.i].rarity,meta=revealMeta(result),lite=read().effectsLite||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const labels={common:"コモン",rare:"レア",legendary:"レジェンダリー",secret:"シークレット"};
 let content=result.openedBlock?'<div class="summon-gate opening-block">'+blockImage(result.openedBlock)+'</div><h3>開封中</h3>':'<div class="summon-gate"><img src="art/ui/summon.png" alt=""></div><h3>召喚の扉が開く…</h3>';
 if(revealed){
  const soundKey=view+":"+revealAt;if(lastRevealSound!==soundKey){lastRevealSound=soundKey;if(result.batch)window.MushroomAudio?.sequence?.("target",results.length,90);window.MushroomAudio?.play("reveal"+rarity[0].toUpperCase()+rarity.slice(1),{haptic:rarity==="secret"?[35,40,35,40,50]:rarity==="legendary"?[25,35,30]:15});}
  if(result.batch){
   content='<h3>10連召喚結果</h3><div class="summon-batch">'+results.map((item,index)=>{
    if(item.block)return '<article style="--reveal-i:'+index+'" class="summon-batch-card block-card rarity-'+item.block.tier+'">'+blockImage(item.block)+'<small>'+labels[item.block.tier]+'</small><strong>ブロック</strong>'+(item.block.mutation?'<span>'+C.mutationTypes[item.block.mutation].name+'</span>':'')+'</article>';
    const c=chars[item.i];
    return '<article style="--reveal-i:'+index+'" class="summon-batch-card rarity-'+c.rarity+'">'+img(item.i)+'<small>'+labels[c.rarity]+'</small><strong>'+c.name+'</strong><span>'+(item.dupe?'重複':'NEW')+'</span>'+mutationIcons(item.mutation)+(result.guaranteed&&index===9?'<b class="guaranteed-slot">確定枠</b>':'')+'</article>';
   }).join("")+'</div>';
   const refunded=results.reduce((sum,item)=>sum+item.refunded,0);
   if(refunded)content+='<p>召喚券 '+refunded+'枚還元</p>';
  }else{
   const item=results[0],c=chars[item.i];
   if(item.block)content='<div class="summon-reward block-reward">'+blockImage(item.block)+'<p>'+labels[item.block.tier]+'</p><h3>ラッキーブロック</h3>'+(item.block.mutation?'<p>'+C.mutationTypes[item.block.mutation].name+'変異</p>':'')+'<small>編成画面で長押しして開封</small></div>';
   else content='<div class="summon-reward">'+img(item.i,"large")+'<p>'+labels[c.rarity]+'</p><h3>'+c.name+'</h3><p>'+(item.dupe?'重複報酬 強化素材 ×'+C.duplicateMaterials:'新しい仲間が加わりました！')+'</p><p>'+mutationIcons(item.mutation)+'</p></div>';
  }
 }
 return '<section style="--ceremony:'+revealDuration()+'ms" class="summon-scene '+(meta.secret?'secret-summon ':'')+(lite?'summon-lite ':'')+(result.batch?'batch-scene ':'')+'rarity-'+rarity+(revealed?' revealed':'')+'"><div class="summon-orbit"></div>'+summonCinematic(meta,lite)+content+
 '<div class="summon-controls">'+(revealed?(view==="blockReveal"?btn("編成に戻る","go","team"):btn("召喚画面に戻る","go","summon")+repeatSummonControl(result)):btn("演出をスキップ","skipReveal"))+'</div></section>';
}
let workSite=0;
function jobsUI(s){
 const map=C.jobs.map((j,k)=>{
 const lv=jobInfo(s,j).level,rank=lv>=15?3:lv>=7?2:1,w=s.jobs[j.id];
 return '<button data-do="workSite" data-v="'+k+'" aria-pressed="'+(k===workSite)+'" class="site-rank-'+rank+'"><img src="art/ui/'+['herb','potion-shop','home'][k]+'.png" alt=""><b>'+j.name+'</b><small>Lv.'+lv+' · '+(w?w.end>Date.now()?countdownElement(w.end):'受取可':['採集','研究','交易'][k])+'</small></button>'
 }).join('');

 return '<div class="village-map">'+map+'</div><div class="g-job-list">' +C.jobs.map((j,k)=>{
  const assigned=s.jobs[j.id],info=jobInfo(s,j),eligible=chars.map((c,i)=>({c,i})).filter(({c,i})=>!c.disabled&&s.levels[i]>=j.minLevel&&!busy(s,i)&&!s.team.includes(i)).sort((a,b)=>Number(j.specialties.includes(b.c.combatRole))-Number(j.specialties.includes(a.c.combatRole)));
  const options=eligible.map(({c,i})=>'<option value="'+i+'">'+c.name+' / '+K.roles[c.combatRole].name+'</option>').join("");
  const character=assigned?.char??eligible[0]?.i??null,portrait=character===null?'<img src="art/ui/job.png" alt="派遣待ち">':img(character),pay=assigned?.rewards||(character!==null?jobRewards(s,j,character):info),duration=assigned?.seconds||info.seconds,cost=jobUpgradeCost(s,j),maxed=info.level>=C.jobUpgrade.maxLevel;
  let controls=options?'<select data-job-select="'+k+'" aria-label="派遣する仲間" id="g-job'+k+'">'+options+'</select>'+btn("派遣","assign",k,"green"):'<small>編成外の仲間が必要です</small>';
  if(assigned)controls=assigned.end>Date.now()?countdownElement(assigned.end):btn("受取","collect",k,"green");
  return '<article class="job-card" '+(k===workSite?'':'hidden')+'><header><img src="art/ui/'+["job","book","events"][k%3]+'.png" alt=""><div><h3>'+j.name+'</h3><span class="facility-level">Lv.'+info.level+'</span></div><div class="facility-specialties"><small>得意</small>'+j.specialties.map(role=>'<span class="role-chip" data-role="'+role+'">'+K.roles[role].name+'</span>').join("")+'</div></header><div class="worker-row"><div class="worker-portrait" data-worker="'+k+'">'+portrait+'</div><div class="worker-content">'+(assigned?'<strong>'+chars[assigned.char].name+'</strong><progress data-job-end="'+assigned.end+'" max="'+duration+'" value="'+Math.max(0,duration-Math.max(0,(assigned.end-Date.now())/1000))+'" aria-label="派遣の進捗"></progress>':'')+'<div class="g-job-actions"'+(assigned?' data-job-index="'+k+'" data-job-end="'+assigned.end+'"':'')+'>'+controls+'</div></div></div><div class="job-yield"><b>報酬</b><div data-job-rewards="'+k+'">'+rewardIcons(assigned?.rewards||pay.rewards||pay)+'</div><span class="job-duration"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 5v5l3 2"/></svg>'+duration+'秒</span></div><p class="job-find-hint">得意な役割で報酬＋35%</p><footer><div><progress max="'+C.jobUpgrade.maxLevel+'" value="'+info.level+'" aria-label="施設レベル"></progress>'+(maxed?'<small>施設レベル上限</small>':rewardIcons(cost))+'</div>'+(maxed?'<span class="facility-max">MAX</span>':btn("施設強化 +"+Math.round(((1+info.level*.6+info.level*info.level*.09)/info.multiplier-1)*100)+"%","jobUpgrade",k,"amber"))+'</footer></article>';
 }).join("")+'</div>';
}
function offerRewards(o){
 let extras='';
 if(o.fossils)extras+=Object.entries(o.fossils).map(([type,count])=>'<span class="fossil-reward" style="--mutation:'+C.mutationTypes[type].color+'"><img src="art/ui/mutation-fossil.png" alt="'+C.mutationTypes[type].name+'変異付与化石"><b>×'+count+'</b></span>').join('');
 if(o.blocks)extras+=Object.entries(o.blocks).map(([tier,count])=>'<span class="fossil-reward">'+blockImage({tier})+'<b>×'+count+'</b></span>').join('');
 if(o.eventBlocks)extras+=Object.entries(o.eventBlocks).map(([mutation,count])=>'<span class="fossil-reward">'+blockImage({tier:"secret",mutation})+'<b>×'+count+'</b></span>').join('');
 if(o.featured){
  const c=chars.find(c=>c.id===o.featured);
  extras+='<strong class="pack-featured-name">'+c.name+' ×1</strong>';
 }
 if(o.luckItems)extras+=Object.entries(o.luckItems).map(([factor,count])=>'<span class="personal-luck"><img src="'+luckArt(factor)+'" alt="">ラック ×'+factor+' ×'+count+'個</span>').join('');
 if(extras)return '<div class="special-rewards">'+extras+(o.rewards?rewardIcons(o.rewards):'')+'</div>';

 if(o.secretBanner)return '<span class="reward-icons"><span title="限定シークレット1体"><img class="resource-icon" src="art/ui/summon.png" alt="限定シークレット"><b>1</b></span></span>';
 return rewardIcons(o.rewards||{[o.item]:o.amount});
}
function offersUI(s,isExchange){
 const items=isExchange?C.offers.filter(o=>o.event):shopOffers();
 const products=items.map((o,k)=>{
  const current=price(s,o,Date.now());
  const type=o.secretBanner||o.featured?"secret":o.pack?"pack":Object.keys(o.rewards||{[o.item]:o.amount})[0];
  const icon=o.fossils?"art/ui/mutation-fossil.png":(o.luckMs||o.luckItems)?luckArt(Object.keys(o.luckItems||{})[0]):o.blocks?"art/lucky/legendary.webp":{secret:"art/ui/summon.png",pack:"art/ui/shop.png",materials:"art/gem.svg",tickets:"art/ui/ticket.png",potions:"art/ui/potion.png",herbs:"art/ui/herb.png",xp:"art/ui/player-level.png",eventTickets:"art/ui/ticket.png"}[type]||"art/ui/shop.png";
  const rate=current<o.base?(o.discount||Math.round((1-current/o.base)*100))+"% OFF":o.event?"季節限定":"通常価格";
  const range=o.rotation?'残り '+stockRemaining(s,o)+' / '+o.limit:o.event?'交換期限 '+date(s.start+eventFor(o.event).exchangeTo*day):'常設';
  const theme=type==='potions'||type==='herbs'?3:type==='materials'||o.fossils||o.rewards?.materials?2:1;
  const sold=o.rotation&&stockRemaining(s,o)<=0;
  const art=o.featured?poster(chars.find(c=>c.id===o.featured).art):o.pack||type==='materials'||theme===3&&type==='potions'?'art/outpost-'+theme+'.webp':icon;
  const cost=resourceIcon(o.wallet)+'<b>'+current.toLocaleString()+'</b>';
  return `<article class="ware ware-${theme}"><div class="ware-main"><div class="ware-art"><img src="${art}" alt=""><span>${rate}</span></div><div class="ware-copy"><h3>${o.name}</h3><small>${range}</small>${offerRewards(o)}</div></div><footer>${o.description?'<details><summary>詳細</summary><p>'+o.description+'</p></details>':''}<button class="ware-price" data-do="offer" data-v="${o.id}" ${sold?'disabled':''}>${sold?'売り切れ':(current<o.base?'<s>'+o.base.toLocaleString()+'</s>':'')+cost+' '+(o.event?'交換':'購入')}</button></footer></article>`;

 }).join("");
 return '<div class="market-sign"><b>'+(isExchange?'季節の交換所':'王国の特選品')+'</b>'+(isExchange?'':'<span>次の更新 '+countdownElement((Math.floor(Date.now()/C.shopRotation.refreshMs)+1)*C.shopRotation.refreshMs)+'</span>')+'</div><div class="wares">'+products+'</div>';
}
function countdown(ms){
 const seconds=Math.max(0,Math.ceil(ms/1000));
 return String(Math.floor(seconds/3600)).padStart(2,"0")+":"+String(Math.floor(seconds%3600/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
}
function countdownElement(until){return '<time class="live-countdown" data-until="'+until+'">'+countdown(until-Date.now())+'</time>'}
function updateCountdowns(){
 const waiting=page?.querySelector('.fusion-inbox[data-fusion-ready="false"]');
 if(waiting&&Date.now()>=Number(waiting.dataset.fusionUntil))render();
 const luckTime=view==='team'?page?.querySelector('.luck-inventory .live-countdown'):null;if(luckTime&&Number(luckTime.dataset.until)<=Date.now())render();
 for(const el of document.querySelectorAll(".live-countdown")){
  const text=countdown(Number(el.dataset.until)-Date.now());
  if(el.textContent!==text)el.textContent=text;
 }
 for(const el of document.querySelectorAll("time[data-job-end]")){
  const text=String(Math.max(0,Math.ceil((Number(el.dataset.jobEnd)-Date.now())/1000)));
  if(el.textContent!==text)el.textContent=text;
 }
 for(const el of document.querySelectorAll("progress[data-job-end]")){
  const value=Math.max(0,el.max-Math.max(0,(Number(el.dataset.jobEnd)-Date.now())/1000));
  if(el.value!==value)el.value=value;
 }
 for(const el of document.querySelectorAll(".g-job-actions[data-job-end]")){
  if(Date.now()>=Number(el.dataset.jobEnd)){
   const clock=page.querySelector('.village-map [data-v="'+el.dataset.jobIndex+'"] time');if(clock)clock.replaceWith("受取可");
   el.innerHTML=btn("受け取る","collect",el.dataset.jobIndex,"green");
   delete el.dataset.jobEnd;
  }
 }
}
function eventImage(e){return '<img class="event-art" src="'+e.art+'" alt="'+e.name+'">'}
let festivalTab='adventvoyage',festivalDialog=null,pendingFestival=null;
let fusionSlots=[],fusionResult=null,codeResult=null,strawberryResult=null;
let strawberrySlot=null,strawberryHits=0;
function refreshStrawberryGift(){
 const button=document.getElementById("strawberry-gift");
 if(button?.id!=="strawberry-gift")return;
 if(window.assetsReady===false||window.tutorialPause||["fight","result","blessing","summonReveal","blockReveal","codeReveal","fusionReveal","strawberryReveal"].includes(view)||document.querySelector("dialog[open]")){
  button.hidden=true;
  return;
 }
 const gift=X.strawberryGift();
 if(!gift||(read().festival.lastStrawberryGift??-Infinity)>=gift.start){button.hidden=true;return}
 if(strawberrySlot!==gift.start){
  strawberrySlot=gift.start;
  strawberryHits=0;
  button.style.setProperty("--gift-x",44+Math.random()*(Math.max(88,window.innerWidth)-88)+"px");
  button.style.setProperty("--gift-y",26+Math.random()*43+"%");
  button.onclick=tapStrawberryGift;
 }
 button.querySelector("span").textContent="タップ "+strawberryHits+" / "+X.strawberryTaps;
 button.hidden=false;
}
function tapStrawberryGift(){
 refreshStrawberryGift();
 if(this.hidden||inflight)return;
 strawberryHits=Math.min(strawberryHits+1,X.strawberryTaps);
 this.querySelector("span").textContent="タップ "+strawberryHits+" / "+X.strawberryTaps;
 if(strawberryHits<X.strawberryTaps){
  if(!read().effectsLite&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)this.animate?.([{scale:".9"},{scale:"1.08"},{scale:"1"}],{duration:180});
  return;
 }
 const slot=strawberrySlot,hits=strawberryHits;
 return mutate(s=>{strawberryResult=X.openStrawberry(s,slot,hits);},()=>{
  this.hidden=true;
  open("strawberryReveal");
  window.MushroomAudio?.play("revealSecret",{volume:.38,haptic:[15,35,20]});
 },true);
}

function fusionInbox(job){
 if(!job)return '';
 const ready=Date.now()>=job.endsAt;
 return '<section class="fusion-inbox" data-fusion-until="'+job.endsAt+'" data-fusion-ready="'+ready+'">'
  +'<img src="art/ui/upgrade.png" alt=""><div><h3>フューズ工房</h3><p>'
  +(ready?'フューズ完了':'完成まで '+countdownElement(job.endsAt))
  +'</p></div>'+(ready?btn("結果を受け取る","claimFusion","","amber"):'<span>フューズ中</span>')+'</section>';
}
function exclusiveRevealUI(s,i,reward=null){
 const character=chars[i];
 if(!character)return btn("編成に戻る","go","team");
 const lite=s.effectsLite||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 const sparks=Array.from({length:12},(_,i)=>'<i style="--spark-angle:'+(i*30)+'deg;--spark-delay:'+i*32+'ms"></i>').join('');
 return '<section class="fusion-reveal rarity-'+character.rarity+(lite?' fusion-lite':'')+'">'
  +'<header><img src="art/ui/'+(reward?'settings.svg':'upgrade.png')+'" alt=""><span>'+(view==='strawberryReveal'?'ストロベリー限定':reward?(reward.relic?'コード限定シークレット':'コード照合成功'):'フューズ完了')+'</span></header>'
  +'<div class="fusion-stage"><div class="fusion-rays" aria-hidden="true"></div><div class="fusion-orbit" aria-hidden="true"></div>'
  +'<div class="fusion-sparks" aria-hidden="true">'+sparks+'</div><div class="fusion-core">'+img(i)+'</div></div>'
  +'<div class="fusion-award"><small>'+({rare:'レア',legendary:'レジェンダリー',secret:'シークレット'}[character.rarity]||'限定')+'</small>'
  +'<h2>'+character.name+'</h2><p>'+(reward?(reward.duplicate?'余剰ストックに1体追加':'仲間になりました！'):'フューズ限定の仲間を獲得')
  +'</p>'+btn("編成へ","go","team","amber")+(view==="strawberryReveal"?btn("ホームへ","go","home"):reward?btn("観測所へ戻る","festivalOpen","livecodes"):'')+'</div></section>';
}
function fusionUI(s){
 const job=s.festival.spore;
 if(job)return fusionInbox(job);
 const options=chars.map((c,i)=>owns(s,i)&&!c.disabled&&(s.duplicateCounts[c.id]||0)>0?'<option value="'+i+'">'+c.name+' ×'+s.duplicateCounts[c.id]+'</option>':'').join('');
 const candidates=fusionSlots.filter(i=>i!==null).length===3?X.fusionCandidates(fusionSlots):[];
 return '<p>余剰の仲間を3体選択。育成中の仲間は残ります。</p><div class="fusion-inputs">'+Array.from({length:3},(_,k)=>'<label>素材 '+(k+1)+'<select data-fusion-slot="'+k+'"><option value="">未選択</option>'+options.replace('value="'+fusionSlots[k]+'"','value="'+fusionSlots[k]+'" selected')+'</select></label>').join('')+'</div><div class="fusion-candidates">'+candidates.map(c=>'<div>'+img(c.i)+'<b>'+chars[c.i].name+'</b><small>'+(chars[c.i].rarity==='secret'?'シークレット':'レジェンダリー')+' · '+c.weight+'%</small></div>').join('')+'</div>'+(candidates.length?btn('フューズ開始（1時間）','startFusion','','amber'):'<p>レア以上を1体以上選ぶと候補が表示されます。</p>');
}
function eventAction(e){
 if(e.id==="strawberry")return "";
 if(e.id==="candy")return btn("ガチャ","candySummon","","purple");
 if(e.id==="rainbowdragon")return btn("ガチャ","rainbowSummon","","purple");
 if(e.id==="orange")return btn("ガチャ","orangeSummon","","amber");
 if(["characterfusion","blockfusion","adventvoyage","livecodes"].includes(e.id))return btn("施設を開く","festivalOpen",e.id,"purple");
 if(e.id!=="luckyparcel"&&(e.luck||["star","space","magma","refund","legendary"].includes(e.id)||["mutation","lucky"].includes(e.category)))return btn("ガチャ","go","summon");
 if(["research","mutationfossil","growthhour","smithfestival","trainingfestival"].includes(e.id)||e.category==="buff"&&/強化|素材/.test(e.description))return btn("強化","go","upgrade");
 return btn("討伐","go","story");
}
function adventCalendar(a,e){
 const character=chars[a.character],ready=!a.claimedToday;
 const gift=a.days[a.next-1];
 const block=tier=>tier?'<span class="advent-block">'+blockImage({tier})+'<small>'+({rare:'レア',legendary:'レジェンダリー'}[tier]||'')+'ブロック</small></span>':'';
 const contents=(day,i)=>i===6?img(a.character)+'<strong>'+character.name+'<small class="advent-secret">シークレット</small></strong>':block(day.block)+rewardIcons(day.loot);
 const cells=a.days.map((day,i)=>{
  const claimed=i<a.count,active=i===a.count&&ready;
  const state=claimed?'受取済み':active?'受取可能':'未受取';
  return '<li class="advent-cell'+(claimed?' claimed':active?' available':'')+(i===6?' advent-final':'')+'"><b>'+(i+1)+'日目</b><div>'+contents(day,i)+'</div><small class="advent-state">'+(claimed?'✓ ':'')+state+'</small></li>';
 }).join('');
 const claim=ready?btn("受け取る","festivalAdvent","","green"):'<button class="g-btn" disabled>本日受取済み</button>';
 return '<section class="advent-board"><header class="advent-title"><h2>アドベントカレンダー</h2>'+btn("閉じる","go","events")+'</header>'
  +'<div class="advent-progress"><img src="art/advent-calendar.webp" alt=""><div><strong>第'+(a.week+1)+'週</strong><p>'+a.count+' / 7 日</p><progress max="7" value="'+a.count+'" aria-label="週間受取日数"></progress><small>閉館まで '+countdownElement(e.end)+'</small></div></div>'
  +'<ol class="advent-days">'+cells+'</ol><footer class="advent-receipt"><div><b>'+(a.count===7?'今週の報酬をすべて受取済み':ready?a.next+'日目の報酬':'次の報酬 · '+a.next+'日目')+'</b>'
  +'<div class="advent-today">'+(a.next===7?img(a.character)+'<strong>'+character.name+'</strong>':'')+block(gift.block)+rewardIcons(gift.loot)+'</div></div>'+claim+'</footer>'
  +'<p class="advent-note">日本時間で1日1回。7日分を受け取ると限定キャラが仲間になります。</p></section>';
}
function eventHubUI(s){
 const now=Date.now(),tabs=X.opened(now);
 const e=tabs.find(t=>t.id===festivalTab);
 if(!e&&festivalTab==="characterfusion"&&s.festival.spore)return fusionUI(s);
 if(!e)return eventsUI();
 let content='';

 if(e.id==='characterfusion')content=fusionUI(s);
 if(e.id==='blockfusion')content=['rare','legendary'].map(tier=>{const r=C.eventExpansion.blockFusion[tier],n=s.luckyBlocks.filter(b=>b.tier===tier&&!b.mutation).reduce((a,b)=>a+b.count,0);return '<section><img class="forge-gem" alt="" src="art/lucky/'+r.output+'.webp"><h3>'+({rare:'レア → レジェンダリー',legendary:'レジェンダリー → シークレット'}[tier])+'</h3><p>変異なしブロック '+n+'個 / 必要3個</p><p>'+r.coins.toLocaleString()+'コイン ＋ 素材'+r.materials+'</p>'+btn('上位ブロックへ精錬','festivalPrepare','block:'+tier,'purple')+'</section>'}).join('');
 if(e.id==='livecodes'){const code=X.liveCode(now),used=s.festival.codeDays[E.dailyKey(now)]||0;content='<p>端末の合言葉は5分ごとに更新。今日 '+used+'/3 回受取</p><output id="festival-live-code">'+(code?code.code:'観測時間外')+'</output>'+(code?'<p>更新まで '+countdownElement(code.end)+'</p>':'')+'<input id="festival-code" type="text" maxlength="32" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="合言葉を入力" aria-label="合言葉">'+(code?btn('表示中のコードを入力','festivalFillCode','','amber'):'')+btn('照合して受け取る','festivalCode','','green')+'<p>シークレット1体を獲得。コード限定14体の合計出現率は0.25%です。</p>'}
 const links=tabs.length>1?'<nav class="guild-links">'+tabs.map(t=>btn(t.name,'festivalTab',t.id,t.id===e.id?'amber':'')).join('')+'</nav>':'';
 if(e.id==='adventvoyage')return links+adventCalendar(X.adventStatus(s,now),e);
 return links+'<section class="guild-room room-'+e.id+'"><header style="background-image:url('+e.art+')"><span>閉館まで '+countdownElement(e.end)+'</span><h2>'+e.name+'</h2></header><div class="guild-tools">'+content+'</div><details><summary>施設の使い方</summary>'+e.description+'</details></section>';

}
function showFestivalConfirm(value){const [kind,id]=value.split(':');pendingFestival=kind==='character'?{kind,i:Number(id)}:{kind,tier:id};if(!festivalDialog){festivalDialog=document.createElement('dialog');festivalDialog.className='order-dialog';document.body.append(festivalDialog);festivalDialog.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)action(b.dataset.do,b.dataset.v||'',b)});festivalDialog.addEventListener('cancel',()=>pendingFestival=null)}festivalDialog.innerHTML='<div class="order-heading"><h2>融合を実行しますか？</h2></div><div class="order-content"><p>'+(kind==='character'?'余剰3体・25,000コイン・素材100を消費します。育成済みの仲間は残ります。':'変異なしブロック3個と表示されたコイン・素材を消費します。')+'</p>'+btn('実行する','festivalConfirm','','purple')+btn('やめる','festivalCancel')+'</div>';festivalDialog.showModal();}

function eventsUI(){
 const now=Date.now(),list=E.current(now),s=read();
 const next=E.nextEvent(now);
 const nextCard='<section class="next-event">'+eventImage({art:next.art,name:next.names})+'<small>次のイベント</small><h3>'+next.names+'</h3><p>開始まで '+countdownElement(next.time)+'</p></section>';
 const stages='<section class="event-stages"><h3>イベントステージ</h3>'+E.stageCurrent(now).map(e=>'<article class="event-stage-card">'+eventImage({art:e.cover,name:e.name})+'<div><h3>'+e.name+'</h3>'+rewardIcons(eventStageRewards(e))+'<p>終了まで '+countdownElement(e.end)+'</p>'+btn("挑戦する","eventStart",e.id,"red")+'</div></article>').join("")+'</section>';
 const current=list.length?list.map(e=>'<section class="live-event-card" data-live-event="'+e.id+'" tabindex="-1">'+eventImage(e)+row((e.luck?'<img class="inline-ui-icon" src="'+luckArt(e.luck)+'" alt="ラック">':C.mutationTypes[e.id]?'<img class="inline-ui-icon" src="'+C.mutationTypes[e.id].icon+'" alt="">':e.id==="mutationfossil"?'<img class="inline-ui-icon" src="art/ui/mutation-fossil.png" alt="">':"")+e.name,"開催中　終了まで "+countdownElement(e.end)+"<br>"+e.description+(e.id==="spore"?"<br>次のゴールドチケットまで "+sporeProgress(s)+" / "+sporeClearGoal+" ステージ":""),eventAction(e))+'</section>').join(""):row("開催中のイベントはありません","開催時にここへ表示されます。");
 const legends='<section class="event-stages"><h3>レジェンドステージ</h3><p>2体を順番に討伐・どちらか1体を獲得</p>'+E.legendCurrent(now).map(e=>'<article class="event-stage-card">'+eventImage(e)+'<div><h3>'+e.name+'</h3><p>'+e.bosses.map(b=>chars.find(c=>c.id===b.id).name).join("・")+'</p><p>終了まで '+countdownElement(e.end)+'</p>'+btn("挑戦する","legendStart",e.id,"purple")+'</div></article>').join("")+'</section>';
 const seasonal=E.newYearActive()?row("正月限定ガチャ開催中","専用イベントチケットで召喚。"+seasonDate.format(C.newYear.endAt)+"（日本時間）まで。",btn("正月ガチャ","seasonSummon","","purple")):"";
 return (read().festival.spore?row("フューズ工房","フューズの進捗を確認できます。",btn("工房へ","festivalOpen","characterfusion","amber")):"")+seasonal+current+nextCard+legends+stages;
}

const dailyMissions=[
 {id:"login",name:"今日のログイン",metric:null,goal:1,coins:1000,tickets:1},
 {id:"wins",name:"ボスを3体討伐",metric:"wins",goal:3,materials:10},
 {id:"pulls",name:"ガチャを1回引く",metric:"pulls",goal:1,coins:800},
 {id:"upgrades",name:"仲間を1回強化",metric:"upgrades",goal:1,materials:5},
 ...C.extraDailyMissions
];
function dailyProgress(s,m){
 if(!m.metric)return 1;
 if(!m.activity)return s.daily[m.metric]||0;
 return s.activityDay?.date===s.daily.date?s.activityDay.counts[m.metric]||0:0;
}
window.gameBadges=()=>{
 const s=read();
 return {
 daily:dailyMissions.filter(m=>!s.daily.claims[m.id]&&dailyProgress(s,m)>=m.goal).length,
 missions:allMissions(s).filter(m=>!s.claims[m.id]&&missionProgress(s,m)>=m.goal).length
 };
};
function settingsUI(s){
 return (window.MushroomAudio?.settingsHTML?.()||"")+'<section class="settings-panel"><h3>データ保存</h3><div class="settings-status"><img src="art/ui/home.png" alt=""><strong>オートセーブ ON</strong></div><p>20回の操作、討伐の勝敗、召喚・購入・報酬受取、画面を閉じる時に自動保存します。</p><p>最終保存 '+(s.savedAt?new Date(s.savedAt).toLocaleString("ja-JP"):"未保存")+'</p>'+btn("今すぐ保存","manualSave","","green")+'<p>端末やブラウザの保存データを消すと、進行も消えます。</p><h3>ジェスチャー魔法バトル</h3><p>横線で斬撃、円で結界、V字で全体魔法、Z字で必殺。描画方法は全キャラ共通です。3体から1体を召喚し、交代はターンを消費します。</p><p>回復薬は自分のターンに1回、行動を消費せず使用できます。PCもマウスで描けます。1〜3で交代、Hで回復。</p>'+btn(s.effectsLite?"演出：軽め":"演出：華やか","effects")+'<h3>チュートリアル</h3>'+btn("最初から見る","tutorialReplay","all")+btn("追加機能ガイド","tutorialReplay","advanced")+'</section>';
}
function dailyUI(s){
 const score=m=>s.daily.claims[m.id]?2:dailyProgress(s,m)>=m.goal?0:1;
 const ordered=dailyMissions.slice().sort((a,b)=>score(a)-score(b));
 return '<p class="mission-summary">'+s.daily.date+'　毎日0時（日本時間）更新</p><div class="compact-missions">'+ordered.map(m=>{
 const done=dailyProgress(s,m)>=m.goal;
 const progress=Math.min(dailyProgress(s,m),m.goal);
 const rewards=m.rewards||Object.fromEntries(Object.entries(m).filter(([key])=>["coins","tickets","materials"].includes(key)));
 return '<article class="mission-row '+(score(m)===0?'claimable':'')+'"><div class="mission-copy"><div class="mission-title"><strong>'+m.name+'</strong></div><div class="mission-detail"><small>'+progress+' / '+m.goal+'</small>'+rewardIcons(rewards)+'</div></div><div class="mission-action">'+(s.daily.claims[m.id]?'<small>受取済</small>':done?btn("受取","dailyClaim",m.id,"green"):'<small>挑戦中</small>')+'</div></article>';
 }).join("")+'</div>';
}
function dailyClaim(s,id){
 E.normalize(s);const mission=dailyMissions.find(m=>m.id===id);
 demand(mission&&!s.daily.claims[id],"受取済みです。");
 demand(dailyProgress(s,mission)>=mission.goal,"条件を達成していません。");
 s.daily.claims[id]=true;
 if(mission.rewards)grantEventRewards(s,mission.rewards);
 else for(const key of ["coins","tickets","materials"])s[key]+=mission[key]||0;
}
function rebirthUI(s,i){
 const count=rebirthCount(s,i),available=owns(s,i)&&s.levels[i]>=C.rebirth.level&&count<C.rebirth.max&&!s.hunt?.active&&!busy(s,i),next=C.rebirth.multipliers[Math.min(C.rebirth.max,count+1)];
 return '<section class="rebirth-panel"><div class="rebirth-emblem">◆</div><div><h3>リボーン <small>'+count+' / 6</small></h3><div class="rebirth-pips">'+Array.from({length:6},(_,n)=>'<i class="'+(n<count?'filled':'')+'"></i>').join('')+'</div><small>基礎倍率 ×'+rebirthMultiplier(s,i)+(count<6?'　次 ×'+next:'　MAX')+'</small></div><button data-do="rebirthPreview" data-v="'+i+'" '+(available?'':'disabled')+'>'+(count>=6?'再生完了':s.hunt?.active?'討伐中':busy(s,i)?'派遣中':s.levels[i]<200?'Lv.200で解放':'リボーン')+'</button></section>';
}
function showRebirth(i){
 const s=read();demand(owns(s,i)&&s.levels[i]>=C.rebirth.level&&rebirthCount(s,i)<C.rebirth.max,'リボーンの条件を満たしていません。');demand(!s.hunt?.active&&!busy(s,i),'討伐とバイトを終了してください。');
 const next=cloneSave(s);rebirth(next,i);
 if(!rebirthDialog){rebirthDialog=document.createElement('dialog');rebirthDialog.className='order-dialog rebirth-dialog';rebirthDialog.setAttribute('aria-labelledby','rebirth-title');document.body.append(rebirthDialog);rebirthDialog.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)action(b.dataset.do,b.dataset.v||'',b)})}
 rebirthDialog.innerHTML='<div class="order-heading"><h2 id="rebirth-title">リボーン確認</h2></div><div class="rebirth-confirm-body">'+img(i)+'<h3>'+chars[i].name+'</h3><p>Lv.'+s.levels[i]+' から <strong>Lv.0</strong> に戻ります</p><div class="rebirth-preview"><b>再生 '+rebirthCount(next,i)+' / 6</b><strong>基礎倍率 ×'+rebirthMultiplier(next,i)+'</strong><span>再生直後の攻撃 '+power(next,i).toLocaleString()+'</span><span>再生直後のHP '+vitality(next,i).toLocaleString()+'</span></div><p class="journey-note">変異・熟練度・所持状態を引き継ぎます。<br>進化・つなぎ技・覚醒は再び必要レベルに到達すると有効になります。</p><div class="order-actions">'+btn('キャンセル','cancelRebirth')+btn('リボーンする','rebirthConfirm',i,'purple')+'</div></div>';
 if(!rebirthDialog.open)rebirthDialog.showModal();
}

function spendPoint(source){const r=source?.getBoundingClientRect?.();return r?{x:r.left+r.width/2,y:r.top+r.height/2}:null}
function showMaterialOffer(s){
 const offer=materialRecommendation(s);if(!offer)return;
 materialOffer={offer,quote:offer.currentPrice};
 window.MushroomUI?.materialNotice?.({name:offer.name,amount:offer.materialAmount,price:offer.currentPrice,canBuy:s.coins>=offer.currentPrice},button=>action('quickMaterialBuy','',button),()=>{materialOffer=null});
}
function upgradeUI(s){
 const i=selected,lv=s.levels[i],cost=upgradeCost(s,i),next={...s,levels:s.levels.slice()};
 next.levels[i]=Math.min(C.upgrade.maxLevel,lv+1);
 const requirement=C.evolution.requirements[chars[i].id];
 let evolution='';
 if(requirement&&evolutionStage(s,i)<4){
  const commonIndex=chars.findIndex(c=>c.id===requirement.commonId);
  const count=s.duplicateCounts[requirement.commonId]||0;
  evolution=row("第4進化",img(commonIndex)+'<b>'+chars[commonIndex].name+'</b><span class="evolution-cost">重複 '+count+' / '+requirement.copies+'体　Lv.120で解放</span>',lv>=120?btn("第4形態へ進化","evolve","","purple"):"");
 }
 return '<div class="train-rail">'+roster(s,"upgrade")+'</div><section class="train-focus">'+img(i)+row(chars[i].name+"　第"+evolutionStage(s,i)+"形態　Lv."+lv+(lv<C.upgrade.maxLevel?" → "+(lv+1):" MAX"),
 "攻撃 "+power(s,i)+" → "+power(next,i)+"　HP "+vitality(s,i)+" → "+vitality(next,i)+(lv<C.upgrade.maxLevel?rewardIcons({coins:cost.coins,materials:cost.materials}):""),lv<C.upgrade.maxLevel?btn("強化する","upgrade","","amber"): '<span class="mastery-label">Lv.'+C.upgrade.maxLevel+' MAX · 覚醒済み</span>')+ '</section>' +row("戦闘力",combatPower(s,i).toLocaleString()+(lv<C.upgrade.maxLevel?" → "+combatPower(next,i).toLocaleString():" · MAX"))+evolution+row("変異付与",mutationIcons(s.mutations[chars[i].id]),btn("化石を使う","chooseFossil",i,"purple"))+btn("熟練の枝","go","branches","purple")+rebirthUI(s,i)+'<details class="train-guide"><summary>特性と覚醒条件</summary><p>Lv.120で覚醒：攻撃・HP ×2 ／ 専用エフェクト</p>' +row(K.roles[chars[i].combatRole].name+" / "+K.elements[chars[i].element],chars[i].signature+"："+K.roles[chars[i].combatRole].tip+"。特性「"+C.combatTalents[chars[i].talent].name+"」："+C.combatTalents[chars[i].talent].description)+ '</details>' ;
}
let missionTab="all";
function missionUI(s){
 const all=allMissions(s);
 const list=all.filter(m=>missionTab==="all"||(missionTab==="event"?!!m.eventKey:!m.eventKey));
 const tabs='<nav class="g-tabs mission-tabs" aria-label="ミッション分類">'+[["all","すべて"],["normal","通常"],["event","イベント"]].map(([id,label])=>btn(label,"missionTab",id,missionTab===id?"active":"")).join("")+'</nav>';
 const received=list.filter(m=>s.claims[m.id]).length;
 const priority=m=>s.claims[m.id]?2:missionProgress(s,m)>=m.goal?0:1;
 const ordered=list.map((mission,index)=>({mission,index})).sort((a,b)=>priority(a.mission)-priority(b.mission)||a.index-b.index);
 return tabs+'<p class="mission-summary">'+received+' / '+list.length+'　通常：永久 ／ 週間：月曜0時（日本時間）更新</p><div class="compact-missions">'+ordered.map(({mission:m})=>{
 const progress=Math.min(missionProgress(s,m),m.goal);
 return '<article class="mission-row '+(priority(m)===0?'claimable':'')+'" data-mission-id="'+m.id+'"><div class="mission-copy"><div class="mission-title"><strong>'+m.name+'</strong>'+(m.eventKey?'<span class="limited-label">'+(m.weekly?'週間 ':'限定 ')+countdownElement(m.end)+'</span>':'')+'</div><div class="mission-detail"><small>'+progress+' / '+m.goal+'</small>'+rewardIcons(m.rewards)+'</div></div><div class="mission-action">'+(s.claims[m.id]?'<small>受取済</small>':progress>=m.goal?btn("受取","claim",m.id,"green"):'<small>挑戦中</small>')+'</div></article>';
 }).join("")+'</div>';
}
const isSpecialBattle=f=>!!(f?.eventId||f?.legendId);
const minionCount=()=>1;
function setRound(f,round){f.round=round;f.difficultyVersion=3;K.beginRound(f);f.form=f.enemies[1].form;return f}
function makeBattle(s,index,eventId=null,legendId=null,practice=false){
 const team=[0,1,2].map(i=>s.team[i]??null);
 demand(team.some(i=>i!==null&&owns(s,i)),"仲間を編成してください。");
 demand(team.filter(i=>i!==null).every(i=>!busy(s,i)),"派遣中の仲間がいます。");
 const key=legendId?"legend-"+legendId:eventId?"event-"+eventId:"story-"+index;
 const fight=setRound({uid:Date.now()+"-"+Math.random().toString(36).slice(2,7),index,eventId,legendId,practice,encounterKey:key,resolve:Math.min(5,s.resolve?.[key]||0),hp:C.stages[index].hp,maxHp:C.stages[index].hp,team,life:Object.fromEntries(team.filter(i=>i!==null).map(i=>[i,vitality(s,i)])),won:false,defeated:false,wait:0},0);
 if(E.has("guardiansblessing"))for(const id of team.filter(id=>id!==null))fight.shields[id]=Math.ceil(vitality(s,id)*.2);
 return fight;
}
function cueBattle(f){
 const event=f.eventId?C.eventStages.find(e=>e.id===f.eventId):null,legend=f.legendId?C.legendStages.find(e=>e.id===f.legendId):null;
 window.MushroomUI?.stageIntro?.({kind:legend?"legend":event?"event":"story",number:legend||event?null:C.stages[f.index].label,title:legend?.name||event?.name||C.stages[f.index].name,art:legend?.art||event?.cover||"art/battle-arena.webp",practice:!!f.practice});
}
function start(i,checkpoint=true){
 if(window.MushroomUI?.busy)return;
 const s=read();beginHunt(s);demand(!s.hunt.pending&&!s.hunt.reveal,"祝福を選んでください。");stage=s.stage-1;
 battle=makeBattle(s,stage);s.idle=false;s.combat=battle;queueSave(s,checkpoint,false);
 if(view==="story"||view==="result"||view==="fight")view="fight";
 cueBattle(battle);
}
function eventStageRewards(event){
 if(event.rewards)return {...event.rewards};
 const st=C.stages[event.index];
 return {[event.reward]:event.amount??Math.round(st[event.reward]*event.multiplier)};
}
function grantEventRewards(s,rewards){
 E.normalize(s);
 for(const [key,value]of Object.entries(rewards)){
  if(key.startsWith("fossil_")&&C.mutationTypes[key.slice(7)])s.fossils[key.slice(7)]=(s.fossils[key.slice(7)]||0)+value;
  else if(/^luck(2|4|8|16|32|50)$/.test(key)){const factor=Number(key.slice(4));if(C.personalLuck.factors.includes(factor))L.grantLuck(s,factor,value);}
  else if(key==="luckyRare")for(let i=0;i<value;i++)L.grantBlock(s,{tier:"rare",source:"event-stage"});
  else s[key]=(s[key]||0)+value;
 }
}
function startEvent(id){
 if(window.MushroomUI?.busy)return;
 const event=E.stageCurrent().find(e=>e.id===id);
 demand(event,"このイベントステージは終了しました。");
 const s=read();beginHunt(s);demand(!s.hunt.pending&&!s.hunt.reveal,"祝福を選んでください。");const next=makeBattle(s,event.index,event.id);
 if(!isSpecialBattle(battle))s.storyCombat=battle;
 battle=next;stage=event.index;s.combat=battle;write(s);open("eventFight");cueBattle(battle);
}
function legendDrop(s,definition,rand=Math.random){
 const id=definition.bosses[Math.min(1,Math.floor(rand()*2))].id;
 const i=chars.findIndex(c=>c.id===id),dupe=owns(s,i);
 if(dupe){s.materials+=C.duplicateMaterials;s.duplicateCounts[id]=(s.duplicateCounts[id]||0)+1}
 else s.levels[i]=1;
 return {i,dupe};
}
function startLegend(id){
 if(window.MushroomUI?.busy)return;
 const definition=E.legendCurrent().find(e=>e.id===id);
 demand(definition,"このレジェンドステージは終了しました。");
 const s=read();beginHunt(s);demand(!s.hunt.pending&&!s.hunt.reveal,"祝福を選んでください。");const next=makeBattle(s,definition.bosses[0].index,null,id);
 if(!isSpecialBattle(battle))s.storyCombat=battle;
 battle=next;stage=battle.index;s.combat=battle;write(s);open("eventFight");cueBattle(battle);
}
window.startEventStage=id=>{try{startEvent(id)}catch(error){open("events");msg=error.message;render()}};
window.startLegendStage=id=>{try{startLegend(id)}catch(error){open("events");msg=error.message;render()}};
function persistBattle(checkpoint=false){const s=read();s.combat=battle;queueSave(s,checkpoint,false);}
function battleRewards(s,index,team,now=Date.now()){
 const st=C.stages[index],multiplier=E.has("rewards3",now)?3:E.has("rewards",now)?2:1;
 const space=team.some(i=>i!==null&&s.mutations?.[chars[i].id]?.space);
 return {coins:Math.round((1+huntBonus(s,"coins"))*st.coins*Math.max(multiplier,E.has("coincomet",now)?2.5:1)*(space?C.liveEventSettings.spaceReward:1)),materials:Math.round(st.materials*Math.max(multiplier,E.has("materialbounty",now)?2:1)*(1+huntBonus(s,"materials"))),xp:Math.round((1+huntBonus(s,"xp"))*st.xp*multiplier*(E.has("trainingfestival",now)?1.5:1))};
}
function trainingReward(s,f){
 if(!f.defeated||f.won||f.recoveryPaid||!f.stats||f.stats.manualHits<1)return null;
 f.recoveryPaid=true;
 const rewards={coins:150+f.index*4+(f.round||0)*50,materials:3+(f.round||0),xp:3+(f.round||0)};
 for(const [key,value]of Object.entries(rewards))s[key]=(s[key]||0)+value;
 s.resolve[f.encounterKey]=Math.min(5,(s.resolve[f.encounterKey]||0)+1);
 f.rewards=rewards;return rewards;
}
function recordCombat(s,f){
 if(f.statsRecorded||!f.stats)return;f.statsRecorded=true;
 for(const key of ["perfectDodges","breaks","manualHits"])s.combatStats[key]=(s.combatStats[key]||0)+f.stats[key];
 s.combatStats.bestCombo=Math.max(s.combatStats.bestCombo||0,f.bestCombo||0);
}
function combatContext(s){return {canChain:i=>s.levels[i]>=C.chainUnlockLevel,traits:i=>traits(s,i),criticalBonus:(E.has("precisionfestival")?C.characterCombat.precisionEventBonus:0)+huntBonus(s,"critical"),attack:i=>power(s,i),maxHp:i=>vitality(s,i)}}
function prepareVictory(s){
 window.MushroomAudio?.play("victory",{haptic:[20,40,30]});
 const f=battle;recordCombat(s,f);
 for(const i of [...new Set(f.team.filter(i=>i!==null))])learn(s,i,20);
 f.grade=K.grade(f,f.team.filter(i=>i!==null).reduce((n,i)=>n+vitality(s,i),0));
 const order={C:0,B:1,A:2,S:3},prior=s.medals[f.encounterKey];
 f.newBest=prior===undefined||order[f.grade]>order[prior];
 if(f.newBest)s.medals[f.encounterKey]=f.grade;
 f.qualityBonus={C:1,B:1.1,A:1.2,S:1.35}[f.grade];
}
function failBattle(){
 window.MushroomAudio?.play("defeat",{haptic:[40,40,40]});
 const s=read();recordCombat(s,battle);trainingReward(s,battle);endHunt(s,"defeat");s.combat=battle;s.idle=false;
 if(view==="fight")view="result";write(s);window.dispatchEvent(new Event("gamechange"));
}
function startPractice(index){
 if(window.MushroomUI?.busy)return;
 const s=read();demand(!s.hunt?.active,"修練へは討伐終了後に挑戦できます。");demand(Number.isInteger(index)&&index>=0&&index<(s.completed?C.stages.length:Math.min(s.stage-1,C.stages.length)),"クリア済みのステージを選んでください。");
 if(isSpecialBattle(battle)){battle=s.storyCombat||null;delete s.storyCombat}
 battle=makeBattle(s,index,null,null,true);stage=index;s.combat=battle;s.idle=false;write(s);view="fight";cueBattle(battle);
}
function finishBattle(){
 if(!battle||battle.won||battle.defeated)return;
 const s=read(),st=C.stages[battle.index];stage=battle.index;prepareVictory(s);
 if(battle.legendId){
  const definition=C.legendStages.find(e=>e.id===battle.legendId);
  battle.characterReward=legendDrop(s,definition);battle.won=true;battle.log=definition.name+" クリア";
  E.recordProgress(s,"legendWins");s.legendStageWins=(s.legendStageWins||0)+1;s.daily.wins++;E.recordProgress(s,"wins");
  if(view==="fight")view="result";
  s.combat=battle;write(s);window.dispatchEvent(new Event("gamechange"));return;
 }
 if(battle.eventId){
  const event=C.eventStages.find(e=>e.id===battle.eventId),base=eventStageRewards(event),rewards=Object.fromEntries(Object.entries(base).map(([key,value])=>[key,Math.round(value*(1+huntBonus(s,key)))]));
  if(s.hunt?.active)for(const key of ["coins","materials","xp"])s.hunt.rewards[key]+=(rewards[key]||0);
  grantEventRewards(s,rewards);
  E.recordProgress(s,"eventWins");s.eventStageWins=(s.eventStageWins||0)+1;s.daily.wins++;E.recordProgress(s,"wins");
  battle.won=true;battle.rewards=rewards;battle.log=event.name+" クリア";
  if(view==="fight")view="result";
  s.combat=battle;write(s);window.dispatchEvent(new Event("gamechange"));return;
 }
 const base=battleRewards(s,stage,battle.team.slice(0,3));
 const {coins,materials,xp}=Object.fromEntries(Object.entries(base).map(([key,value])=>[key,Math.max(1,Math.round(value*battle.qualityBonus*(battle.practice&&key!=="materials"?.5:1)))]));
 battle.rewards={coins,materials,xp,...(!battle.practice?X?.storyBonus(s):{})};
 s.coins+=coins;s.materials+=materials;s.xp+=xp;s.wins++;s.daily.wins++;E.recordProgress(s,"wins");
 if(!battle.practice){
  const gold=creditSporeClear(s,stage);
  if(gold)battle.rewards.goldTickets=(battle.rewards.goldTickets||0)+gold;
 }

 if(!battle.practice){E.recordActivity(s,"storyWins");huntClear(s,stage,{coins,materials,xp});s.completed=stage===C.stages.length-1;s.stage=Math.min(C.stages.length,s.stage+1);}
 battle.won=true;battle.wait=2;battle.log=st.label+" 討伐成功！ コイン +"+coins+"・素材 +"+materials;
 if(view==="fight")view=s.hunt?.pending?"blessing":"result";
 s.combat=battle;write(s);window.dispatchEvent(new Event("gamechange"));
}
function completeRound(){
 const f=battle;if(f.round<minionCount(f)){f.roundsCleared=(f.roundsCleared||0)+1;setRound(f,f.round+1)}else finishBattle();
}
function gestureCast(kind,quality=1){
 if(view!=="fight"||!battle||window.MushroomUI?.busy)return false;
 const state=read(),followup=battle.phase==="chain";
 if(!K.cast(battle,kind,quality,combatContext(state))){if(kind==="ultimate"&&battle.phase==="player")G.note?.(page.querySelector(".spell-effects"),"ゲージ不足");render();return false}
 learn(state,battle.team[battle.focus],followup?6:1);state.combat=battle;queueSave(state,true);render();window.dispatchEvent(new Event("gesturecast"));window.MushroomAudio?.play(({slash:"slash",circle:"barrier",v:"magic",ultimate:"ultimate"})[kind]||"magic",{haptic:kind==="ultimate"?[30,30,40]:12});if(followup)window.MushroomAudio?.play("chain");return true;
}
let lastIdlePaint=-Infinity;
function tick(){
 // The one-second refresh already handles the two-minute away timeout.
 if(document.hidden)return;
 if(view==="fight"&&battle&&["player","awaitSwitch"].includes(battle.phase)){
  const now=Date.now();
  if(now>=lastIdlePaint&&now-lastIdlePaint<500){battle.lastAt=now;return}
  lastIdlePaint=now;
 }else lastIdlePaint=-Infinity;
 if(window.assetsReady===false)return;
 if(battle&&!battle.won&&!battle.defeated){
  if(page?.hidden||view!=="fight"||document.hidden||window.tutorialPause||window.MushroomUI?.busy)battle.lastAt=Date.now();
  else{
   const phase=battle.phase,result=K.advance(battle,Date.now(),combatContext(read()));
   if(result.defeated)failBattle();else if(result.cleared)completeRound();
   if(phase!==battle.phase&&["player","awaitSwitch"].includes(battle.phase))persistBattle(true);
  }
 }
 if(page&&!page.hidden&&(page.dataset.view!==view||view==="fight"||(["summonReveal","blockReveal"].includes(view)&&Date.now()-revealAt>=revealDuration()&&page.dataset.revealComplete!=="yes")))render();
}
const compactNumber=new Intl.NumberFormat("ja-JP",{notation:"compact",maximumFractionDigits:1});
function fightKey(){return battle?[battle.gestureVersion,battle.index,battle.round,battle.focus,battle.team.join(",")].join("|"):""}
function poster(src){return window.GAME_ASSET_POSTERS?.[src]||"art/posters/"+src.replace(/^art\//,"").replace(/\.gif$/,".webp").replaceAll("/","-")}
function releaseAttackImages(){for(const url of attackImages.values())if(url)URL.revokeObjectURL(url);attackImages.clear()}
function firstDrawHint(){const key=C.saveKey+"-draw-hint-seen";try{if(localStorage.getItem(key))return false;localStorage.setItem(key,"1")}catch(e){}return true}
function fightUI(s){
 const f=battle,id=f.team[f.focus],c=chars[id];
 const art=f.legendId?C.legendStages.find(e=>e.id===f.legendId).art:f.eventId?C.eventStages.find(e=>e.id===f.eventId).cover:"art/battle-arena.webp";
 const title=f.legendId?C.legendStages.find(e=>e.id===f.legendId).name:f.eventId?C.eventStages.find(e=>e.id===f.eventId).name:(f.practice?"修練 ":"STAGE ")+C.stages[f.index].label;
 const enemyCards=f.enemies.map((e,i)=>'<div class="gesture-enemy '+(e.boss?'boss-enemy':'')+'" data-enemy="'+i+'"><strong>'+e.name+'</strong><progress data-live="enemy-'+i+'" max="'+e.maxHp+'" value="'+e.hp+'" aria-label="'+e.name+'のHP"></progress><div class="enemy-figure"><img data-enemy-image="'+i+'" src="'+poster(e.art)+'" alt="'+e.name+'"></div><progress class="enemy-break" data-live="break-'+i+'" max="100" value="'+e.breakMeter+'" aria-label="ブレイク"></progress></div>').join("");
 const party=f.team.map((member,slot)=>member===null?'<div class="summon-card empty" aria-label="空き枠"><img src="art/ui/team.png" alt=""></div>':'<button class="summon-card" data-do="focus" data-v="'+slot+'" title="'+chars[member].name+'" aria-label="'+chars[member].name+'に交代。1ターン消費">'+img(member)+'<progress data-live="party-life-'+slot+'" max="'+vitality(s,member)+'" value="'+f.life[member]+'" aria-label="HP"></progress></button>').join("");
 const paths={slash:'M4 19L46 19',circle:'M25 5A14 14 0 1 1 24.9 5',v:'M5 5L25 32 45 5',ultimate:'M5 5H45L5 32H45'};
 const zCharge=Math.min(100,Math.max(0,f.charges[id]||0));
 const zState=zCharge<100?"チャージ中":f.phase==="player"?"Z 使用可":"満タン";
 const zGauge='<div class="z-gauge"><progress data-live="z-charge" max="100" value="'+zCharge+'" aria-label="必殺技Zのゲージ"></progress><span data-live="z-status" aria-live="polite">'+zState+'</span></div>';
 const book=Object.entries(paths).map(([kind,path])=>
  '<div class="gesture-spell'+(kind==="ultimate"&&zCharge>=100?' z-full':'')+'" data-spell="'+kind+'" title="'+c.gestureSkills[kind]+'">'
  +'<svg viewBox="0 0 50 38" aria-hidden="true"><path d="'+path+'"/></svg>'
  +'<small data-live="skill-'+kind+'">'+c.gestureSkills[kind].split("・").at(-1)+'</small>'
  +(kind==="ultimate"?zGauge:"")+'</div>').join("");
 return '<div class="battle-status"><b>'+title+'</b><strong class="turn-indicator" data-live="turn">自分のターン</strong><span>'+(f.round+1)+' / 2</span></div><section class="gesture-field battle-arena" style="background-image:linear-gradient(#061a3240,#061a3265),url('+art+')"><div class="enemy-line">'+enemyCards+'</div><div class="summon-area"><div class="summon-floor"></div><div class="summon-name"><b>'+c.name+'</b></div><div class="summon-portrait">'+img(id,"hero-sprite evo-"+evolutionStage(s,id)+(mastered(s,id)?" mastery-sprite":""))+'</div><div class="summon-health"><progress data-live="hero-life" max="'+vitality(s,id)+'" value="'+f.life[id]+'" aria-label="召喚中のHP"></progress><b data-live="hero-value">'+compactNumber.format(f.life[id])+' / '+compactNumber.format(vitality(s,id))+'</b></div></div>'+(firstDrawHint()?'<p class="first-draw-hint">ここに描く</p>':'')+'<canvas class="gesture-canvas" aria-label="横線・円・V字・Z字を描いて技を発動"></canvas><div class="spell-effects" aria-hidden="true"></div><div class="chain-window" data-live="chain-window" hidden><span>—</span><span>○</span><progress data-live="chain-time" max="1800" value="1800"></progress></div></section><div class="gesture-book">'+book+'</div><div class="summon-party">'+party+'</div><div class="turn-tools"><span class="barrier-indicator" data-live="barrier" aria-label="結界"></span><span class="sr-only" data-live="turn-log" aria-live="polite"></span><button class="turn-potion" data-do="heal" title="自分のターンに1回・行動消費なし" aria-label="回復薬"><img src="art/ui/potion.png" alt=""><b data-live="potions">×'+s.potions+'</b></button>'+btn('討伐終了','endHunt','','end-hunt-button')+'</div>';
}
function bindGestures(){
 const canvas=page.querySelector(".gesture-canvas");
 gestureController=G.mount(canvas,{
  canDraw:()=>view==="fight"&&["player","chain"].includes(battle?.phase)&&!window.MushroomUI?.busy&&!battle.won&&!battle.defeated,
  onGesture:(result,points)=>{if(result.kind!=="circle"&&result.kind!=="ultimate"){const x=points.reduce((sum,p)=>sum+p.x,0)/points.length,y=points.reduce((sum,p)=>sum+p.y,0)/points.length,rect=canvas.getBoundingClientRect();if(y<rect.height*.43)targetAt(rect.left+x,rect.top+y,true)}gestureCast(result.kind,result.quality)},
  onTap:(x,y)=>targetAt(x,y),onHint:text=>{if(battle){battle.log=text;battle.combo=0;G.note?.(page.querySelector(".spell-effects"),"描き直せます");render()}}
 });
}
function targetAt(x,y,nearest=false){
 if(!battle||!["player","chain"].includes(battle.phase))return;
 const candidates=[];battle.enemies.forEach((enemy,i)=>{if(enemy.hp<=0)return;const el=page.querySelector('[data-enemy="'+i+'"]');if(!el?.getBoundingClientRect)return;const r=el.getBoundingClientRect();if(nearest||x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)candidates.push({i,distance:Math.abs(x-(r.left+r.width/2))})});
 if(candidates.length){K.selectTarget(battle,candidates.sort((a,b)=>a.distance-b.distance)[0].i);render()}
}
function updateFightUI(){
 const f=battle,s=read(),id=f.team[f.focus],c=chars[id],host=page.querySelector(".spell-effects"),node=key=>page.querySelector('[data-live="'+key+'"]'),reduced=s.effectsLite||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const text=(key,value)=>{const el=node(key);if(el&&el.textContent!==String(value))el.textContent=value};
 const meter=(key,value)=>{const el=node(key);if(el&&el.value!==value)el.value=value};
 page.dataset.phase=f.phase;const labels={chain:"つなぎ：横線 / 円",player:"自分のターン",casting:"発動中",enemy:"相手のターン",awaitSwitch:"交代",transition:"撃破",won:"勝利",lost:"敗北"};const chain=node("chain-window");if(chain)chain.hidden=f.phase!=="chain";meter("chain-time",Math.max(0,(f.chainUntil||0)-f.clock));text("turn",labels[f.phase]);text("turn-log",f.log);
 meter("hero-life",f.life[id]);text("hero-value",compactNumber.format(f.life[id])+" / "+compactNumber.format(vitality(s,id)));text("potions","×"+s.potions);
 const barrier=node("barrier");if(barrier){barrier.hidden=!(f.shields[id]>0);barrier.textContent=Math.round(f.shields[id]||0)}
 const potion=page.querySelector('.turn-potion');if(potion)potion.disabled=f.phase!=="player"||f.potionUsed||s.potions<=0||f.life[id]>=vitality(s,id);
 const zCharge=Math.min(100,Math.max(0,f.charges[id]||0));
 const zFull=zCharge>=100;
 meter("z-charge",zCharge);
 text("z-status",zFull?(f.phase==="player"?"Z 使用可":"満タン"):"チャージ中");
 for(const kind of ["slash","circle","v","ultimate"]){
  text("skill-"+kind,c.gestureSkills[kind].split("・").at(-1));
  const el=page.querySelector('[data-spell="'+kind+'"]');
  if(!el)continue;
  el.title=c.gestureSkills[kind];
  const usable=f.phase==="player"||f.phase==="chain"&&["slash","circle"].includes(kind);
  el.classList.toggle("spell-ready",usable&&(kind!=="ultimate"||zFull));
  if(kind==="ultimate")el.classList.toggle("z-full",zFull);
 }
 f.enemies.forEach((enemy,i)=>{
  meter("enemy-"+i,enemy.hp);meter("break-"+i,enemy.breakMeter);
  const el=page.querySelector('[data-enemy="'+i+'"]');if(el){el.classList.toggle("targeted",i===f.target&&enemy.hp>0);el.classList.toggle("defeated",enemy.hp<=0);el.classList.toggle("acting",f.phase==="enemy"&&f.enemyActing?.index===i)}
  const image=page.querySelector('[data-enemy-image="'+i+'"]'),playing=f.phase==="enemy"&&f.enemyActing?.index===i;
  if(image){const stamp=f.uid+":"+f.round+":"+f.enemyActing?.id;if(playing&&image.dataset.attackStamp!==stamp){if(attackImages.get(image))URL.revokeObjectURL(attackImages.get(image));const animation=window.createAttackImageURL?.(enemy.art)||{url:window.gameAssetURL?.(enemy.art)||enemy.art,owned:false};image.src=animation.url;image.dataset.attackStamp=stamp;attackImages.set(image,animation.owned?animation.url:null)}else if(!playing&&image.dataset.attackStamp){image.src=poster(enemy.art);delete image.dataset.attackStamp;if(attackImages.get(image))URL.revokeObjectURL(attackImages.get(image));attackImages.delete(image)}}
  if(el&&enemy.damage&&el.dataset.damageId!==String(enemy.damage.id)){el.dataset.damageId=String(enemy.damage.id);window.MushroomAudio?.play(enemy.damage.critical?"critical":"hit");G.damage?.(host,{hits:enemy.damage.hits,amount:enemy.damage.amount,critical:enemy.damage.critical,x:[18,50,82][i],y:25});}
 });
 f.team.forEach((member,slot)=>{if(member===null)return;meter("party-life-"+slot,f.life[member]);const el=page.querySelector('.summon-card[data-v="'+slot+'"]');if(el){el.classList.toggle("selected",slot===f.focus);el.classList.toggle("fainted",f.life[member]<=0);el.disabled=!["player","awaitSwitch"].includes(f.phase)||slot===f.focus||f.life[member]<=0;el.setAttribute("aria-pressed",slot===f.focus?"true":"false")}});
 const stamp=f.uid+":"+f.round+":"+f.effect?.id;
 if(f.phase==="casting"&&f.pending?.applied&&f.effect?.rebound&&stamp!==lastReboundStamp){lastReboundStamp=stamp;(f.effect.rebounds||[f.effect.rebound]).forEach(trail=>G.rebound?.(host,trail,reduced))}
 if(f.phase==="casting"&&f.effect&&stamp!==lastSpellStamp){lastSpellStamp=stamp;G.effect(host,{...f.effect,mastered:mastered(s,f.effect.actor)},reduced)}
 const enemyStamp=f.uid+":"+f.enemyEffect?.id;
 if(f.enemyEffect&&enemyStamp!==lastEnemyStamp){lastEnemyStamp=enemyStamp;window.MushroomAudio?.play(f.enemyEffect.barrierBroken?"break":f.enemyEffect.damage?"hurt":"barrier",{haptic:f.enemyEffect.damage?22:8});G.damage?.(host,{amount:f.enemyEffect.damage,x:50,y:73,received:true,blocked:!f.enemyEffect.damage});if(f.enemyEffect.barrierBroken)G.barrierBreak?.(host,reduced);const summon=page.querySelector(".summon-portrait");if(!reduced)summon?.animate?.([{filter:"brightness(1.7)",translate:"-3px 0"},{filter:"brightness(1)",translate:"0 0"}],{duration:280})}
}
function endHuntScreen(reason='manual'){
 const s=read();if(s.hunt?.active)endHunt(s,reason);battle=null;s.combat=null;s.storyCombat=null;write(s);open('huntEnd');window.dispatchEvent(new Event('gamechange'));
}
function checkHuntAway(){
 const s=read();if(huntExpired(s)){endHuntScreen('away');return true}return false;
}
function updateHuntPresence(){
 const s=read();if(!s.hunt?.active)return;
 const before=s.hunt.awayAt,expired=huntPresence(s,['fight','result','blessing'].includes(view)&&!document.hidden);
 if(expired){battle=null;view='huntEnd'}
 if(expired||before!==s.hunt?.awayAt){s.combat=expired?null:battle;queueSave(s,true,false)}
}
function huntEndUI(s){
 const h=s.lastHunt;return '<section class="hunt-end"><div class="hunt-end-sigil">◆</div><small>EXPEDITION RECORD</small><h2>討伐終了</h2><p>'+({away:'画面を離れて2分経過',defeat:'次の挑戦へ',manual:'冒険のひと区切り'}[h?.reason]||'冒険のひと区切り')+'</p><div class="hunt-score"><b>'+(h?.clears||0)+'</b><span>STAGES CLEARED</span></div>'+rewardIcons(h?.rewards||{})+'<div class="end-blessings">'+(h?.picks||[]).map(id=>{const b=huntBlessings.find(b=>b.id===id);return '<img src="art/ui/'+b.icon+'.png" alt="'+b.name+'">'}).join('')+'</div><p class="journey-note">獲得報酬・熟練度は保持<br>連続討伐ボーナスはリセット</p>'+btn('拠点へ','closeHunt','','green')+'</section>';
}
function blessingUI(s){
 const h=s.hunt;if(h?.reveal){const b=huntBlessings.find(b=>b.id===h.reveal);return '<section class="blessing-selected '+(s.effectsLite?'journey-lite':'')+'"><div class="selected-rays"></div><small>BLESSING ACQUIRED</small><img src="art/ui/'+b.icon+'.png" alt=""><h2>'+b.name+'</h2><strong>'+b.label+'</strong><p>この討伐中に有効</p>'+btn('討伐を続ける','continueBlessing','','amber')+'</section>'}if(!h?.pending)return row('祝福選択済み','次の討伐へ進めます。',btn('討伐へ','go','story'));
 return '<section class="blessing-scene '+(s.effectsLite?'journey-lite':'')+'"><div class="blessing-orbit"></div><small>EXPEDITION BLESSING</small><h2>'+h.clears+'連続クリア</h2><p>次の力を、ひとつ。</p><div class="blessing-cards">'+h.pending.choices.map((id,index)=>{const b=huntBlessings.find(b=>b.id===id);return '<button class="blessing-card" style="--reveal:'+index*130+'ms;--hue:'+index*65+'deg" data-do="chooseBlessing" data-v="'+b.id+'"><span class="blessing-shine"></span><div class="blessing-gem"><img src="art/ui/'+b.icon+'.png" alt=""></div><small>BLESSING</small><h3>'+b.name+'</h3><strong>'+b.label+'</strong><span class="blessing-select">選ぶ</span></button>'}).join('')+'</div><small class="journey-note">この討伐中だけ有効</small>'+btn('討伐終了','endHunt','','end-hunt-button')+'</section>';
}
function showBranchPreview(kind,id){
 window.MushroomAudio?.play(kind==='circle'?'barrier':kind==='slash'?'slash':'magic');
 const meta=G.traitVisual(kind,id);demand(meta,'この技の演出はありません。');const state=read(),i=owns(state,selected)?selected:state.levels.findIndex((v,n)=>owns(state,n)),option=branchNodes.find(n=>n.kind===kind)?.options.find(o=>o.id===id);
 if(!branchPreviewDialog){branchPreviewDialog=document.createElement('dialog');branchPreviewDialog.className='order-dialog trait-preview-dialog';branchPreviewDialog.setAttribute('aria-labelledby','trait-preview-title');document.body.append(branchPreviewDialog);branchPreviewDialog.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)action(b.dataset.do,b.dataset.v||'',b)})}
 branchPreviewDialog.innerHTML='<div class="order-heading"><h2 id="trait-preview-title">'+meta.name+'</h2><button data-do="closeBranchPreview" aria-label="閉じる">×</button></div><div class="trait-preview-arena"><div class="trait-preview-targets">'+[1,2,3].map(n=>'<img src="'+poster('art/enemies/enemy'+n+'.gif')+'" alt="標的">').join('')+'</div><div class="trait-preview-hero">'+img(i)+'</div><div class="spell-effects"></div></div><div class="trait-preview-footer"><p>'+option.text+'</p>'+btn('もう一度見る','previewBranch',kind+':'+id,'purple')+btn('閉じる','closeBranchPreview')+'</div>';
 if(!branchPreviewDialog.open)branchPreviewDialog.showModal();const lite=!!state.effectsLite||!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const host=branchPreviewDialog.querySelector('.spell-effects');G.effect(host,{kind,trait:id,name:meta.name,target:1,mastered:mastered(state,i)},lite);
}

function branchesUI(s){
 const i=owns(s,selected)?selected:s.levels.findIndex((v,n)=>owns(s,n)),p=proficiency(s,i),unlocked=playerLevel(s)>=20;
 return '<section class="branch-scene"><header><small>MASTERY GROVE</small><h2>熟練の枝</h2><p>'+(unlocked?'技を使う +1 ／ つなぎ成功 +6 ／ ボス攻略 +20':'プレイヤーLv.20で解放')+'</p></header><div class="branch-roster">'+chars.map((c,n)=>owns(s,n)&&!c.disabled?'<button data-do="pick" data-v="'+n+'" class="'+(n===i?'chosen':'')+'" aria-label="'+c.name+'">'+img(n)+'</button>':'').join('')+'</div><div class="branch-hero">'+img(i)+'<div><h3>'+chars[i].name+'</h3><b>熟練度 '+p.xp.toLocaleString()+'</b><span class="mastery-slot-count">'+(p.xp>=300?'2特性解放済み':'あと '+(300-p.xp)+' で2特性解放')+'</span><progress max="300" value="'+Math.min(300,p.xp)+'" aria-label="熟練度"></progress></div></div><div class="branch-tree">'+branchNodes.map(n=>'<section class="branch-node '+(unlocked&&p.xp>=n.xp?'':'locked')+'"><h3>'+n.title+'<small>'+selectedBranches(s,i,n.kind).length+' / '+branchCapacity(s,i)+' 選択 · '+(n.xp?'熟練度 '+n.xp:'初期解放')+'</small></h3><div class="branch-options" data-branch-kind="'+n.kind+'" tabindex="0" aria-label="'+n.title+'の特性・横スクロールで5種類を比較">'+n.options.map(o=>'<div class="branch-option-card '+(selectedBranches(s,i,n.kind).includes(o.id)?'selected':'')+'"><button data-do="branchPick" data-v="'+i+':'+n.kind+':'+o.id+'" '+(!unlocked||p.xp<n.xp||s.hunt?.active?'disabled':'')+' class="'+(selectedBranches(s,i,n.kind).includes(o.id)?'selected':'')+'">'+G.traitBadge(n.kind,o.id)+'<b>'+o.name+'</b><small>'+o.text+'</small>'+(selectedBranches(s,i,n.kind).includes(o.id)?'<em>選択中</em>':'')+'</button><button class="trait-preview-button" data-do="previewBranch" data-v="'+n.kind+':'+o.id+'">演出を見る</button></div>').join('')+'</div></section>').join('')+'</div><p class="journey-note">'+(s.hunt?.active?'討伐終了後、拠点で変更できます。':'横にスワイプして5種類を比較。選択中を押すと外せます。')+'</p></section>';
}
function herbsUI(s){
 const unlocked=playerLevel(s)>=10;
 return '<section class="herbal-page"><header><img src="art/ui/sickle.png" alt=""><div><small>HERBAL GARDEN</small><h2>薬草の庭</h2></div><div class="herb-counter"><img src="art/ui/herb.png" alt="薬草"><b data-herbs>'+s.herbs+'</b></div></header>'+(unlocked?'<div class="garden-wrap"><canvas id="herb-garden" aria-label="長押しして上下左右にスライドすると薬草を採集"></canvas><div class="garden-instruction"><img src="art/ui/sickle.png" alt=""><span>長押しして、なぞる</span></div></div>':'<div class="garden-lock"><img src="art/ui/herb.png" alt=""><h3>プレイヤーLv.10で解放</h3></div>')+'<div class="herbal-footer">'+btn('回復薬店','go','potionShop','green')+'<small>薬草100個で回復薬1個</small></div></section>';
}
function potionShopUI(s){return '<section class="potion-shop"><small>FOREST APOTHECARY</small><h2>回復薬店</h2><img class="apothecary" src="art/ui/potion-shop.png" alt="回復薬店"><div class="brew-exchange"><div><img src="art/ui/herb.png" alt="薬草"><b>'+s.herbs+' / 100</b></div><span>◇</span><div><img src="art/ui/potion.png" alt="回復薬"><b>×1</b></div></div><p>回復薬 '+s.potions+'個 所持</p><button class="brew-button" data-do="brew" '+(playerLevel(s)<10||s.herbs<100?'disabled':'')+'><img src="art/ui/potion.png" alt="">調合する</button>'+btn('薬草を刈る','go','herbs','green')+'</section>'}
function bindGarden(){
 const s=read();if(playerLevel(s)<10)return;
 gardenController=window.MushroomGarden?.mount(page.querySelector('#herb-garden'),{lite:!!s.effectsLite||!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,onHarvest(count){const saved=read();gatherHerbs(saved,count);queueSave(saved,true,false);const el=page.querySelector('[data-herbs]');if(el)el.textContent=saved.herbs;window.dispatchEvent(new Event('gamechange'))}})||null;
}

function resultUI(s){
 const f=battle;if(!f)return row("再挑戦しよう","準備を整えて討伐へ。",btn("討伐へ","go","story"));
 const title=f.won?(f.legendId?"レジェンド討伐成功":f.eventId?"イベント討伐成功":"討伐成功！"):"討伐失敗";
 const grade=f.won?'<div class="clear-grade grade-'+(f.grade||"C")+'"><b>'+(f.grade||"CLEAR")+'</b></div>':'<div class="defeat-emblem"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 10L99 33 93 79 60 109 27 79 21 33Z"/><path class="defeat-crack" d="M65 12L49 43 68 58 43 83 58 108M49 43L25 36M68 58L96 71"/></svg>'+Array.from({length:12},(_,i)=>'<i style="--a:'+i*30+'deg;--d:'+(70+i%4*20)+'px"></i>').join("")+'</div>';
 const record=f.won&&f.stats?'<details class="result-record"><summary>記録</summary><div class="result-tech"><span>CHAIN '+f.bestCombo+'</span><span>精密 '+f.stats.perfectDodges+'</span><span>BREAK '+f.stats.breaks+'</span></div></details>':"";
 const characterReward=f.characterReward?img(f.characterReward.i)+'<b>'+chars[f.characterReward.i].name+'</b>':"";
 const reward=f.rewards?rewardIcons(f.rewards):"";
 const retry=f.legendId?btn("再挑戦","legendStart",f.legendId):f.eventId?btn("再挑戦","eventStart",f.eventId):f.practice?btn("再挑戦","practice",f.index):btn("再挑戦","retry");
 const next=f.won&&!isSpecialBattle(f)&&!f.practice&&!s.completed?btn("次のステージ","nextStage","","red"):"";
 return '<section class="action-result '+(f.won?'clear-result':'defeat-result')+'">'+grade+'<h2>'+title+'</h2>'+characterReward+reward+record+'<div class="g-actions">'+next+retry+(isSpecialBattle(f)?btn("イベント","go","events"):btn("強化","go","upgrade"))+btn("準備","go","story")+(s.hunt?.active?btn("討伐終了","endHunt"):btn("討伐の記録","go","huntEnd"))+'</div></section>';
}
function newsUI(){
 const entries=(globalThis.MushroomUpdateHistory||[]).slice().reverse();
 const recent=entries.slice(0,5),older=entries.slice(5);
 const notes=items=>'<ol class="news-notes">'+items.map(item=>
  '<li><small>第'+item.version+'版</small><div><h4>'+item.title+'</h4><p>'+item.description+'</p></div></li>'
 ).join('')+'</ol>';
 let history='';
 for(let offset=0;offset<older.length;offset+=10){
  const group=older.slice(offset,offset+10);
  history+='<details class="news-archive"><summary>第'+group[0].version+'版〜第'+group.at(-1).version+'版</summary>'+notes(group)+'</details>';
 }
 return '<section class="news-board"><header><img src="art/ui/news.png" alt=""><div><h3>アップデート履歴</h3><p>最新順 · 全'+entries.length+'版</p></div></header>'
  +notes(recent)+'<h3 class="news-past-title">過去のお知らせ</h3>'+history
  +'<p class="news-history-note">各版の変更内容です。開催期間・入手方法・数値は、その後のアップデートで変わることがあります。</p></section>';
}
function render(){if(!page||page.hidden)return;
 window.MushroomAudio?.scene(view==="result"?(battle?.won?"victory":"defeat"):view);
 if(view==="fight"&&page.dataset.fightKey===fightKey()&&page.querySelector(".gesture-field")){updateFightUI();return}
 const previousBody=page.querySelector(".g-body"),keepScroll=page.dataset.view===view&&["upgrade","events","eventHub","branches","team","story"].includes(view);
 const scroll=keepScroll?{top:previousBody?.scrollTop||0,left:previousBody?.scrollLeft||0,panel:page.scrollTop||0,x:window.scrollX||0,y:window.scrollY||0}:null;
 const priorCode=view==='eventHub'?page.querySelector('#festival-code'):null,typing=priorCode&&document.activeElement===priorCode;
 const trainX=view==='upgrade'?page.querySelector('.train-rail .g-grid')?.scrollLeft:null;
 const rosterScroll=page.dataset.view===view&&view==='team'?page.querySelector('.roster-rail')?.scrollLeft||0:0;
 const branchScroll=page.dataset.view===view&&view==="branches"?Object.fromEntries([...page.querySelectorAll(".branch-options")].map(el=>[el.dataset.branchKind,el.scrollLeft])):{};
 const s=read();let body;
 switch(view){case "strawberryReveal":body=exclusiveRevealUI(s,strawberryResult?.i,strawberryResult);break;case "codeReveal":body=exclusiveRevealUI(s,codeResult?.i,codeResult);break;case "fusionReveal":body=exclusiveRevealUI(s,fusionResult);break;case "eventHub":body=eventHubUI(s);break;case "herbs":body=herbsUI(s);break;case "potionShop":body=potionShopUI(s);break;case "branches":body=branchesUI(s);break;case "blessing":body=blessingUI(s);break;case "huntEnd":body=huntEndUI(s);break;case "blockReveal":case "summonReveal":body=revealUI();break;case "settings":body=settingsUI(s);break;case "daily":body=dailyUI(s);break;case "news":body=newsUI();break;case "team":body=teamUI(s);break;case "story":body=storyUI(s);break;case "summon":body=summonUI(s);break;case "jobs":body=jobsUI(s);break;case "shop":case "exchange":body=offersUI(s,view==="exchange");break;case "missions":body=missionUI(s);break;case "events":body=eventsUI(s);break;case "upgrade":body=upgradeUI(s);break;case "fight":body=fightUI(s);break;case "result":body=resultUI(s);break;default:body=row("森の収穫祭 開催","素材ステージと季節の交換所が開放されました。",btn("イベント詳細","go","events"))+row("期間限定召喚","テーマ別の限定シークレットが登場。正月限定ガチャは開催期間と専用チケットを確認してください。",btn("召喚へ","go","summon"));}
 if(["summonReveal","blockReveal"].includes(view)&&Date.now()-revealAt>=revealDuration())page.dataset.revealComplete="yes";
 page.dataset.view=view;
 gardenController?.dispose();gardenController=null;gestureController?.dispose();gestureController=null;releaseAttackImages();
 page.innerHTML='<div class="g-header"><h2 id="g-title">'+titles[view]+'</h2><button data-do="home">ホーム</button></div><div class="g-body">'+(view!=="fight"?wallet(s):"")+(msg?'<p role="status" class="g-msg">'+msg+'</p>':"")+body+'</div>';if(view==="herbs")bindGarden();if(view==="summon")connectGachaCarousel();if(view==="fight"){page.dataset.fightKey=fightKey();bindGestures();updateFightUI()}else delete page.dataset.fightKey;if(characterDialog?.open)showCharacterDetail(detailCharacter);if(window.updateGameViewport)window.updateGameViewport();
 if(priorCode){const field=page.querySelector('#festival-code');if(field){field.value=priorCode.value;if(typing)field.focus({preventScroll:true})}}
 if(view==='upgrade'){const rail=page.querySelector('.train-rail .g-grid');if(rail)rail.scrollLeft=trainX??Math.max(0,(rail.querySelector('.chosen')?.offsetLeft||0)-8)}
 if(view==='team'){const rail=page.querySelector('.roster-rail');if(rail)rail.scrollLeft=rosterScroll;}
 if(view==="branches")for(const el of page.querySelectorAll(".branch-options")){if(branchScroll[el.dataset.branchKind]!==undefined)el.scrollLeft=branchScroll[el.dataset.branchKind];else {const chosen=el.querySelector(".selected");if(chosen)el.scrollLeft=Math.max(0,chosen.offsetLeft-el.offsetLeft+(chosen.clientWidth-el.clientWidth)/2)}}
 if(scroll){const body=page.querySelector(".g-body"),screen=view;const restore=()=>{if(view!==screen||page.querySelector(".g-body")!==body)return;if(body){body.scrollTop=scroll.top;body.scrollLeft=scroll.left}page.scrollTop=scroll.panel;window.scrollTo(scroll.x,scroll.y)};restore();window.requestAnimationFrame?.(restore)}
}
function soundMutation(cue,...args){return mutate(args[0],args[1],args[2],args[3],cue)}
async function mutate(fn,next,checkpoint=false,spendOrigin=null,soundCue=null){
 if(inflight)return;inflight=true;
 try{
  const apply=()=>{
   const s=read(),coinsBefore=s.coins;fn(s);const coinsSpent=coinsBefore-s.coins;s.combat=battle;
   queueSave(s,checkpoint);
   if(soundCue)window.MushroomAudio?.play(soundCue,{haptic:15});
   if(view==="jobs"&&soundCue==="reward")window.MushroomAudio?.sequence?.("coins",3,105);
   if(view==="eventHub"&&soundCue==="magic")window.MushroomAudio?.sequence?.("evolve",1);
   if(coinsSpent>0)window.MushroomUI?.coinSpend?.(spendOrigin);
   if(next)next();
   window.dispatchEvent(new Event("gamechange"));
  };
  if(navigator.locks)await navigator.locks.request(C.saveKey,apply);else apply();
 }catch(e){msg=e.message;window.MushroomAudio?.play("error")}finally{inflight=false;render()}
}
function closeOrder(){
 offer=null;
 if(orderDialog?.open)orderDialog.close();
}
function showOrder(){
 if(!orderDialog){
  orderDialog=document.createElement("dialog");
  orderDialog.className="order-dialog";
  orderDialog.setAttribute("aria-labelledby","order-title");
  document.body.append(orderDialog);
  orderDialog.addEventListener("click",event=>{
   const button=event.target.closest("[data-do]");
   if(button)action(button.dataset.do,button.dataset.v||"",button);
  });
  orderDialog.addEventListener("cancel",event=>{event.preventDefault();closeOrder()});
  orderDialog.addEventListener("close",()=>{offer=null});
 }
 orderDialog.innerHTML='<div class="order-heading"><h2 id="order-title">注文確定</h2></div><div class="order-content"><h3>'+offer.name+'</h3>'+offerRewards(offer)+'<p class="shop-price">'+resourceIcon(offer.wallet)+'<b>'+quote.toLocaleString()+'</b></p><p>この内容で購入しますか？</p><div class="order-actions">'+btn("キャンセル","cancel")+btn("注文を確定","buy","","green")+'</div></div>';
 if(!orderDialog.open)orderDialog.showModal();
}
function masteryDetails(s,i){
 const p=proficiency(s,i),capacity=branchCapacity(s,i);
 return '<section class="mastery-detail"><header><strong>熟練度</strong><b>'+p.xp.toLocaleString()+'</b></header><p>'+(p.xp>=300?'各技2特性を選択可能':'300まであと '+(300-p.xp)+' · 現在は各技1特性')+'</p><progress max="300" value="'+Math.min(300,p.xp)+'" aria-label="2特性解放への熟練度"></progress><dl>'+branchNodes.map(n=>'<div><dt>'+n.title+' '+selectedBranches(s,i,n.kind).length+' / '+capacity+'</dt><dd>'+(selectedBranches(s,i,n.kind).map(id=>n.options.find(o=>o.id===id).name).join(' ＋ ')||'未選択')+'</dd></div>').join('')+'</dl></section>';
}
function skillExtras(stat){return [stat.criticalChance?'会心 '+Math.round(stat.criticalChance*100)+'% · '+stat.criticalMultiplier+'倍':'',stat.hits>1?stat.hits+'連撃・攻撃値は合計':'',stat.splash?'波動 '+Math.round(stat.splash*100)+'%':'',stat.rebound?'撃破で全敵追撃 '+Math.round(stat.rebound*100)+'%':'',stat.drain?'与ダメージ '+Math.round(stat.drain*100)+'%吸収':'',stat.partyHeal?'全員HP '+Math.round(stat.partyHeal*100)+'%回復':'',stat.partyShield?'全員 '+Math.round(stat.partyShield*100)+'%追加結界':'',stat.chargeBonus?'必殺 +'+stat.chargeBonus:'',stat.reserveCharge?'控え必殺 +'+stat.reserveCharge:'',stat.breakBonus?'ブレイク +'+stat.breakBonus:'',stat.killCharge?'撃破時必殺 +'+stat.killCharge:'',stat.wardHits?'次の敵攻撃1回半減':'',stat.barrierCharge?'結界防御で必殺 最大+'+stat.barrierCharge:''].filter(Boolean).join(' · ')}

function showCharacterDetail(i){
 detailCharacter=i;
 const s=read(),c=chars[i];demand(c&&!c.disabled&&owns(s,i),"所持キャラを選んでください。");
 if(!characterDialog){
  characterDialog=document.createElement("dialog");characterDialog.className="order-dialog character-dialog";characterDialog.setAttribute("aria-labelledby","character-detail-title");document.body.append(characterDialog);
  characterDialog.addEventListener("click",e=>{const b=e.target.closest("[data-do]");if(b)action(b.dataset.do,b.dataset.v||"",b)});
 }
 const mutations=Object.entries(C.mutationTypes).filter(([key])=>s.mutations[c.id]?.[key]),skills=skillStats(s,i),critical=skills.slash;
 characterDialog.innerHTML='<div class="order-heading"><h2 id="character-detail-title">'+c.name+'</h2><button data-do="closeCharacter" aria-label="閉じる">×</button></div><div class="character-detail-body"><div class="character-detail-hero rarity-'+c.rarity+'">'+img(i)+'<span>Lv.'+s.levels[i]+' · '+rarityName[c.rarity]+' · 第'+evolutionStage(s,i)+'形態</span></div><div class="character-power"><small>戦闘力</small><b>'+combatPower(s,i).toLocaleString()+'</b></div><dl class="character-stat-grid"><div><dt>基礎攻撃力</dt><dd>'+power(s,i).toLocaleString()+'</dd></div><div><dt>HP</dt><dd>'+vitality(s,i).toLocaleString()+'</dd></div><div><dt>横線クリティカル率</dt><dd>'+Math.round(critical.criticalChance*100)+'%</dd></div><div><dt>横線倍率</dt><dd>×'+critical.criticalMultiplier+'</dd></div><div><dt>リボーン</dt><dd>'+rebirthCount(s,i)+' / 6 · ×'+rebirthMultiplier(s,i)+'</dd></div><div><dt>役割</dt><dd>'+K.roles[c.combatRole].name+'</dd></div><div><dt>変異</dt><dd>'+mutations.length+' / 3</dd></div></dl><div class="character-mutations">'+(mutations.length?mutations.map(([key,type])=>'<span><img class="mutation-icon" src="'+type.icon+'" alt="">'+type.name+' · '+type.effect+'</span>').join(''):'<span>変異なし</span>')+'</div><p class="character-chain-skill">'+(s.levels[i]>=C.chainUnlockLevel?'つなぎ魔法：習得済み ／ 横線・円':'つなぎ魔法：Lv.70で習得')+'</p>'+masteryDetails(s,i)+'<section class="character-talent"><b>'+C.combatTalents[c.talent].name+'</b><p>'+C.combatTalents[c.talent].description+'</p></section><section class="skill-numbers"><header><b>技</b><span>通常</span><span>クリティカル</span></header>'+Object.entries(c.gestureSkills).map(([key,name])=>{const stat=skills[key];return '<div class="skill-number-row"><div><small>'+({slash:'横線・単体',circle:'円・結界',v:'V字・全体',ultimate:'Z字・必殺'}[key])+'</small><b>'+name.split('・').at(-1)+'</b>'+((stat.shield||stat.heal)?'<small>'+(stat.shield?'結界 '+stat.shield.toLocaleString():'')+(stat.heal?' 回復 '+stat.heal.toLocaleString():'')+'</small>':'')+(skillExtras(stat)?'<small class="skill-special">'+skillExtras(stat)+'</small>':'')+'</div><strong>'+stat.normal.toLocaleString()+'</strong><strong>'+stat.critical.toLocaleString()+'</strong></div>'}).join('')+'</section><small class="character-stock">重複ストック ×'+(s.duplicateCounts[c.id]||0)+'</small></div><div class="character-detail-actions">'+btn('枠'+(slot+1)+'に編成','equip',i,'green')+btn('閉じる','closeCharacter')+'</div>';
 if(!characterDialog.open)characterDialog.showModal();
}
function showFossils(i){
 const s=read();demand(owns(s,i),"仲間を選んでください。");
 if(!mutationDialog){mutationDialog=document.createElement("dialog");mutationDialog.className="order-dialog mutation-dialog";document.body.append(mutationDialog);mutationDialog.addEventListener("click",e=>{const b=e.target.closest("[data-do]");if(b)action(b.dataset.do,b.dataset.v||"",b)})}
 mutationDialog.innerHTML='<div class="order-heading"><h2>変異を選ぶ</h2></div><div class="order-content"><h3>'+chars[i].name+'</h3><p class="mutation-stack-note">複数付与できます　'+Object.keys(C.mutationTypes).filter(key=>s.mutations[chars[i].id]?.[key]).length+' / 3</p><div class="fossil-choices">'+Object.entries(C.mutationTypes).map(([key,type])=>{const applied=s.mutations[chars[i].id]?.[key],count=s.fossils[key]||0;return '<button data-do="applyFossil" data-v="'+i+':'+key+'" '+(applied||!count?'disabled':'')+' style="--mutation:'+type.color+'"><img src="art/ui/mutation-fossil.png" alt=""><span><b><img class="mutation-choice-icon" src="'+type.icon+'" alt="">'+type.name+'</b><small>'+type.effect+'</small></span><strong>'+(applied?'付与済み':'×'+count)+'</strong></button>'}).join('')+'</div>'+btn("閉じる","cancelFossil")+'</div>';
 if(!mutationDialog.open)mutationDialog.showModal();
}
function lifecycleSave(){
 try{const s=read();if(view==="huntEnd")dismissHuntRecord(s);huntPresence(s,false);if(view)s.resumeView=view==="huntEnd"?"home":view;if(!s.lastHunt?.pending||s.hunt?.active)s.combat=battle;queueSave(s,true,false)}catch(e){msg="保存できませんでした。設定から再度保存してください。"}
}
window.addEventListener("pagehide",lifecycleSave);
document.addEventListener?.("visibilitychange",()=>{if(document.hidden)lifecycleSave();else {if(view==="huntEnd"&&!read().lastHunt?.pending){open("home");return}checkHuntAway();updateHuntPresence()}});
function action(a,v,source=null){const spendOrigin=spendPoint(source);if(window.MushroomUI?.busy&&["gesture","focus","swap","heal","start","eventStart","legendStart","practice","nextStage"].includes(a))return;let n=Number(v),s=read();msg="";try{switch(a){case "festivalOpen":case "festivalTab":open("eventHub",v);return;
 case "candySummon":window.openSummonBanner("candy");return;
 case "rainbowSummon":window.openSummonBanner("rainbowdragon");return;
 case "orangeSummon":window.openSummonBanner("orange");return;
 case "startFusion":return soundMutation("ui-startFusion",s=>{X.startSporeFusion(s,fusionSlots);fusionSlots=[];},null,true);
 case "claimFusion":return soundMutation("ui-claimFusion",s=>{fusionResult=X.claimSporeFusion(s);},()=>{
  const character=chars[fusionResult];
  open("fusionReveal");
  const cue=character.rarity==="secret"?"revealSecret":character.rarity==="legendary"?"revealLegendary":"revealRare";
  window.MushroomAudio?.play(cue,{volume:.38,haptic:[15,35,20]});
 },true);
 case "festivalPrepare":X.active(v.startsWith("character:")?"characterfusion":"blockfusion");showFestivalConfirm(v);return;
 case "festivalCancel":festivalDialog?.close();return;
 case "festivalConfirm":{const v=pendingFestival;pendingFestival=null;festivalDialog?.close();if(!v)return;return soundMutation("magic",s=>{if(v.kind==="character")X.fuseCharacter(s,v.i);else X.fuseBlocks(s,v.tier);msg="融合が完了しました。"},null,true,spendOrigin)}
 case "festivalAdvent":return soundMutation("ui-festivalAdvent",s=>{const gift=X.claimAdvent(s);msg=gift.character!==null?chars[gift.character].name+"が仲間になりました！":"本日の贈り物を受け取りました。"},null,true);
 case "festivalFillCode":{
  const field=page.querySelector("#festival-code"),shown=page.querySelector("#festival-live-code");
  if(field&&shown){field.value=shown.textContent;field.focus({preventScroll:true})}
  return;
 }
 case "festivalCode":{
  const code=page.querySelector("#festival-code")?.value||"";
  return mutate(s=>{codeResult=X.claimCode(s,code);},()=>{
   open("codeReveal");
   window.MushroomAudio?.play("revealSecret",{volume:.38,haptic:[15,35,20]});
  },true);
 }
 case "rosterJump":rosterWarp(v);return;
 case "rosterHome":rosterWarp(null);return;
 case "luckPreview":showLuck(Number(v));return;
 case "cancelLuck":pendingLuckFactor=null;luckDialog?.close();return;
 case "activateLuck":return soundMutation("blessing",s=>{demand(luckDialog?.open&&pendingLuckFactor===Number(v),"発動内容をもう一度確認してください。");L.activateLuck(s,Number(v));pendingLuckFactor=null;luckDialog.close();},null,true);
 case "endHunt":endHuntScreen('manual');return;
 case "chooseBlessing":return soundMutation("blessing",s=>{chooseBlessing(s,v)},null,true);
 case "continueBlessing":return mutate(s=>{if(s.hunt)delete s.hunt.reveal},()=>{view="result"},true);
 case "closeHunt":open("home");return;
 case "brew":return soundMutation("ui-brew",s=>{brewPotion(s);msg='回復薬を調合しました。'},null,true);
 case "previewBranch":{const [kind,id]=v.split(":");showBranchPreview(kind,id);return;}
 case "closeBranchPreview":branchPreviewDialog?.close();return;
 case "branchPick":{const [id,kind,option]=v.split(':');return soundMutation("ui-branchPick",s=>setBranch(s,Number(id),kind,option),null,true)}
 case "home":open("home");return;case "go":open(v);return;case "manualSave":{const result=window.saveGameNow();if(result.ok)window.MushroomAudio?.play("ui-manualSave");msg=result.ok?"保存しました。":result.message;break;}case "tutorialReplay":window.restartTutorial?.(v==="advanced");return;case "missionTab":missionTab=v;break;case "seasonMissions":missionTab="event";open("missions");return;case "seasonSummon":banner=C.banners.findIndex(b=>b.id==="newyear");open("summon");return;case "slot":slot=n;break;case "pick":selected=n;window.MushroomAudio?.play("equip",{volume:.24});break;
 case "rebirthPreview":showRebirth(n);return;
 case "cancelRebirth":rebirthDialog?.close();return;
 case "rebirthConfirm":return soundMutation("rebirth",s=>{rebirth(s,n);rebirthDialog?.close();msg="リボーン完了。Lv.0から再育成できます。";},null,true);
 case "characterDetail":window.MushroomAudio?.play("equip");showCharacterDetail(n);return;
 case "closeCharacter":characterDialog?.close();return;
 case "equip":characterDialog?.close();return soundMutation("ui-equip",s=>{demand(slotOpen(s,slot),"プレイヤーレベルが足りません。");demand(!busy(s,n)||slot>=3||C.battle.allowDispatched,"派遣中の仲間です。");let old=s.team.indexOf(n),prior=s.team[slot];demand(owns(s,n),"未所持の仲間です。");if(old>=0){demand(!busy(s,prior)||old>=3||C.battle.allowDispatched,"派遣中の仲間です。");s.team[old]=prior}s.team[slot]=n;msg="編成を保存しました。"});
 case "retry":battle=null;{const s=read();s.combat=null;if(s.lastHunt)s.lastHunt.pending=false;write(s)}open("story");return;
 case "moveParty":{
  const from=slot;
  return soundMutation("ui-equip",s=>{
   demand(view==="team"&&Number.isInteger(n)&&n>=0&&n<3&&Math.abs(n-from)===1&&slotOpen(s,n)&&slotOpen(s,from),"入れ替え先の枠が使えません。");
   demand(s.team[from]!=null,"移動する仲間を選んでください。");
   [s.team[from],s.team[n]]=[s.team[n]??null,s.team[from]];
   E.recordActivity(s,"partyChanges");
   msg="出撃順を保存しました。次の出撃から反映されます。";
  },()=>{slot=n},true);
 }
 case "unequip":return soundMutation("ui-unequip",s=>{demand(slotOpen(s,slot),"未解放の枠です。");s.team[slot]=null;msg="編成を外しました。次の出撃から反映されます。";});
 case "skipReveal":revealAt=Date.now()-100000;break;
 case "chooseFossil":showFossils(n);return;
 case "cancelFossil":mutationDialog?.close();return;
 case "applyFossil":{const [id,type]=v.split(":");return soundMutation("ui-applyFossil",s=>{L.applyFossil(s,Number(id),type);msg=C.mutationTypes[type].name+"変異を付与しました。"},()=>showFossils(Number(id)),true)}
 case "evolve":return soundMutation("evolve",s=>{evolveSecret(s,selected);msg="第4形態へ進化しました！";},null,true);
 case "upgrade":return soundMutation("levelup",s=>{const cost=upgradeCost(s,selected);if(owns(s,selected)&&s.levels[selected]<C.upgrade.maxLevel&&s.materials<cost.materials)showMaterialOffer(s);upgrade(s,selected);msg="レベルが上がりました！";},()=>{const saved=read();if(saved.levels[selected]<C.upgrade.maxLevel&&saved.materials<upgradeCost(saved,selected).materials)showMaterialOffer(saved);},false,spendOrigin);
 case "quickMaterialBuy":{const recommended=materialOffer;return mutate(s=>{demand(recommended&&materialOffer===recommended,"この通知は終了しました。");try{exchange(s,recommended.offer,recommended.quote,Date.now());msg="強化素材を購入しました。";}finally{materialOffer=null;window.MushroomUI?.dismissMaterialNotice?.();}},null,true,spendOrigin)}
 case "dailyClaim":return soundMutation("ui-dailyClaim",s=>{dailyClaim(s,v);msg="デイリー報酬を受け取りました。"},null,true);
 case "ackTeamTactics":return mutate(s=>{s.teamTacticsAcknowledged=true},null,true);
 case "repeatSummon":return repeatLastSummon();
 case "drawTen":return beginSummon(false,v,true);
 case "goldDraw":return beginSummon(true,v);
 case "banner":banner=n;rolling=null;break;case "draw":return beginSummon(false,v);
 case "workSite":workSite=n;break;
 case "assign":{const c=Number(page.querySelector("#g-job"+n).value);return soundMutation("ui-assign",s=>assign(s,C.jobs[n],c,Date.now()),null,true)}
 case "jobUpgrade":return soundMutation("ui-jobUpgrade",s=>{const j=C.jobs[n];if(jobInfo(s,j).level<C.jobUpgrade.maxLevel&&s.materials<jobUpgradeCost(s,j).materials)showMaterialOffer(s);upgradeJob(s,j);msg="施設 Lv."+jobInfo(s,j).level},()=>{const saved=read(),j=C.jobs[n];if(jobInfo(saved,j).level<C.jobUpgrade.maxLevel&&saved.materials<jobUpgradeCost(saved,j).materials)showMaterialOffer(saved);},true,spendOrigin);
 case "collect":{let collected;return soundMutation("ui-collect",s=>{collected=collect(s,C.jobs[n],Date.now());msg="派遣報酬を受け取りました。"},()=>showJobReceipt(collected),true);}
 case "offer":offer=[...shopOffers(),...C.offers.filter(o=>o.event)].find(o=>o.id===v);quote=price(s,offer,Date.now());showOrder();break;case "cancel":closeOrder();break;
 case "buy":{let o=offer,q=quote;closeOrder();return mutate(s=>{const character=exchange(s,o,q,Date.now());msg=o.name+" を受け取りました。"+(character!==null?" 獲得 "+chars[character].name:"")},null,true,spendOrigin,"ui-buy")}
 case "claim":return soundMutation("ui-claim",s=>{claimMission(s,v);msg="ミッション報酬を受け取りました！";},null,true);
 case "focus":case "swap":if(battle&&K.switchActor(battle,n)){window.MushroomAudio?.play("swap",{haptic:12});persistBattle(true);}break;
 case "target":if(battle&&K.selectTarget(battle,n)){window.MushroomAudio?.play("target");persistBattle();}break;
 case "gesture":gestureCast(v);break;
 case "effects":return mutate(s=>{s.effectsLite=!s.effectsLite},null,true);
 case "notice":{
  noticeKey=v;window.MushroomAudio?.play("harvest",{volume:.28,rate:1.55,duration:.16});
  render();const sheet=page.querySelector('.notice[aria-pressed="true"]');
  if(sheet){sheet.focus({preventScroll:true});if(!s.effectsLite&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)sheet.classList.add("turn-paper")}
  clearTimeout(noticeScrollTimer);
  noticeScrollTimer=setTimeout(()=>{
   if(view!=="story"||noticeKey!==v)return;
   const button=page.querySelector('.contract .g-btn');
   const reduced=s.effectsLite||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
   button?.scrollIntoView?.({block:"center",inline:"nearest",behavior:reduced?"instant":"smooth"});
  },1000);
  return;
 }
 case "claimTrail":return soundMutation("ui-claim",s=>{claimTrail(s,v);msg=v==="support"?"再挑戦支援を受け取りました。":"到達報酬を受け取りました。"},null,true);
 case "practice":startPractice(n);break;
 case "nextStage":demand(!s.hunt?.pending&&!s.hunt?.reveal,"祝福を選んでください。");demand(battle?.won&&!battle.practice&&!isSpecialBattle(battle)&&!read().completed,"先に討伐をクリアしてください。");battle=null;{const saved=read();saved.combat=null;write(saved)}open("story");start(0);break;
 case "legendStart":startLegend(v);break;
 case "eventStart":startEvent(v);break;
 case "start":start(n);break;case "auto":break;
 case "heal":return soundMutation("heal",s=>{demand(battle&&K.potion(battle,s,combatContext(s)),battle?.potionUsed?"このターンは回復薬を使用済みです。":"自分のターンに、HPが減った召喚中の仲間へ使用できます。");},null,true);
 case "reward":return soundMutation("reward",s=>{reward(s);msg="報酬を受け取りました。"},()=>view="story");}
 }catch(e){msg=e.message}render();}
const savedCombat=read().combat;
if(savedCombat&&Number.isInteger(savedCombat.index)&&C.stages[savedCombat.index]){battle=savedCombat;K.hydrate(battle);stage=battle.index;}
let lastCodeKey=X.liveCode()?.key;
let lastEventSignature=E.current().map(e=>e.key).join("|")+"|"+E.dailyKey();
let lastNewYearState=E.newYearState();
const stageSignatureNow=()=>[...E.stageCurrent(),...E.legendCurrent()].map(e=>e.key).join("|");
let lastStageSignature=stageSignatureNow();
let lastShopCycle=Math.floor(Date.now()/C.shopRotation.refreshMs);
function refreshEvents(){
 checkHuntAway();updateCountdowns();refreshStrawberryGift();
 if(view==="eventHub"&&!(festivalTab==="characterfusion"&&read().festival.spore)&&!X.opened().some(t=>t.id===festivalTab)){
  pendingFestival=null;festivalDialog?.close();open("events");return;
 }
 if(view==="eventHub"&&festivalTab==="livecodes"){
  const key=X.liveCode()?.key;
  if(key!==lastCodeKey){lastCodeKey=key;render()}
 }
 const newYearState=E.newYearState();
 if(newYearState!==lastNewYearState){lastNewYearState=newYearState;window.dispatchEvent(new Event("gamechange"));if(["events","summon","missions","shop"].includes(view))render()}
 const stageSignature=stageSignatureNow();
 if(stageSignature!==lastStageSignature){lastStageSignature=stageSignature;window.dispatchEvent(new Event("stagechange"));if(view==="events"||view==="story")render()}
 const shopCycle=Math.floor(Date.now()/C.shopRotation.refreshMs);
 if(shopCycle!==lastShopCycle){lastShopCycle=shopCycle;if(view==="shop")render()}
 const signature=E.current().map(e=>e.key).join("|")+"|"+E.dailyKey();
 if(signature!==lastEventSignature){
  lastEventSignature=signature;window.dispatchEvent(new Event("gamechange"));
  if(["eventHub","events","summon","upgrade","missions","daily","exchange","shop","team","story"].includes(view))render();
 }
}
document.addEventListener("keydown",event=>{
 if(view!=="fight"||event.target?.closest?.("input,select,textarea"))return;
 const key=event.key.toLowerCase();if(["1","2","3"].includes(key)){event.preventDefault();action("focus",String(Number(key)-1))}else if(key==="h"){event.preventDefault();action("heal","")}
});
setInterval(refreshEvents,1000);
window.addEventListener("focus",refreshEvents);
setInterval(tick,C.battle.tick);window.addEventListener("storage",e=>{if(e.key===C.saveKey){window.dispatchEvent(new Event("gamechange"));render()}});
})();
