(function(root){'use strict';
const defaults={unlockMs:600000,staggerMs:6000,durationMs:300000,count:8};
function normalizeSession(saved={},settings=defaults){if(!saved||typeof saved!=='object')saved={};return {activeMs:Math.min(settings.unlockMs,Math.max(0,Number(saved.activeMs)||0)),fired:saved.fired===true,megaStart:Number.isFinite(saved.megaStart)?saved.megaStart:0};}
function advancePlay(session,elapsed,now,active,settings=defaults){
 if(!active||session.fired)return false;session.activeMs=Math.min(settings.unlockMs,session.activeMs+Math.min(2000,Math.max(0,elapsed)));
 if(session.activeMs<settings.unlockMs)return false;session.fired=true;session.megaStart=now;return true;
}
const visuals={research:['#65edd3','upgrade'],star:['#ffe175','mutation-star'],magma:['#ff7440','mutation-magma'],space:['#b994ff','mutation-space'],luck2:['#a6fa72','luck'],luck4:['#a6fa72','luck'],luck8:['#c8ff8b','luck'],rewards:['#ffdb67','coins'],rewards3:['#ffb951','coins'],refund:['#ffc868','ticket'],spore:['#bcb0ff','exchange'],goldmissions:['#ffe793','exchange'],legendary:['#ffcd67','summon'],herbmarket:['#86efb2','potion'],smithfestival:['#ffb46c','upgrade'],jobrush:['#99edd2','job'],trainingfestival:['#ffdb7b','player-level'],guardiansblessing:['#84ddff','team'],precisionfestival:['#e8b2ff','team'],mutationfossil:['#e7acff','mutation-fossil'],packfestival:['#f6c36f','shop']};
function visual(event){if(event.icon&&event.color)return {color:event.color,icon:event.icon};if(event.id==='luck4')return {color:'#e2e9f1',icon:'art/ui/luck-4.webp'};if(event.id==='luck8')return {color:'#ffcc54',icon:'art/ui/luck-8.webp'};const extra=globalThis.MushroomExpansion?.get(event.id);if(extra)return {color:extra.color,icon:extra.icon};if(event.id==='luckyday')return {color:'#d39aff',icon:'art/lucky/secret.webp'};if(event.id==='luckyblocks')return {color:'#91ddff',icon:'art/lucky/rare.webp'};const [color,icon]=visuals[event.id]||['#9bd9ff','events'];return {color,icon:'art/ui/'+icon+'.png'};}
const families={orange:'royal',strawberry:'royal',candy:'rainbow',rainbowdragon:'rainbow',research:'alchemy',star:'starfall',magma:'lava',space:'galaxy',luck2:'luck',luck4:'luck',luck8:'luck',rewards:'coinfall',rewards3:'coinfall',refund:'ticketfall',spore:'spore',goldmissions:'goldseals',legendary:'royal',herbmarket:'leaves',smithfestival:'forge',jobrush:'gears',trainingfestival:'xp',guardiansblessing:'shields',precisionfestival:'reticles',mutationfossil:'crystals',luckyblocks:'blocks',packfestival:'gifts',luckyday:'rainbow'};
const imageFamilies=new Set(['coinfall','ticketfall','goldseals','forge','xp','blocks','royal','luck']);
const eventDetails={
 orange:{palette:['#ff893a','#ffc357','#fff3a3'],kind:'ember',path:'M95 40Q35 22 24 91Q13 151 83 173Q155 195 178 122Q191 54 105 40M98 40Q96 12 138 18Q131 43 98 40M88 63L80 145M48 108H142'},
 strawberry:{palette:['#ff547d','#ffc559','#92e886'],kind:'ribbon',path:'M30 75H170V174H30ZM100 75V174M20 55H180V80H20ZM98 55Q40 67 46 30Q65 5 98 55Q142 5 155 30Q160 62 98 55'},
 candy:{palette:['#ff84bf','#ffe79d','#a9ffed'],kind:'ribbon',path:'M22 80L55 96M145 96L178 80M22 120L55 104M145 104L178 120M55 100A45 34 0 1 0 145 100A45 34 0 1 0 55 100M82 82L115 119M100 74L136 112'},
 rainbowdragon:{palette:['#ffbc62','#a5edff','#ffadf8'],kind:'star',path:'M26 145Q75 50 100 115Q130 172 172 81L160 60 188 50 170 28 145 39 133 24 129 59Q111 89 78 74L51 45 51 96Z'},

 research:{palette:['#62ffd1','#65dfff','#dfffaa'],kind:'bubble',path:'M50 20C150 30 50 70 150 90S50 150 150 180M150 20C50 30 150 70 50 90S150 150 50 180M60 40H140M65 80H135M65 120H135M60 160H140'},
 star:{palette:['#ffe87e','#ffbe56','#fff6b0'],kind:'star',path:'M20 150L65 110 110 130 150 65 180 20M65 92V128M47 110H83M150 45V85M130 65H170'},
 magma:{palette:['#ff4c1a','#ffab35','#ffd166'],kind:'ember',path:'M30 10C80 55 5 70 55 110S35 160 65 190M95 0C50 50 145 70 90 120S120 170 110 200M165 5C115 50 200 85 155 120S185 170 160 195'},
 space:{palette:['#b181ff','#6dcfff','#eca6ff'],kind:'star',path:'M100 25A75 75 0 1 0 100 175A75 75 0 1 0 100 25M20 145Q100 10 180 55Q100 190 20 145M92 92H108M100 84V116'},
 luck2:{palette:['#a5ff6b','#63e9a5','#edff9a'],kind:'diamond',path:'M100 95C25 0 0 120 95 100C0 180 120 210 100 105C175 210 220 70 105 100C220 25 95 0 100 95M100 105L135 185'},
 luck4:{palette:['#65ffd4','#c8ff75','#f6ed85'],kind:'diamond',path:'M100 15L185 100 100 185 15 100ZM100 45L155 100 100 155 45 100ZM100 15V55M185 100H145M100 185V145M15 100H55'},
 luck8:{palette:['#f8ff86','#8df5ff','#e4b2ff'],kind:'star',path:'M70 20H130L180 70V130L130 180H70L20 130V70ZM100 0V55M170 30L135 65M200 100H145M170 170L135 135M100 200V145M30 170L65 135M0 100H55M30 30L65 65'},
 rewards:{palette:['#ffd267','#ffec9f','#f6b941'],kind:'coin',path:'M70 40A45 65 0 1 0 70 170A45 65 0 1 0 70 40M130 20A45 65 0 1 0 130 150A45 65 0 1 0 130 20M60 80L80 100 60 120M120 60L140 80 120 100'},
 rewards3:{palette:['#ff9d4d','#ffda67','#fff1b1'],kind:'coin',path:'M30 160V85H70V160M80 160V55H120V160M130 160V25H170V160M20 180H180M35 55L65 25M85 30L105 10M145 10L175 0'},
 refund:{palette:['#ffcc65','#8fe7ff','#ff9d8e'],kind:'ticket',path:'M25 60H160L135 35M160 60L135 85M175 140H40L65 115M40 140L65 165M65 85H135V115H65Z'},
 spore:{palette:['#cda3ff','#9fffe4','#f0c5ff'],kind:'bubble',path:'M25 100Q35 10 100 25Q165 10 175 100ZM85 100V160Q50 165 25 190M115 100V160Q150 165 175 190M100 140V195M60 65H65M130 65H135'},
 goldmissions:{palette:['#ffeaa0','#ffca47','#fff8d5'],kind:'seal',path:'M45 20H155V165H45ZM65 50H135M65 75H135M65 100H100M100 110L110 135 140 135 117 151 125 180 100 163 75 180 83 151 60 135 90 135Z'},
 legendary:{palette:['#ffe98b','#ffbf43','#fff4ca'],kind:'star',path:'M25 65L65 100 100 25 135 100 175 65 150 160H50ZM50 180H150M100 45V135M40 30L25 15M160 30L175 15'},
 herbmarket:{palette:['#b7ff95','#58ed9d','#fff0b3'],kind:'leaf',path:'M100 185V50M100 115Q15 100 25 30Q95 35 100 115M100 145Q185 125 175 65Q110 75 100 145M100 70Q65 20 100 10Q135 20 100 70'},
 smithfestival:{palette:['#ffad52','#ffe8a3','#ff744b'],kind:'ember',path:'M40 30L105 5 160 60 130 90 65 45 30 80 10 60ZM105 65L175 175 150 195 80 85M40 140L20 160M65 165V195M20 115H0'},
 jobrush:{palette:['#72f3d4','#ffe396','#93d6ff'],kind:'diamond',path:'M80 15H120L125 45 150 30 175 55 155 80 185 85V120L155 125 175 150 150 175 125 155 120 185H80L75 155 50 175 25 150 45 125 15 120V85L45 80 25 55 50 30 75 45ZM100 65A35 35 0 1 0 100 135A35 35 0 1 0 100 65'},
 trainingfestival:{palette:['#ffdf7d','#fff5bf','#b9f4ff'],kind:'arrow',path:'M25 175V90H5L45 30 85 90H65V175ZM115 150V65H95L140 5 185 65H165V150M90 190H180'},
 guardiansblessing:{palette:['#89e4ff','#b8f6ff','#729fff'],kind:'hex',path:'M100 10L175 45V105Q160 165 100 190Q40 165 25 105V45ZM100 35L150 60V105Q140 145 100 165Q60 145 50 105V60ZM100 65V130M70 95H130'},
 precisionfestival:{palette:['#e7b4ff','#a6d8ff','#ffcff2'],kind:'cross',path:'M100 30A70 70 0 1 0 100 170A70 70 0 1 0 100 30M100 0V65M100 135V200M0 100H65M135 100H200M75 100H125M100 75V125'},
 mutationfossil:{palette:['#d8aaff','#96d3ff','#ffb9ee'],kind:'shard',path:'M100 10L170 65 145 170H55L30 65ZM30 65H170M100 10L75 65 100 170 125 65ZM15 100L5 120M185 100L195 120'},
 luckyblocks:{palette:['#8fe4ff','#c59cff','#ffe28e'],kind:'square',path:'M35 45L100 10 165 45V150L100 190 35 150ZM35 45L100 85 165 45M100 85V190M80 45Q80 20 105 30Q135 50 100 65V80M98 95H102'},
 packfestival:{palette:['#efb5ff','#ffda79','#9aeaff'],kind:'ribbon',path:'M30 65H170V180H30ZM100 65V180M30 105H170M100 65Q10 70 40 20Q75 0 100 65Q190 70 160 20Q125 0 100 65'},
 luckyday:{palette:['#ffb1d1','#ffe89f','#99ffe0','#aab5ff'],kind:'star',path:'M10 160A90 130 0 0 1 190 160M30 160A70 110 0 0 1 170 160M50 160A50 90 0 0 1 150 160M70 160A30 70 0 0 1 130 160'}
};
function recipe(event){const extra=globalThis.MushroomExpansion?.get(event.id),family=extra?.family||families[event.id]||'aurora',detail=extra||eventDetails[event.id]||{palette:[visual(event).color],kind:'bubble',path:'M100 20A80 80 0 1 0 100 180A80 80 0 1 0 100 20'};return {...visual(event),...detail,family,image:imageFamilies.has(family),pop:imageFamilies.has(family)||['spore','galaxy','gears','shields','reticles','crystals','gifts','rainbow'].includes(family),power:Number(event.luck)||({rewards:2,rewards3:3,luckyday:8}[event.id]||1)};}
function effectPlan(events,isLite=false,mega=false){
 const active=events.slice(0,8);if(isLite||!active.length)return {icons:0,lights:0,themes:[]};
 return {icons:mega?5:3,lights:mega?48:24+active.length*2,themes:active.map(event=>{
  const theme=recipe(event);
  return {...theme,id:event.id,count:theme.image?1:event.id==='magma'?4:2};
 })};
}
function popPlacement(random=Math.random){const r=()=>Math.max(0,Math.min(.999999,Number(random())||0)),lane=r();return {x:lane<.5?1+r()*6:86+r()*10,y:8+r()*78,tilt:-12+r()*24,duration:3+r()*2.5,delay:.2+r()*2.2};}
function popStyle(random=Math.random){const p=popPlacement(random);return '--pop-x:'+p.x.toFixed(2)+'%;--pop-y:'+p.y.toFixed(2)+'%;--pop-tilt:'+p.tilt.toFixed(2)+'deg;--pop-duration:'+p.duration.toFixed(2)+'s;--pop-delay:'+p.delay.toFixed(2)+'s;';}
function relocateIcon(element,random=Math.random){const p=popPlacement(random);element.style.setProperty('--pop-x',p.x.toFixed(2)+'%');element.style.setProperty('--pop-y',p.y.toFixed(2)+'%');element.style.setProperty('--pop-tilt',p.tilt.toFixed(2)+'deg');return p;}
function specialMarkup(themes){return themes.map((theme,g)=>'<div class="event-special-effect fx-'+theme.family+'" data-power="'+theme.power+'" style="--theme-color:'+theme.color+';--motif-y:'+(10+(g%4)*18)+'%;--motif-delay:'+(-g*.77)+'s">'+[0,1].map(side=>'<svg class="event-signature signature-'+side+'" viewBox="0 0 200 200" aria-hidden="true"><path d="'+theme.path+'"/></svg>').join('')+Array.from({length:theme.count},(_,i)=>'<i class="event-shape"'+(theme.pop?' data-pop="true"':'')+' style="'+(theme.pop?popStyle():'')+'--x:'+((i*37+g*19+3)%100)+'%;--y:'+((i*23+g*17)%90)+'%;--size:'+(42+(i*17%64))+'px;--delay:-'+(i*.79%12)+'s;--duration:'+(6+i%6)+'s;--drift:'+((i%2?1:-1)*(30+i*9))+'px;--turn:'+(i%2?145:-145)+'deg">'+(theme.image?'<img src="'+theme.icon+'" alt="" draggable="false">':'')+'</i>').join('')+'</div>').join('');}
if(typeof module==='object')module.exports={normalizeSession,advancePlay,visual,recipe,effectPlan,specialMarkup,popPlacement,relocateIcon};
const doc=root.document,E=root.MushroomEvents;if(!doc||!E)return;
const settings=root.MUSHROOM_CONFIG.megaEvents,storeKey='mushroom-mega-session-v1';let saved;
try{saved=JSON.parse(root.sessionStorage?.getItem(storeKey)||'{}')}catch(_){saved={}}
const session=normalizeSession(saved,settings);let lastTick=Date.now(),lastInput=0,lastPersist=Date.now(),lastWritten='',primed=false,signature='',known=new Set(),queue=[],flashTimer=null,lastFlash=-Infinity,megaAnnounced=false;
if(session.fired&&session.megaStart)E.startMega(session.megaStart,Date.now());
const layer=doc.createElement('div');layer.id='event-atmosphere';layer.setAttribute('aria-hidden','true');layer.hidden=true;doc.body.append(layer);
layer.addEventListener?.('animationiteration',event=>{if(event.animationName==='event-icon-pop'&&event.target.matches?.('.event-floating-icon,.event-shape[data-pop="true"]'))relocateIcon(event.target)});
const arrivals=doc.createElement('div');arrivals.id='event-arrivals';arrivals.setAttribute('aria-hidden','true');doc.body.append(arrivals);
function ready(){return root.assetsReady!==false&&!doc.body.classList.contains('is-loading')}
function lite(){try{return !!root.gameStats?.().effectsLite||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches}catch(_){return true}}
function persist(){lastPersist=Date.now();const data=JSON.stringify(session);if(data===lastWritten)return;try{root.sessionStorage?.setItem(storeKey,data);lastWritten=data;}catch(_){}lastPersist=Date.now();}
function paint(events,isLite,mega){
 const first=visual(events[0]||{}),last=visual(events.at(-1)||{});layer.style.setProperty('--event-a',first.color);layer.style.setProperty('--event-b',last.color);layer.dataset.lite=String(isLite);layer.dataset.mega=String(mega);
 const plan=effectPlan(events,isLite,mega);
 layer.innerHTML='<div class="event-rim-glow"></div><div class="event-grand-rays"></div><div class="event-play-effects">'+specialMarkup(plan.themes)+Array.from({length:plan.icons},(_,i)=>{const v=visual(events[i%events.length]);return '<img class="event-floating-icon" src="'+v.icon+'" alt="" draggable="false" style="'+popStyle()+'--left:'+(i%2?80+(i*7%11):3+(i*7%11))+'%;--size:'+((mega?80:68)+i%4*8)+'px;--delay:-'+(i*1.7%12)+'s;--duration:'+(12+i%5)+'s;--drift:'+(i%2?12:-12)+'px;--turn:'+(i%2?24:-24)+'deg;--glow:'+v.color+'">'}).join('')+'</div><div class="event-fullscreen-lights">'+Array.from({length:plan.lights},(_,i)=>{const theme=plan.themes[i%plan.themes.length],color=theme.palette[Math.floor(i/events.length)%theme.palette.length];return '<i class="event-light-mote" data-kind="'+theme.kind+'" style="--left:'+((i*37+5)%100)+'%;--mote-color:'+color+';--mote-size:'+(5+i%5*2)+'px;--delay:-'+(i*.73%10)+'s;--duration:'+(8+i%7)+'s;--drift:'+((i%2?1:-1)*60)+'px"></i>'}).join('')+'</div>';
}

function clearArrivals(){queue=[];if(flashTimer!==null)root.clearTimeout(flashTimer);flashTimer=null;arrivals.innerHTML='';}
function announce(event){
 const isLite=lite(),v=visual(event),mega=event.mega&&!megaAnnounced;if(event.mega)megaAnnounced=true;
 arrivals.style.setProperty('--arrival-color',v.color);arrivals.dataset.lite=String(isLite);
 const banner=doc.createElement('div');banner.className='event-arrival';const icon=doc.createElement('img');icon.src=v.icon;icon.alt='';const copy=doc.createElement('div'),title=doc.createElement('small'),name=doc.createElement('strong');title.textContent=mega?'MEGA EVENT · 特大イベント':'EVENT START';name.textContent=event.name;copy.append(title,name);banner.append(icon,copy);arrivals.append(banner);
 if(!isLite){const flash=doc.createElement('div');flash.className='event-white-burst';arrivals.append(flash);root.setTimeout(()=>flash.remove(),2800)}
 root.MushroomAudio?.play(mega?'stage':event.id==='magma'?'break':event.luck?'coins':'magic',{volume:mega?.45:.23,haptic:mega?12:0});root.setTimeout(()=>banner.remove(),4000);
}
function pump(){
 flashTimer=null;if(doc.hidden||!ready()){clearArrivals();return}
 const current=new Set(E.current().map(e=>e.key));queue=queue.filter(e=>e.end>Date.now()&&current.has(e.key));if(!queue.length)return;
 const wait=Math.max(0,6000-(Date.now()-lastFlash));if(wait){flashTimer=root.setTimeout(pump,wait);return}
 const event=queue.shift();lastFlash=Date.now();announce(event);if(queue.length)flashTimer=root.setTimeout(pump,6000);
}
function measureOverlay(){
 const measure=selector=>Math.max(0,doc.querySelector?.(selector)?.getBoundingClientRect?.().height||0);
 layer.style.setProperty('--event-ui-top',(measure('.top')+measure('.player-hud'))+'px');
 layer.style.setProperty('--event-ui-bottom',measure('.dock')+'px');
}
function refresh(rebase=false){
 if(doc.hidden||!ready()){layer.hidden=true;return}
 if(rebase||!primed||!root.ResizeObserver)measureOverlay();
 const now=Date.now(),events=E.current(now),keys=new Set(events.map(e=>e.key)),isLite=lite(),mega=E.megaStatus(now).active;
 if(!rebase)for(const e of events)if(!known.has(e.key)&&e.start>=now-15000&&!queue.some(v=>v.key===e.key))queue.push(e);
 root.MushroomAudio?.setEventContext?.(events);
 primed=true;known=keys;queue=queue.slice(-12);layer.hidden=!events.length;
 const next=events.map(e=>e.key).join('|')+'|'+isLite+'|'+mega;if(next!==signature){signature=next;paint(events,isLite,mega)}
 if(queue.length&&flashTimer===null)pump();
}
function tick(){
 const now=Date.now(),elapsed=now-lastTick;lastTick=now;const active=!doc.hidden&&ready()&&now-lastInput>=0&&now-lastInput<=60000;
 if(advancePlay(session,elapsed,now,active,settings)){E.startMega(now);persist();root.dispatchEvent(new Event('gamechange'));}
 if(now-lastPersist>=15000)persist();refresh();
}
function input(){lastInput=Date.now()}
for(const name of ['pointerdown','pointermove','keydown','wheel'])doc.addEventListener(name,input,{passive:true});
doc.addEventListener('visibilitychange',()=>{lastTick=Date.now();persist();clearArrivals();if(doc.hidden)layer.hidden=true;else refresh(true)});
root.addEventListener('gamechange',()=>refresh());root.addEventListener('pagehide',persist);root.addEventListener('pageshow',()=>{lastTick=Date.now();refresh(true)});
root.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',()=>{clearArrivals();refresh(true)});
if(root.ResizeObserver){
 const observer=new root.ResizeObserver(measureOverlay);
 for(const selector of ['.top','.player-hud','.dock']){
  const el=doc.querySelector(selector);if(el)observer.observe(el);
 }
}
root.MushroomEventFX={refresh,session:()=>({...session})};root.setInterval(tick,1000);refresh(true);
})(typeof window!=='undefined'?window:globalThis);
