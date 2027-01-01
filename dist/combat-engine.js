(function(root){
"use strict";
const C=root.MUSHROOM_CONFIG,A=C.gestureCombat;
const roles={striker:{name:"連撃",tip:"横線の単体斬撃が強い"},breaker:{name:"破砕",tip:"技で敵をブレイクさせやすい"},mage:{name:"術師",tip:"V字の全体魔法が強い"},ranger:{name:"疾風",tip:"必殺ゲージがたまりやすい"},guardian:{name:"守護",tip:"円の結界が強い"},healer:{name:"回復",tip:"円と必殺に回復効果"}};
const elements={flame:"炎",tide:"水",leaf:"森"};
const alive=f=>f.team.map((id,slot)=>({id,slot})).filter(v=>v.id!==null&&f.life[v.id]>0);
const enemies=f=>f.enemies.filter(e=>e.hp>0);
function traitIds(traits,kind){const value=traits?.[kind];return [...new Set(Array.isArray(value)?value:typeof value==='string'?[value]:[])].slice(0,2)}
const hasTrait=(traits,kind,id)=>traitIds(traits,kind).includes(id);
function skillStats(c,attack,maxHp=0,criticalBonus=0,traits={}){
 const role=c.combatRole,settings=C.characterCombat;
 const chance=Math.min(.75,settings.criticalChance+(c.talent==='opener'?settings.openerChanceBonus:0)+criticalBonus),baseMultiplier=c.talent==='finisher'?settings.finisherMultiplier:settings.criticalMultiplier;
 const coefficients={slash:role==='striker'?3.6:3.1,circle:0,v:role==='mage'?2.6:1.9,ultimate:role==='mage'?6:5};
 return Object.fromEntries(Object.entries(coefficients).map(([kind,coefficient])=>{
  const has=id=>hasTrait(traits,kind,id),factor=(has('focus')?2:1)*(has('storm')?1.8:1)*(has('charged')?1.25:1)*(has('nova')?1.35:1)*(has('comet')?2.1:1);
  const normal=coefficient?Math.max(1,Math.round(attack*coefficient*factor)):0,criticalMultiplier=has('keen')?Math.max(3,baseMultiplier):baseMultiplier;
  let shield=kind==='circle'?Math.round(maxHp*(role==='guardian'?.95:role==='healer'?.55:.65)):kind==='ultimate'&&role==='guardian'?Math.round(maxHp*.8):0;
  let heal=kind==='circle'&&role==='healer'?Math.ceil(maxHp*.22):kind==='ultimate'&&(role==='healer'||c.talent==='mender')?Math.round(maxHp*(role==='healer'?.35:.12)):0;
  const partyHeal=has('mend')?.35:0,partyShield=has('aegis')?.35:0;
  if(has('fortify'))shield*=2;shield+=Math.ceil(maxHp*partyShield)+(has('nova')?Math.ceil(maxHp*.4):0);
  heal+=Math.ceil(maxHp*partyHeal)+(has('sanctuary')?Math.ceil(maxHp*.15):0);
  return [kind,{normal,critical:Math.round(normal*criticalMultiplier),criticalChance:normal?Math.min(.75,chance+(has('keen')?.30:0)):0,criticalMultiplier,shield,heal,targets:kind==='slash'?1:kind==='circle'?0:3,
   hits:has('comet')?3:1,splash:has('echo')?.6:0,rebound:has('ricochet')?1:0,drain:has('siphon')?.2:0,partyHeal,partyShield,
   chargeBonus:(has('lunar')?60:0)+(has('charged')?50:0)+(has('storm')?15:0),reserveCharge:has('lunar')?20:has('charged')?15:0,
   breakBonus:(has('focus')?35:0)+(has('shatter')?60:0)+(has('comet')?45:0),killCharge:has('shatter')?20:0,wardHits:has('sanctuary')?1:0,barrierCharge:has('fortify')?20:0}];
 }));
}
function sync(f){f.hp=f.enemies.reduce((sum,e)=>sum+e.hp,0);f.maxHp=f.enemies.reduce((sum,e)=>sum+e.maxHp,0);}
function encounterStats(f){return f.eventId?C.eventStages.find(e=>e.id===f.eventId)?.combat||C.stages[f.index]:C.stages[f.index]}
function buildWave(f){
 const legend=f.legendId?C.legendStages.find(e=>e.id===f.legendId):null;
 if(legend)f.index=legend.bosses[f.round].index;
 const st=encounterStats(f),boss=f.round===1||!!legend;
 const bossForm=C.rounds.bossForms[Math.floor(Math.random()*C.rounds.bossForms.length)];
 f.enemies=Array.from({length:3},(_,i)=>{
  const isBoss=boss&&i===1,form=isBoss?bossForm:((f.index+i)%3+1),definition=isBoss&&legend?C.characters.find(c=>c.id===legend.bosses[f.round].id):C.enemies.find(e=>e.id===form);
  const hp=isBoss?(legend?st.hp:Math.round(st.hp*A.bossHP)):Math.round(st.hp*(boss?A.escortHP:A.minionHP));
  return {key:f.round+"-"+i,form,id:definition.id,name:definition.name,art:isBoss&&legend?definition.art:"art/enemies/enemy"+form+".gif",boss:isBoss,maxHp:Math.max(1,hp),hp:Math.max(1,hp),atk:Math.max(1,Math.round(st.atk*(isBoss?(legend?1:A.bossAttack):boss?A.escortAttack:A.minionAttack))),element:["flame","tide","leaf"][(f.index+i)%3],breakMeter:0,broken:0};
 });
 f.enemyBaseStats={hp:st.hp,atk:st.atk};f.enemyBalanceVersion=C.enemyBalance.version;f.target=1;sync(f);
}
function hydrate(f,now=Date.now()){
 if(f.gestureVersion!==A.version){
  const oldRatio=Math.max(0,Math.min(1,f.hp/Math.max(1,f.maxHp)));
  f.team=f.team.slice(0,3);f.round=Math.min(1,Math.max(0,f.round||0));
  f.gestureVersion=A.version;f.clock=0;f.turnNumber=1;f.phase=f.won?"won":f.defeated?"lost":"player";f.focus=alive(f).some(v=>v.slot===f.focus)?f.focus:alive(f)[0]?.slot||0;
  f.charges=f.charges||{};f.shields={};f.potionUsed=false;f.fxId=0;f.enemyFxId=0;f.combo=0;f.bestCombo=f.bestCombo||0;f.stats=f.stats||{manualHits:0,perfectDodges:0,breaks:0,damageTaken:0,inputs:0,elapsed:0};
  f.encounterKey=f.encounterKey||(f.legendId?"legend-"+f.legendId:f.eventId?"event-"+f.eventId:"story-"+f.index);f.resolve=f.resolve||0;
  buildWave(f);if(oldRatio<1&&!f.won&&!f.defeated){f.enemies[1].hp=Math.max(1,Math.round(f.enemies[1].maxHp*oldRatio));sync(f)}
 }
 if((f.enemyBalanceVersion||0)<C.enemyBalance.version){
  if(!f.won&&!f.defeated&&f.enemies){
   const balance=C.enemyBalance,version=f.enemyBalanceVersion||0,previousBoost=version>=1&&f.index>=balance.fromIndex;
   const oldHp=f.enemyBaseStats?.hp||Math.ceil((version>=8?.8:1)*Math.ceil((version>=4?1.7:1)*Math.ceil(Math.ceil(balance.baseHp*Math.pow(version>=7?Math.pow(1.5,1/5):version>=6?Math.pow(1.7,1/5):version>=5?Math.pow(2,1/5):version>=3?1.06:version>=2?1.30:balance.previousHpGrowth,f.index))*(previousBoost?(version>=3?1.5:3.5):1))));
   const oldAttack=f.enemyBaseStats?.atk||Math.ceil((version>=4?1.7:1)*Math.ceil(Math.ceil(balance.baseAttack*Math.pow(version>=7?Math.pow(1.5,1/5):version>=6?Math.pow(1.7,1/5):version>=5?Math.pow(2,1/5):version>=3?1.04:version>=2?1.20:balance.previousAttackGrowth,f.index))*(previousBoost?(version>=3?1.5:3.5):1)));
   const desired=encounterStats(f),hpScale=desired.hp/oldHp,attackScale=desired.atk/oldAttack;
   f.enemyBaseStats={hp:desired.hp,atk:desired.atk};
   for(const enemy of f.enemies){const ratio=enemy.hp/Math.max(1,enemy.maxHp);enemy.maxHp=Math.ceil(enemy.maxHp*hpScale);enemy.hp=enemy.hp>0?Math.max(1,Math.round(enemy.maxHp*ratio)):0;enemy.atk=Math.ceil(enemy.atk*attackScale)}sync(f);
  }
  f.enemyBalanceVersion=C.enemyBalance.version;
 }
 for(const {id}of alive(f)){f.charges[id]??=20;f.shields[id]??=0}
 f.uid??=now+"-"+Math.random().toString(36).slice(2,7);
 f.lastAt=now;return f;
}
function beginRound(f,now=Date.now()){
 hydrate(f,now);if(f.waveInitialized!==undefined&&f.waveInitialized!==f.round)f.turnNumber++;f.waveInitialized=f.round;f.roundStartTurn=f.turnNumber;buildWave(f);f.phase="player";f.potionUsed=false;f.pending=null;f.turnNumber=Math.max(1,f.turnNumber||1);f.log=f.legendId?"中央のボスを含む全員を倒そう":f.round===0?"子分3体が出現。まとめて攻めるか、一体ずつ狙おう":"ボス出現！ 左右の子分にも注意";
 return f;
}
function selectTarget(f,index){if(!["player","chain"].includes(f.phase)||!f.enemies[index]||f.enemies[index].hp<=0)return false;f.target=index;return true}
function cast(f,kind,quality=1,ctx={}){
 const followup=f.phase==="chain";
 if((f.phase!=="player"&&!followup)||followup&&(!["slash","circle"].includes(kind)||f.clock>=f.chainUntil)||!alive(f).length||!["slash","circle","v","ultimate"].includes(kind))return false;
 const id=f.team[f.focus],c=C.characters[id];if(followup&&!ctx.canChain?.(id))return false;if(kind==="ultimate"&&(f.charges[id]||0)<100){f.log="必殺ゲージがまだ足りません";return false}
 if(kind==="ultimate")f.charges[id]=0;
 if(!f.enemies[f.target]||f.enemies[f.target].hp<=0)f.target=f.enemies.findIndex(e=>e.hp>0);
 f.stats.inputs++;f.stats.manualHits++;f.combo++;f.bestCombo=Math.max(f.bestCombo,f.combo);if(quality>=1.1)f.stats.perfectDodges++;
 const selectedTraits=Object.fromEntries(Object.entries(ctx.traits?.(id)||{}).map(([k,v])=>[k,Array.isArray(v)?v.slice():v]));
 f.fxId++;f.effect={id:f.fxId,kind,name:c.gestureSkills[kind],actor:id,target:f.target,quality,followup,trait:traitIds(selectedTraits,kind)[0]||null,traits:traitIds(selectedTraits,kind)};
 const profile=skillStats(c,ctx.attack?.(id)||1,ctx.maxHp?.(id)||0,ctx.criticalBonus||0,selectedTraits)[kind];
 const critical=kind!=="circle"&&(ctx.random||Math.random)()<profile.criticalChance;
 f.effect.critical=critical;
 f.pending={followup,traits:{...selectedTraits},critical,normalAttack:ctx.attack?profile.normal:null,criticalAttack:ctx.attack?profile.critical:null,kind,id,target:f.target,quality:Math.max(1,Math.min(1.2,quality)),applied:false};f.phase="casting";f.resolveAt=f.clock+A.castWindup;f.phaseUntil=f.clock+A.castDuration;f.log=c.gestureSkills[kind];return true;
}
function enemyTurn(f,delay=A.enemyDelay){f.phase="enemy";f.enemyActing=null;f.activeEnemyIndex=null;f.enemyCursor=0;f.nextEnemyAt=f.clock+delay;f.enemyOrder=f.enemies.map((e,i)=>i).filter(i=>f.enemies[i].hp>0);f.log="敵のターン"}
function switchActor(f,slot){
 if(!["player","awaitSwitch"].includes(f.phase)||slot===f.focus||!alive(f).some(v=>v.slot===slot))return false;
 f.focus=slot;f.stats.inputs++;f.log=C.characters[f.team[slot]].name+"を召喚。交代でターンを消費";enemyTurn(f,A.swapDelay);return true;
}
function potion(f,s,ctx){
 const id=f.team[f.focus];if(f.phase!=="player"||f.potionUsed||(s.potions||0)<=0||f.life[id]<=0||f.life[id]>=ctx.maxHp(id))return false;
 s.potions--;f.life[id]=Math.min(ctx.maxHp(id),f.life[id]+Math.ceil(ctx.maxHp(id)*.5));f.potionUsed=true;f.log="回復薬を使用。まだ技を描けます";return true;
}
function applyMove(f,ctx){
 const move=f.pending,c=C.characters[move.id],role=c.combatRole,id=move.id,profile=skillStats(c,ctx.attack(id),ctx.maxHp(id),ctx.criticalBonus||0,move.traits||{})[move.kind];
 if(move.critical===undefined){move.critical=move.kind!=='circle'&&(ctx.random||Math.random)()<profile.criticalChance;f.effect.critical=move.critical}
 let totalDamage=0,killed=false;
 const hit=(target,amount,secondary=false)=>{
  if(!target||target.hp<=0)return;const actual=Math.min(target.hp,amount);target.hp-=actual;totalDamage+=actual;if(target.hp<=0)killed=true;
  if(!secondary){target.breakMeter=Math.min(100,target.breakMeter+(role==='breaker'?45:25)+profile.breakBonus);if(target.breakMeter>=100&&target.broken===0&&target.hp>0){target.broken=2;f.stats.breaks++}}
  const prior=target.damage?.id===f.fxId?target.damage.amount:0;target.damage={id:f.fxId,amount:prior+actual,critical:move.critical,hits:secondary?1:profile.hits};
 };
 const shield=(member,amount)=>{f.shields[member]=Math.min(ctx.maxHp(member)*3,(f.shields[member]||0)+amount)};
 const heal=(member,amount)=>{f.life[member]=Math.min(ctx.maxHp(member),f.life[member]+amount)};
 if(move.kind==='circle'){
  shield(id,profile.shield);if(profile.heal)heal(id,profile.heal);
  for(const member of alive(f).filter(v=>v.id!==id)){if(profile.partyHeal)heal(member.id,Math.ceil(ctx.maxHp(member.id)*profile.partyHeal));if(profile.partyShield)shield(member.id,Math.ceil(ctx.maxHp(member.id)*profile.partyShield))}
  if(profile.wardHits){f.wards??={};f.wards[id]=profile.wardHits}
  if(profile.barrierCharge){f.barrierCharge??={};f.barrierCharge[id]=profile.barrierCharge}
 }else{
  const targets=move.kind==='slash'?[f.enemies[move.target]]:enemies(f),amount=move.critical?(move.criticalAttack??profile.critical):(move.normalAttack??profile.normal);
  for(const target of targets.filter(e=>e&&e.hp>0)){
   hit(target,amount);
   if(move.kind==='slash'&&profile.splash)for(const other of enemies(f).filter(e=>e!==target))hit(other,Math.round(amount*profile.splash),true);
   if(move.kind==='slash'&&profile.rebound&&target.hp<=0){f.effect.rebounds=[];for(const next of enemies(f).filter(e=>e!==target)){hit(next,Math.round(amount*profile.rebound),true);const trail={from:f.enemies.indexOf(target),to:f.enemies.indexOf(next)};f.effect.rebounds.push(trail);f.effect.rebound??=trail}}
  }
  if(move.critical)f.stats.criticalHits=(f.stats.criticalHits||0)+1;
  if(profile.heal)for(const member of alive(f))heal(member.id,profile.heal);
  if(profile.drain)heal(id,Math.ceil(totalDamage*profile.drain));
  if(profile.shield)shield(id,profile.shield);
 }
 if(move.followup)f.stats.chainSuccess=(f.stats.chainSuccess||0)+1;
 f.log=c.gestureSkills[move.kind];
 if(move.kind!=='ultimate')f.charges[id]=Math.min(100,(f.charges[id]||0)+(role==='ranger'?38:move.kind==='circle'?35:30)+profile.chargeBonus+(killed?profile.killCharge:0));
 for(const member of alive(f).filter(v=>v.id!==id))f.charges[member.id]=Math.min(100,(f.charges[member.id]||0)+(c.talent==='resonance'?16:8)+profile.reserveCharge);
 move.applied=true;sync(f);
}

function advance(f,now,ctx){
 if(f.gestureVersion!==A.version)hydrate(f,now);
 const dt=Math.min(250,Math.max(0,now-f.lastAt));f.lastAt=now;f.clock+=dt;
 if(["casting","enemy"].includes(f.phase))f.stats.elapsed+=dt;
 if(f.phase==="casting"){
  if(!f.pending.applied&&f.clock>=f.resolveAt)applyMove(f,ctx);
  if(f.clock>=f.phaseUntil){if(!enemies(f).length){f.phase="transition";return {cleared:true}}if(!f.pending.followup&&ctx.canChain?.(f.team[f.focus])){f.phase="chain";f.chainUntil=f.clock+1800;f.log="つなぎ魔法"}else enemyTurn(f)}
 }else if(f.phase==="chain"){if(f.clock>=f.chainUntil)enemyTurn(f);
 }else if(f.phase==="enemy"){
  if(!f.enemyActing&&f.clock>=f.nextEnemyAt){
   const index=f.enemyOrder[f.enemyCursor++],enemy=f.enemies[index];
   if(enemy&&enemy.hp>0){
    if(enemy.broken>0){enemy.broken--;f.log=enemy.name+"はブレイク中";if(enemy.broken===0)enemy.breakMeter=0;f.nextEnemyAt=f.clock+250;}
    else{
     const duration=root.GAME_ANIMATION_DURATIONS?.[enemy.art]||A.enemyAnimationMs;
     f.enemyAnimationSerial=(f.enemyAnimationSerial||0)+1;f.activeEnemyIndex=index;
     f.enemyActing={index,id:f.enemyAnimationSerial,impactAt:f.clock+Math.min(A.enemyImpactMs,duration*.6),endAt:f.clock+duration,applied:false};
    }
   }
   if(!f.enemyActing&&f.enemyCursor>=f.enemyOrder.length){f.phase="player";f.turnNumber++;f.potionUsed=false;f.activeEnemyIndex=null;}
  }
  const acting=f.enemyActing;
  if(acting&&!acting.applied&&f.clock>=acting.impactAt){
   const enemy=f.enemies[acting.index],id=f.team[f.focus],c=C.characters[id],strong=f.turnNumber%3===0;
   const factor=(strong?1.3:1)*(c.combatRole==="guardian"?.85:1)*(c.talent==="insight"?.9:1)*(c.talent==="tenacity"&&f.life[id]/ctx.maxHp(id)<=.3?.8:1)/(1+(f.resolve||0)*.1);
   const warded=(f.wards?.[id]||0)>0;if(warded)f.wards[id]--;
   const rawDamage=Math.max(1,Math.round(enemy.atk*factor*(warded?.5:1))),beforeShield=Math.max(0,f.shields[id]||0),blocked=Math.min(beforeShield,rawDamage),damage=rawDamage-blocked;
   f.shields[id]=Math.max(0,beforeShield-rawDamage);
   if(blocked>0&&f.barrierCharge?.[id])f.charges[id]=Math.min(100,(f.charges[id]||0)+Math.min(f.barrierCharge[id],Math.ceil(blocked*.15)));
   const actual=Math.min(f.life[id],damage);f.life[id]-=actual;f.stats.damageTaken+=actual;f.enemyFxId++;
   f.enemyEffect={id:f.enemyFxId,index:acting.index,actor:id,damage:actual,blocked,barrierBroken:beforeShield>0&&rawDamage>=beforeShield};
   acting.applied=true;f.log=enemy.name+"の攻撃";
   if(f.life[id]<=0){f.combo=0;acting.ko=true;if(!alive(f).length){f.defeated=true;f.phase="lost";return {defeated:true}}}
  }
  if(acting&&f.clock>=acting.endAt){
   const ko=acting.ko;f.enemyActing=null;f.activeEnemyIndex=null;
   if(ko){f.phase="awaitSwitch";f.log="交代";return {needsSwitch:true}}
   if(f.enemyCursor>=f.enemyOrder.length){f.phase="player";f.turnNumber++;f.potionUsed=false;f.log="自分のターン"}else f.nextEnemyAt=f.clock+A.enemyGap;
  }
 }
 return {};
}
function grade(f,maxHp){const score=100-(f.turnNumber-1)*2-f.stats.damageTaken/Math.max(1,maxHp)*20+f.stats.perfectDodges*1.5+f.stats.breaks*3;return score>=85?"S":score>=65?"A":score>=40?"B":"C"}
function phaseInfo(f){return {phase:f.phase,progress:f.phase==="casting"?Math.min(1,1-(f.phaseUntil-f.clock)/A.castDuration):0,weak:f.enemies[f.target]?.element||"flame"}}
root.MushroomCombat={traitIds,hasTrait,skillStats,roles,elements,alive,hydrate,beginRound,selectTarget,cast,switchActor,potion,advance,grade,phaseInfo};
if(typeof module==="object")module.exports=root.MushroomCombat;
})(globalThis);
