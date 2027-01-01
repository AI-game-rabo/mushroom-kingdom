const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function garden(){let now=100,next=0,harvested=0;const events={},listeners={},timers=new Map(),frames=new Map(),calls=[];
 const ctx=new Proxy({createLinearGradient(){return {addColorStop(){}}}}, {get:(o,k)=>o[k]||(()=>{})});const canvas={width:0,height:0,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:400,height:320}),setPointerCapture(){},addEventListener(k,v){events[k]=v},removeEventListener(k){delete events[k]}};
 const win={devicePixelRatio:1,requestAnimationFrame(fn){const id=++next;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id),addEventListener(k,v){listeners[k]=v},removeEventListener(k){delete listeners[k]}};
 const context={window:win,performance:{now:()=>now},setTimeout(fn,ms){const id=++next;timers.set(id,{fn,at:now+ms});return id},clearTimeout:id=>timers.delete(id),Math};vm.createContext(context);vm.runInContext(fs.readFileSync('dist/herb-garden.js','utf8'),context);const controller=win.MushroomGarden.mount(canvas,{onHarvest:n=>{harvested+=n;calls.push(n)}});
 return {events,listeners,calls,controller,total:()=>harvested,advance(ms){now+=ms;for(const [id,t]of [...timers])if(t.at<=now){timers.delete(id);t.fn()}},move(x,y){events.pointermove({pointerId:1,clientX:x,clientY:y,preventDefault(){}})},down(x=20,y=20){events.pointerdown({pointerId:1,button:0,clientX:x,clientY:y,preventDefault(){}})}};
}
test('short taps do not harvest; hold plus sweeping earns herbs and stationary movement cannot repeatedly cut',()=>{
 const g=garden();g.down();g.advance(100);g.events.pointerup();assert.equal(g.total(),0);g.down();g.advance(300);g.move(380,20);g.events.pointerup();const first=g.total();assert.ok(first>=8);g.down();g.advance(300);g.move(380,20);g.events.pointerup();assert.equal(g.total(),first);g.advance(4500);g.down();g.advance(300);g.move(380,20);g.events.pointerup();assert.ok(g.total()>first);g.controller.dispose();
});
test('pointer cancel, blur and disposal flush earned herbs exactly once and release listeners',()=>{
 const g=garden();g.down();g.advance(300);g.move(350,150);g.listeners.blur();assert.ok(g.total()>0);const count=g.total();g.controller.dispose();g.controller.dispose();assert.equal(g.total(),count);assert.equal(Object.keys(g.events).length,0);assert.equal(Object.keys(g.listeners).length,0);assert.ok(g.calls.every(n=>n>0&&n<=100));
});
