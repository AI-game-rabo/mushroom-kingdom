const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js');require('../dist/live-events.js');const game=require('../dist/game.js');
const tutorial=require('../dist/tutorial.js');
function harness(progress){
 const key=C.saveKey+'-tutorial-v1',store=new Map([[key,JSON.stringify(progress)]]),elements=new Map(),clicks=[],timers=[],windowListeners={};
 let tick;const opened=[],live=game.initial();
 const make=id=>{if(elements.has(id))return elements.get(id);const children=new Map(),el={id,hidden:false,dataset:{v:'19'},style:{},classList:{add(){},remove(){}},setAttribute(){},append(child){child.parentNode=this},querySelector(id){if(!children.has(id))children.set(id,{classList:{add(){},remove(){}}});return children.get(id)},getClientRects(){return [1]},getBoundingClientRect(){return {top:280,bottom:310,left:60,width:120}},scrollIntoView(){}};elements.set(id,el);return el};
 const body=make('body'),page=make('game-page');page.dataset.view='home';
 const ctx={MUSHROOM_CONFIG:C,innerWidth:400,innerHeight:800,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},window:{addEventListener(k,fn){windowListeners[k]=fn},assetsReady:true,gameStats:()=>JSON.parse(JSON.stringify(live)),gameSaveState:()=>({state:'saved'}),openGame(route){opened.push(route);page.dataset.view=route}},document:{body,createElement:()=>make('el'+elements.size),getElementById:id=>id==='game-page'?page:[...elements.values()].find(el=>el.id===id),querySelector:selector=>selector==='dialog[open]'?null:make(selector),addEventListener(k,fn){if(k==='click')clicks.push(fn)}},setInterval(fn){tick=fn},setTimeout(fn,delay){timers.push({fn,delay});return timers.length-1},clearTimeout(id){timers[id]=null}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/tutorial.js','utf8'),ctx);
 return {ctx,key,store,opened,live,tick:()=>tick(),panel:()=>[...elements.values()].find(el=>el.id==='tutorial-panel'),click(selector){for(const fn of clicks)fn({target:{closest:s=>s===selector?make(selector):null}})},emit:name=>windowListeners[name]?.(),runTimer:()=>{const i=timers.findIndex(Boolean);if(i<0)return;const task=timers[i];timers[i]=null;task.fn();return task.delay}};
}
test('completed tutorial stays hidden, with explicit replay available for new features',()=>{
 const h=harness({step:8,done:true});h.tick();assert.deepEqual(h.opened,[]);assert.equal(h.panel().hidden,true);
 h.ctx.window.restartTutorial(true);assert.equal(JSON.parse(h.store.get(h.key)).step,tutorial.advancedStart);assert.equal(h.opened.at(-1),tutorial.steps[tutorial.advancedStart].route);assert.equal(h.panel().hidden,false);
 const skip=h.panel().querySelector('#tutorial-skip'),press={button:0,isPrimary:true,clientX:10,clientY:10};
 skip.onclick();assert.equal(JSON.parse(h.store.get(h.key)).done,false);
 skip.onpointerdown(press);skip.onpointerup();assert.equal(h.runTimer(),undefined);
 assert.equal(JSON.parse(h.store.get(h.key)).done,false);
 skip.onpointerdown(press);assert.equal(h.runTimer(),950);h.tick();assert.equal(JSON.parse(h.store.get(h.key)).done,true);assert.equal(h.panel().hidden,true);
});
test('upgrade guidance reads unsaved live progress rather than stale local storage',()=>{
 const h=harness({step:13,done:false,version:4});h.tick();h.click('[data-do="upgrade"]');h.live.levels[19]++;h.runTimer();
 assert.equal(JSON.parse(h.store.get(h.key)).step,14);assert.equal(h.opened.at(-1),'upgrade');
});
test('steps can be omitted without spending resources, and the final save completes once',()=>{
 const h=harness({step:9,done:false,version:4});h.tick();const tickets=h.live.tickets;
 h.panel().querySelector('#tutorial-next').onclick();assert.equal(h.live.tickets,tickets);assert.equal(JSON.parse(h.store.get(h.key)).step,10);
 const last=harness({step:tutorial.steps.length-1,done:false,version:4});last.live.savedAt=10;last.tick();last.click('[data-do="manualSave"]');last.live.savedAt=20;last.runTimer();
 assert.equal(JSON.parse(last.store.get(last.key)).done,true);assert.equal(last.panel().hidden,true);
});
test('music secret names are unique and lower base rates sum to one hundred',()=>{
 const music=C.banners.find(b=>b.id==='music').secretIds.map(id=>C.characters.find(c=>c.id===id));
 assert.equal(new Set(music.map(c=>c.name)).size,10);assert.ok(music.every(c=>!c.name.includes('音楽の使い手')));
 for(const b of C.banners.filter(b=>!b.lucky)){assert.equal(b.rates.legendary,2.5);assert.equal(b.rates.secret,b.id==="newyear"?.3:b.id==="orange"?.25:1.5);assert.equal(Object.values(b.rates).reduce((n,v)=>n+v,0),100)}
});

test('gesture tutorial advances only after an accepted drawn action',()=>{
 const h=harness({step:2,done:false,version:4});h.live.combat={stats:{manualHits:0}};h.tick();h.emit('gesturecast');assert.equal(JSON.parse(h.store.get(h.key)).step,2);
 h.live.combat.stats.manualHits=1;h.emit('gesturecast');assert.equal(JSON.parse(h.store.get(h.key)).step,3);
});
