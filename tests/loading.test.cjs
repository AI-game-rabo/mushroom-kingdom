const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const persistent=new Map();let networkRequests=0;
test("compressed animations finish preloading without decoding hidden images",async()=>{
 const elements=new Map(),urls=new Map();let restored=false,now=0,white=false;
 const waits=[],intervals=new Map();
 const el=id=>{if(!elements.has(id))elements.set(id,{value:0,style:{setProperty(){}},classList:{add(){white=true},remove(){white=false}},hidden:id==="loading-screen",addEventListener(name,fn){this[name]=fn}});return elements.get(id)};
 const map={};vm.runInNewContext(fs.readFileSync(__dirname+"/../dist/asset-map.js","utf8"),{window:map});
 const context={
  MUSHROOM_CONFIG:{characters:[{art:"art/characters/benitsubu.gif"}]},
  document:{getElementById:el,body:{classList:{remove(){}}}},
  window:{GAME_ASSET_MAP:map.GAME_ASSET_MAP,restoreGameRoute(){restored=true}},
  caches:{open:async()=>({match:async key=>persistent.get(key)?.clone(),put:async(key,res)=>persistent.set(key,res.clone())})},
  Response,Blob,AbortController,Uint8Array,Date:{now:()=>now},setTimeout(fn,ms){if(ms===30000)return setTimeout(fn,ms);waits.push({fn,ms})},clearTimeout,
  setInterval(fn,ms){intervals.set(ms,fn);return ms},clearInterval(ms){intervals.delete(ms)},console,
  URL:{createObjectURL(blob){const url="blob:"+urls.size;urls.set(url,blob);return url},revokeObjectURL(){}},
  async fetch(src){networkRequests++;return {ok:true,blob:async()=>new Blob([fs.readFileSync(__dirname+"/../dist/"+src.split("?")[0])])}},
  Image:class{constructor(){throw Error("Hidden images must not be decoded")}}
 };
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(__dirname+"/../dist/loading.js","utf8"),context);
 assert.equal(networkRequests,0,"Title screen waits for Play");
 el("title-play").click();
 assert.equal(el("title-screen").hidden,true);
 assert.equal(el("loading-screen").hidden,false);
 assert.ok(el("loading-tip").textContent.length>0);
 const tips=new Set();
 for(let i=0;i<15;i++){tips.add(el("loading-tip").textContent);intervals.get(4200)()}
 assert.equal(tips.size,15);
 for(let i=0;i<100&&!waits.length;i++)await new Promise(r=>setTimeout(r,1));
 assert.equal(waits[0]?.ms,6000);
 assert.equal(restored,false);
 assert.equal(white,false);
 now+=6000;
 waits.shift().fn();
 await Promise.resolve();
 assert.equal(waits[0]?.ms,1100);
 assert.equal(white,true);
 assert.equal(restored,false);
 waits.shift().fn();
 await Promise.resolve();
 assert.equal(white,false);
 assert.equal(restored,true);assert.equal(context.window.assetsReady,true);
 assert.equal(context.window.preloadedGameImages.size,10);
 assert.match(context.window.gameAssetURL("art/characters/benitsubu.gif"),/^blob:/);
 assert.equal(el("loading-progress").value,100);
 const requestsAfterFirstLoad=networkRequests;
 restored=false;
 vm.runInContext(fs.readFileSync(__dirname+"/../dist/loading.js","utf8"),context);
 el("title-play").click();
 for(let i=0;i<100&&!waits.length;i++)await new Promise(r=>setTimeout(r,1));
 assert.equal(waits[0]?.ms,6000);
 assert.equal(restored,false);
 assert.equal(white,false);
 now+=6000;
 waits.shift().fn();
 await Promise.resolve();
 assert.equal(waits[0]?.ms,1100);
 assert.equal(white,true);
 assert.equal(restored,false);
 waits.shift().fn();
 await Promise.resolve();
 assert.equal(white,false);
 assert.equal(restored,true);
 assert.equal(networkRequests,requestsAfterFirstLoad,"Second launch must reuse persistent cached files");

});
