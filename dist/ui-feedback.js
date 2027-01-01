(function(root){
'use strict';
const doc=root.document,win=root.window||root;
let active=null,introTimer=null,serial=0;
const pointers=new Map(),pressed=new Set(),bursts=[];
function reduced(){return !!(win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||win.gameStats?.().effectsLite)}
function cancelStageIntro(){
 if(introTimer!==null)root.clearTimeout(introTimer);introTimer=null;
 active?.remove();active=null;if(doc?.body)delete doc.body.dataset.stageEntering;
}
function stageIntro(meta){
 win.MushroomAudio?.play("stage",{haptic:[15,30,20]});
 cancelStageIntro();if(!doc?.body)return null;
 const el=doc.createElement('div');if(!el?.style?.setProperty||typeof el.remove!=='function')return null;
 const lite=reduced(),duration=lite?420:1800,id=++serial;
 el.className='stage-entry stage-entry-'+meta.kind+(lite?' entry-lite':'');el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.style.setProperty('--entry-duration',duration+'ms');
 el.innerHTML='<div class="entry-shutter shutter-top"></div><div class="entry-shutter shutter-bottom"></div><div class="entry-art"></div><div class="entry-orbit"></div><div class="entry-copy"><small data-entry-kind></small><strong data-entry-number></strong><h3 data-entry-title></h3><div class="entry-cue"><b class="entry-ready">READY</b><b class="entry-start">START</b></div></div><div class="entry-line entry-line-one"></div><div class="entry-line entry-line-two"></div>';
 el.querySelector('[data-entry-kind]').textContent=meta.kind==='legend'?'LEGEND STAGE':meta.kind==='event'?'EVENT STAGE':meta.practice?'TRAINING':'STAGE';
 el.querySelector('[data-entry-number]').textContent=meta.number||meta.title;
 el.querySelector('[data-entry-title]').textContent=meta.kind==='story'?meta.title:'';
 if(meta.art)el.querySelector('.entry-art').style.backgroundImage='url("'+meta.art+'")';
 active=el;doc.body.dataset.stageEntering='yes';doc.body.append(el);
 introTimer=root.setTimeout(()=>{if(serial===id)cancelStageIntro()},duration);return id;
}
function releaseButtons(){for(const button of pressed)button.classList?.remove('ui-pressed');pressed.clear()}
function tapAt(x,y,target){
 if(!doc?.body||!Number.isFinite(x)||!Number.isFinite(y))return;
 const el=doc.createElement('div');if(!el?.style||typeof el.remove!=='function')return;
 const lite=reduced();el.className='tap-burst'+(lite?' tap-lite':'');el.setAttribute('aria-hidden','true');el.style.left=x+'px';el.style.top=y+'px';
 el.innerHTML='<i class="tap-ring"></i><i class="tap-core"></i>'+(lite?'':Array.from({length:4},(_,i)=>'<i class="tap-spark" style="--tap-angle:'+(45+i*90)+'deg"></i>').join(''));
 const host=target?.closest?.('dialog[open]')||doc.querySelector?.('dialog[open]')||doc.body;host.append(el);bursts.push(el);if(bursts.length>6)bursts.shift().remove();
 root.setTimeout(()=>{el.remove();const at=bursts.indexOf(el);if(at>=0)bursts.splice(at,1)},lite?220:600);
}
let materialBanner=null,materialTimer=null,materialExitTimer=null,materialDismissed=null,materialLeaving=null;
const coinBursts=[];
function dismissMaterialNotice(){
 if(materialTimer!==null)root.clearTimeout(materialTimer);if(materialExitTimer!==null)root.clearTimeout(materialExitTimer);materialTimer=materialExitTimer=null;
 materialLeaving?.remove();materialLeaving=null;
 const el=materialBanner;materialBanner=null;if(!el)return;
 materialDismissed?.();materialDismissed=null;el.dataset.state='leaving';materialLeaving=el;
 materialExitTimer=root.setTimeout(()=>{el.remove();if(materialLeaving===el)materialLeaving=null;materialExitTimer=null},360);
}
function materialNotice(meta,onBuy,onDismiss){
 if(!doc?.body)return null;
 if(materialTimer!==null)root.clearTimeout(materialTimer);if(materialExitTimer!==null)root.clearTimeout(materialExitTimer);materialBanner?.remove();materialLeaving?.remove();materialLeaving=null;materialTimer=materialExitTimer=null;
 const el=doc.createElement('aside');el.className='material-notice';el.dataset.state='visible';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<img class="material-notice-icon" src="art/gem.svg" alt="強化素材"><div class="material-notice-copy"><small>素材補充</small><b data-material-name></b><span>強化素材 <strong data-material-count></strong></span><span class="material-notice-price"><img src="art/ui/coins.png" alt="コイン"><strong data-material-price></strong></span></div><button class="material-notice-buy" data-material-buy>買う</button><button class="material-notice-close" data-material-close aria-label="閉じる">×</button>';
 el.querySelector('[data-material-name]').textContent=meta.name;el.querySelector('[data-material-count]').textContent='×'+meta.amount.toLocaleString();el.querySelector('[data-material-price]').textContent=meta.price.toLocaleString();
 const button=el.querySelector('[data-material-buy]');button.disabled=!meta.canBuy;if(!meta.canBuy)button.textContent='残高不足';
 button.onclick=()=>{if(button.disabled||materialBanner!==el)return;button.disabled=true;onBuy?.(button)};
 el.querySelector('[data-material-close]').onclick=dismissMaterialNotice;materialBanner=el;materialDismissed=onDismiss;doc.body.append(el);materialTimer=root.setTimeout(dismissMaterialNotice,8000);return el;
}
function coinSpend(point){
 win.MushroomAudio?.play("coins",{haptic:12});
 if(!doc?.body||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
 const lite=reduced(),el=doc.createElement('div');el.className='coin-spend'+(lite?' coin-spend-lite':'');el.setAttribute('aria-hidden','true');el.style.left=point.x+'px';el.style.top=point.y+'px';
 el.innerHTML=Array.from({length:lite?4:12},(_,i)=>'<img src="art/ui/coins.png" alt="" style="--coin-x:'+((i%2?1:-1)*(25+Math.random()*100))+'px;--coin-rise:'+(-35-Math.random()*75)+'px;--coin-fall:'+(40+Math.random()*60)+'px;--coin-spin:'+((i%2?1:-1)*(90+Math.random()*240))+'deg;--coin-delay:'+(i*12)+'ms">').join('');
 doc.body.append(el);coinBursts.push(el);if(coinBursts.length>3)coinBursts.shift().remove();root.setTimeout(()=>{el.remove();const i=coinBursts.indexOf(el);if(i>=0)coinBursts.splice(i,1)},1200);return el;
}

if(doc){
 const preventSelection=event=>{if(!event.target?.closest?.('input,textarea,[contenteditable="true"]'))event.preventDefault()};
 for(const type of ['selectstart','dragstart','contextmenu'])doc.addEventListener(type,preventSelection);
 doc.addEventListener('pointerdown',event=>{
  if(event.button>0)return;const button=event.target?.closest?.('button');if(button&&!button.disabled){button.classList.add('ui-pressed');pressed.add(button)}
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,time:Date.now(),moved:false});if(pointers.size>10)pointers.delete(pointers.keys().next().value);
 },{passive:true});
 doc.addEventListener('pointermove',event=>{const p=pointers.get(event.pointerId);if(p&&Math.hypot(event.clientX-p.x,event.clientY-p.y)>12){p.moved=true;releaseButtons()}},{passive:true});
 doc.addEventListener('pointerup',event=>{const p=pointers.get(event.pointerId);pointers.delete(event.pointerId);releaseButtons();if(p&&!p.moved&&Date.now()-p.time<450)tapAt(event.clientX,event.clientY,event.target)},{passive:true});
 doc.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);releaseButtons()},{passive:true});
 doc.addEventListener('keydown',event=>{if(!['Enter',' '].includes(event.key)||event.repeat)return;const b=event.target?.closest?.('button');if(b&&!b.disabled){b.classList.add('ui-pressed');pressed.add(b)}});
 doc.addEventListener('keyup',releaseButtons);
 win.addEventListener?.('blur',()=>{pointers.clear();releaseButtons()});
}
const api={materialNotice,dismissMaterialNotice,coinSpend,stageIntro,cancelStageIntro,tapAt,reduced,get busy(){return !!active}};
root.MushroomUI=api;win.MushroomUI=api;if(typeof module==='object')module.exports=api;
})(globalThis);
