const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js'),L=require('../dist/lucky-system.js');
test('home shows both compact stage rails with direct entry and preserves images on ordinary updates',()=>{
 const nodes=new Map(),listeners={},documentListeners={};
 const node=key=>{if(!nodes.has(key)){let html='';nodes.set(key,{writes:0,hidden:false,dataset:{},classList:{toggle(){},contains(){return false}},setAttribute(){},getBoundingClientRect(){return {height:40}},get innerHTML(){return html},set innerHTML(v){html=v;this.writes++},querySelector(){return node('child-'+key)}})}return nodes.get(key)};
 const s=g.initial();s.playerLevel=1;let selected;
 const ctx={MUSHROOM_CONFIG:C,MushroomEvents:E,localStorage:{getItem(){return null}},document:{getElementById:node,querySelector:node,querySelectorAll:()=>[],addEventListener(k,fn){(documentListeners[k]??=[]).push(fn)},body:node('body'),documentElement:{style:{setProperty(){}}}},window:{MushroomLucky:{activeLimitedBanners:()=>L.activeLimitedBanners(C.newYear.startAt)},openSummonBanner:id=>selected=['banner',id],MUSHROOM_CONFIG:C,MushroomEvents:E,gameStats:()=>s,gameBadges:()=>({}),gameSaveState:()=>({state:'idle'}),openGame:(view,id)=>selected=['page',view,id],startLegendStage:id=>selected=['legend',id],startEventStage:id=>selected=['event',id],addEventListener(k,fn){(listeners[k]??=[]).push(fn)}},setTimeout(){return 1},clearTimeout(){}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/home.js','utf8'),ctx);
 const legend=node('home-legend-stages'),event=node('home-event-stages');
 assert.equal((legend.innerHTML.match(/data-legend-stage/g)||[]).length,2);assert.ok(event.innerHTML.includes('data-event-stage'));
 assert.doesNotMatch(legend.innerHTML+event.innerHTML,/強さ|相当/);
 const writes=legend.writes;for(const fn of listeners.gamechange)fn();assert.equal(legend.writes,writes);
 const id=E.legendCurrent()[0].id;
 for(const fn of documentListeners.click)fn({target:{closest:selector=>selector==='[data-legend-stage]'?{dataset:{legendStage:id}}:null}});
 assert.deepEqual(selected,['legend',id]);
 const eventId=E.current()[0].id;assert.match(node('#events').innerHTML,new RegExp('data-event-id="'+eventId+'"'));for(const fn of documentListeners.click)fn({target:{closest:selector=>selector==='[data-game]'?{dataset:{game:'events',eventId}}:null}});assert.deepEqual(selected,['page','events',eventId]);
 const limited=node('home-limited-banners');assert.match(limited.innerHTML,/data-open-banner="newyear"/);const bannerWrites=limited.writes;for(const fn of listeners.gamechange)fn();assert.equal(limited.writes,bannerWrites);for(const fn of documentListeners.click)fn({target:{closest:selector=>selector==='[data-open-banner]'?{dataset:{openBanner:'newyear'}}:null}});assert.deepEqual(selected,['banner','newyear']);
 for(const definition of [...C.legendStages,...C.eventStages])assert.ok(fs.existsSync(__dirname+'/../dist/'+(definition.cover||definition.art)));
});
