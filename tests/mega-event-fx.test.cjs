const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),L=require('../dist/lucky-system.js'),F=require('../dist/event-fx.js');
test('ten active minutes unlock one mega session; hidden/loading/idle periods do not advance and reload retains the session',()=>{
 const s=F.normalizeSession();let fired=0;for(let i=1;i<=599;i++)fired+=Number(F.advancePlay(s,1000,i*1000,true));assert.equal(fired,0);for(let i=0;i<60;i++)assert.equal(F.advancePlay(s,1000,600000+i*1000,false),false);assert.equal(s.activeMs,599000);assert.equal(F.advancePlay(s,1000,661000,true),true);assert.equal(s.megaStart,661000);assert.equal(s.fired,true);for(let i=0;i<100;i++)assert.equal(F.advancePlay(s,1000,662000+i*1000,true),false);const loaded=F.normalizeSession(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded,s);assert.equal(F.advancePlay(loaded,1000,800000,true),false);assert.equal(F.normalizeSession(null).activeMs,0);const gap=F.normalizeSession();F.advancePlay(gap,3600000,3600000,true);assert.equal(gap.activeMs,2000);
});
function browser(lite=false){
 let now=1000000,id=0;const timers=new Map(),docEvents={},winEvents={},sounds=[],store=new Map();
 class Clock extends Date{static now(){return now}}
 function element(){return {children:[],dataset:{},listeners:{},addEventListener(name,fn){this.listeners[name]=fn},style:{setProperty(key,value){this[key]=value}},classList:{contains:()=>false},setAttribute(){},append(...items){for(const item of items){item.parent=this;this.children.push(item)}},remove(){if(this.parent)this.parent.children=this.parent.children.filter(v=>v!==this)},set innerHTML(v){this.markup=v;this.children=[]},get innerHTML(){return this.markup||''}}}
 const body=element(),document={body,hidden:false,querySelector:selector=>({getBoundingClientRect:()=>({height:selector==='.top'?90:selector==='.player-hud'?30:70})}),createElement:element,addEventListener:(name,fn)=>docEvents[name]=fn};let events=[{id:'research',name:'研究',start:0,end:3000000,key:'old'}];
 const window={document,ResizeObserver:class{constructor(fn){docEvents.resize=fn}observe(){}},assetsReady:true,MUSHROOM_CONFIG:{megaEvents:C.megaEvents},MushroomEvents:{current:()=>events,megaStatus:()=>({active:false}),startMega:()=>{}},MushroomAudio:{play:cue=>sounds.push({cue,now})},gameStats:()=>({effectsLite:lite}),sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},matchMedia:()=>({matches:lite,addEventListener(){}}),addEventListener:(name,fn)=>winEvents[name]=fn,dispatchEvent:e=>winEvents[e.type]?.(),setTimeout(fn,ms){const n=++id;timers.set(n,{fn,at:now+ms});return n},clearTimeout:n=>timers.delete(n),setInterval(fn,ms){const n=++id;timers.set(n,{fn,at:now+ms,repeat:ms});return n}};
 vm.runInNewContext(fs.readFileSync('dist/event-fx.js','utf8'),{window,Date:Clock,Event:class{constructor(type){this.type=type}}});
 return {window,document,body,sounds,docEvents,events:items=>events=items,time:()=>now,advance(ms){const end=now+ms;let guard=0;while(++guard<10000){const next=[...timers].filter(([i,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);if(next[1].repeat)timers.set(next[0],{...next[1],at:now+next[1].repeat});next[1].fn()}now=end}};
}
test('arrival flashes are separated by six seconds; reduced effects suppress white flashes; returning from a hidden page does not replay old arrivals',()=>{
 for(const lite of [false,true]){const h=browser(lite),now=h.time();h.events(['star','magma','space'].map(id=>({id,name:id,start:now,end:now+300000,key:'new-'+id})));h.window.MushroomEventFX.refresh();assert.equal(h.sounds.length,1);const atmosphere=h.body.children.find(e=>e.id==='event-atmosphere');assert.equal(atmosphere.style['--event-ui-top'],'120px');assert.equal(atmosphere.style['--event-ui-bottom'],'70px');const arrivals=h.body.children.find(e=>e.id==='event-arrivals');assert.equal(arrivals.children.filter(e=>e.className==='event-white-burst').length,lite?0:1);h.advance(2200);assert.equal(arrivals.children.filter(e=>e.className==='event-white-burst').length,lite?0:1);h.advance(700);assert.equal(arrivals.children.filter(e=>e.className==='event-white-burst').length,0);h.advance(3099);assert.equal(h.sounds.length,1);h.advance(1);assert.equal(h.sounds.length,2);h.advance(6000);assert.equal(h.sounds.length,3);assert.ok(h.sounds.every((s,i)=>!i||s.now-h.sounds[i-1].now>=6000));h.document.hidden=true;h.docEvents.visibilitychange();h.advance(30000);h.document.hidden=false;h.docEvents.visibilitychange();assert.equal(h.sounds.length,3);}
});
test('decorations use supplied local icons without covering input targets',()=>{
 for(const e of C.liveEvents){assert.ok(fs.existsSync('dist/'+F.visual(e).icon))}assert.ok(fs.existsSync('dist/'+F.visual({id:'luckyday'}).icon));const css=fs.readFileSync('dist/event-fx.css','utf8');assert.match(css,/pointer-events:none!important/);assert.match(css,/prefers-reduced-motion/);
});
test('mega events start six seconds apart, reach eight active types, apply real game effects and end without changing ordinary limits',()=>{
 let start=Date.parse('2027-03-01T12:00:00+09:00');while(L.luckyDay(start))start+=86400000;
 const wave=E.startMega(start);assert.equal(wave.events.length,8);assert.equal(new Set(wave.events.map(e=>e.id)).size,8);assert.equal(E.eventLimit(start),8);
 for(let i=0;i<8;i++){const e=wave.events[i];assert.equal(e.start,start+i*6000);assert.equal(e.end-e.start,300000);assert.equal(E.current(e.start-1).some(a=>a.key===e.key),false);assert.ok(E.current(e.start).some(a=>a.key===e.key));assert.equal(E.has(e.id,e.start),true);assert.equal(E.current(e.end).some(a=>a.key===e.key),false);}
 assert.equal(E.nextEvent(start+1).time,start+6000);assert.equal(E.current(start+42000).length,8);assert.equal(new Set(E.current(start+42000).map(e=>e.id)).size,8);assert.equal(E.megaStatus(wave.end).active,false);assert.equal(E.eventLimit(wave.end),6);assert.equal(E.current(wave.end).length,6);assert.equal(E.startMega(start,wave.end),null);
});

test('the browser clock counts only visible, ready interaction time and never treats loading or background time as play',()=>{
 const h=browser();h.advance(30000);assert.equal(h.window.MushroomEventFX.session().activeMs,0);h.docEvents.pointerdown();h.advance(30000);assert.equal(h.window.MushroomEventFX.session().activeMs,30000);h.document.hidden=true;h.docEvents.visibilitychange();h.advance(60000);assert.equal(h.window.MushroomEventFX.session().activeMs,30000);h.document.hidden=false;h.docEvents.visibilitychange();h.advance(61000);assert.equal(h.window.MushroomEventFX.session().activeMs,30000);h.window.assetsReady=false;h.docEvents.pointerdown();h.advance(30000);assert.equal(h.window.MushroomEventFX.session().activeMs,30000);h.window.assetsReady=true;for(let i=0;i<19;i++){h.docEvents.pointerdown();h.advance(30000)}assert.equal(h.window.MushroomEventFX.session().activeMs,600000);assert.equal(h.window.MushroomEventFX.session().fired,true);const at=h.window.MushroomEventFX.session().megaStart;h.docEvents.pointerdown();h.advance(60000);assert.equal(h.window.MushroomEventFX.session().megaStart,at);
});
test('lucky day counts toward the eight-event ceiling and a saved mega start reconstructs the same staggered schedule',()=>{
 let start=Date.parse('2027-04-01T12:00:00+09:00');while(!L.luckyDay(start))start+=86400000;const wave=E.startMega(start);const list=E.current(start+42000);assert.equal(list.length,8);assert.equal(list.filter(e=>e.id==='luckyday').length,1);assert.equal(new Set(list.map(e=>e.id)).size,8);assert.equal(E.startMega(start+1000).start,start);
 const ctx={};vm.createContext(ctx);for(const f of ['config.js','live-events.js','lucky-system.js','event-expansion.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),ctx);const loaded=ctx.MushroomEvents.startMega(start,start+20000);assert.deepEqual(Array.from(loaded.events,e=>e.key),wave.events.map(e=>e.key));assert.equal(ctx.MushroomEvents.current(start+42000).length,8);
});
test('every event has a themed effect; fine lights increase while foreground icons remain sparse while the total remains bounded and lightweight is respected',()=>{
 const css=fs.readFileSync('dist/event-fx.css','utf8'),events=[...C.liveEvents,{id:'luckyday'}];const families=new Set();for(const event of events){const r=F.recipe(event);families.add(r.family);assert.match(css,new RegExp('\\.fx-'+r.family));assert.ok(fs.existsSync('dist/'+r.icon));}
 assert.ok(families.size>=18);assert.equal(F.recipe({id:'magma'}).family,'lava');assert.equal(F.recipe({id:'space'}).family,'galaxy');assert.equal(F.recipe({id:'star'}).family,'starfall');assert.equal(F.recipe({id:'research'}).family,'alchemy');
 const normal=F.effectPlan(events.slice(0,4)),mega=F.effectPlan(events.slice(0,8),false,true);assert.equal(normal.lights,32);assert.equal(normal.icons,3);assert.equal(mega.lights,48);assert.equal(mega.icons,5);assert.ok(mega.themes.filter(t=>t.image).every(t=>t.count<=6));assert.equal(mega.themes.length,8);assert.ok(mega.lights+mega.icons+mega.themes.reduce((n,t)=>n+t.count,0)+mega.themes.length*4<400);assert.deepEqual(F.effectPlan(events,true,true),{icons:0,lights:0,themes:[]});assert.equal(F.effectPlan([]).themes.length,0);assert.match(F.specialMarkup(normal.themes),/event-special-effect/);assert.match(F.specialMarkup([{...F.recipe({id:'magma'}),count:10}]),/fx-lava/);
});

test('icons reappear at random fixed positions, relocate only at invisible cycle boundaries, and never add the old color cover',()=>{
 const positions=new Set();for(let i=0;i<100;i++){const p=F.popPlacement();assert.ok(((p.x>=1&&p.x<=7)||(p.x>=86&&p.x<=96)));assert.ok(p.y>=8&&p.y<=86);assert.ok(p.duration>=3&&p.duration<=5.5);positions.add(p.x.toFixed(2)+':'+p.y.toFixed(2))}assert.ok(positions.size>80);
 const node={style:{'--pop-duration':'4s',setProperty(k,v){this[k]=v}},matches:()=>true};F.relocateIcon(node,()=>.1);const old=node.style['--pop-x'];F.relocateIcon(node,()=>.9);assert.notEqual(node.style['--pop-x'],old);assert.equal(node.style['--pop-duration'],'4s');
 const h=browser(),layer=h.body.children.find(e=>e.id==='event-atmosphere');assert.doesNotMatch(layer.innerHTML,/event-color-wash/);layer.listeners.animationiteration({animationName:'event-icon-pop',target:node});assert.match(node.style['--pop-y'],/%$/);const before=node.style['--pop-x'];layer.listeners.animationiteration({animationName:'event-mote-drift',target:node});assert.equal(node.style['--pop-x'],before);
 const css=fs.readFileSync('dist/event-fx.css','utf8'),keyframes=css.match(/@keyframes event-icon-pop[^\n]+/)[0];assert.doesNotMatch(keyframes,/translate/);assert.match(css,/\.event-color-wash[^\n]+display:none!important/);for(const id of ['rewards','refund','luckyblocks','packfestival','spore']){const theme={...F.recipe({id}),count:1};assert.match(F.specialMarkup([theme]),/data-pop="true"/)}assert.equal(F.recipe({id:'magma'}).pop,false);
});

test('all events have distinct signature art and colored light palettes, while icons always stay outside the middle',()=>{
 const events=[...C.liveEvents,{id:'luckyday'}],paths=new Set();for(const event of events){const r=F.recipe(event);assert.ok(r.path.length>30);assert.ok(r.palette.length>=3);assert.ok(r.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)));paths.add(r.path);assert.match(F.specialMarkup([{...r,count:1}]),/event-signature/)}assert.equal(paths.size,events.length);assert.ok(F.recipe({id:'magma'}).palette.includes('#ff4c1a'));assert.equal(F.recipe({id:'magma'}).kind,'ember');assert.equal(F.recipe({id:'space'}).kind,'star');
 for(let i=0;i<1000;i++){const p=F.popPlacement();assert.ok(p.x<=7||p.x>=86)}const h=browser(),layer=h.body.children.find(e=>e.id==='event-atmosphere');assert.match(layer.innerHTML,/event-fullscreen-lights/);assert.match(layer.innerHTML,/--mote-color:/);assert.doesNotMatch(layer.innerHTML,/event-color-wash/);
});
test('a delayed visible refresh still announces a newly started event once',()=>{
 const h=browser(),now=h.time();
 h.events([{id:'luck4',name:'ラック×4',start:now-6000,end:now+60000,key:'late-luck4'}]);
 h.window.MushroomEventFX.refresh();
 assert.equal(h.sounds.length,1);
 assert.ok(h.body.children.find(e=>e.id==='event-arrivals').children.some(e=>e.className==='event-white-burst'));
 h.window.MushroomEventFX.refresh();
 assert.equal(h.sounds.length,1);
});

test('resizing the HUD does not consume an event arrival or obscure the restored motifs',()=>{
 const h=browser(),now=h.time();
 h.events([{id:'candy',name:'キャンディイベント',icon:'art/events/candy.webp',color:'#ff81b8',start:now,end:now+2400000,key:'candy-start'}]);
 h.docEvents.resize();
 assert.equal(h.sounds.length,0);
 h.window.MushroomEventFX.refresh();
 const atmosphere=h.body.children.find(e=>e.id==='event-atmosphere');
 assert.match(atmosphere.innerHTML,/fx-rainbow/);
 assert.match(atmosphere.innerHTML,/event-signature signature-1/);
 assert.match(atmosphere.innerHTML,/art\/events\/candy.webp/);
 assert.equal(h.sounds.length,1);
 const override=fs.readFileSync('dist/forest-polish.css','utf8');
 assert.doesNotMatch(override,/\.event-signature[^{}]*\{[^}]*animation:none/);
 assert.doesNotMatch(override,/\.signature-1[^{}]*\{[^}]*display:none/);
});
