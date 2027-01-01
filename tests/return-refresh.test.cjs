const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('dist/return-refresh.js','utf8');
function simulate(ok=true){
 let time=0,saves=0,reloads=0;
 const handlers={};
 const document={hidden:false,addEventListener(name,fn){handlers[name]=fn}};
 const window={document,addEventListener(name,fn){handlers[name]=fn},saveGameNow(){saves++;return {ok}},location:{reload(){reloads++}}};
 vm.runInNewContext(code,{window,Date:{now:()=>time}});
 return {hide(t){time=t;document.hidden=true;handlers.visibilitychange()},show(t){time=t;document.hidden=false;handlers.visibilitychange()},state:()=>({saves,reloads}),reopen(){handlers.pageshow()}};
}
test('return within five minutes keeps the current page',()=>{
 const h=simulate();h.hide(0);h.show(299999);assert.deepEqual(h.state(),{saves:0,reloads:0});
});
test('return after five minutes saves then reloads once',()=>{
 const h=simulate();h.hide(0);h.show(300000);h.reopen();assert.deepEqual(h.state(),{saves:1,reloads:1});
});
test('do not reload if saving failed',()=>{
 const h=simulate(false);h.hide(0);h.show(300000);assert.deepEqual(h.state(),{saves:1,reloads:0});
});
