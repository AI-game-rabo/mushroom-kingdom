const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js');require('../dist/live-events.js');const K=require('../dist/combat-engine.js'),G=require('../dist/gesture-input.js'),g=require('../dist/game.js');
const ids=['breaker','mage','healer'].map(role=>C.characters.findIndex(c=>!c.disabled&&c.combatRole===role));
function fixture(){const f={index:0,round:0,team:ids.slice(),life:Object.fromEntries(ids.map(id=>[id,1000])),hp:900,maxHp:900,won:false,defeated:false,uid:'test'};K.beginRound(f,0);return {f,now:0,ctx:{attack:()=>60,maxHp:()=>1000}}}
function run(x,ms){let last={};for(let i=0;i<ms;i+=100){x.now+=100;const result=K.advance(x.f,x.now,x.ctx);if(Object.keys(result).length)last=result}return last}
function path(vertices){const p=[];for(let i=1;i<vertices.length;i++)for(let n=0;n<12;n++){const t=n/12;p.push({x:vertices[i-1][0]*(1-t)+vertices[i][0]*t,y:vertices[i-1][1]*(1-t)+vertices[i][1]*t})}p.push({x:vertices.at(-1)[0],y:vertices.at(-1)[1]});return p}
test('horizontal line, circle, V and Z recognize in either supported drawing direction',()=>{
 for(const [kind,points]of [['slash',path([[20,100],[240,108]])],['v',path([[30,30],[130,200],[230,30]])],['ultimate',path([[25,30],[230,30],[25,180],[230,180]])]]){assert.equal(G.recognize(points).kind,kind);assert.equal(G.recognize(points.slice().reverse()).kind,kind)}
 const circle=Array.from({length:65},(_,i)=>({x:150+90*Math.cos(i/64*Math.PI*2),y:150+85*Math.sin(i/64*Math.PI*2)}));assert.equal(G.recognize(circle).kind,'circle');assert.equal(G.recognize(circle.slice().reverse()).kind,'circle');assert.equal(G.recognize([{x:1,y:1},{x:3,y:2}]),null);
});
test('three minions appear together, then boss in the center with two escorts',()=>{
 const x=fixture();assert.equal(x.f.enemies.length,3);assert.ok(x.f.enemies.every(e=>!e.boss&&e.hp>0));x.f.round=1;K.beginRound(x.f,x.now);assert.deepEqual(x.f.enemies.map(e=>e.boss),[false,true,false]);
});
test('waiting never advances enemy turns; a recognized action resolves then lets surviving enemies act',()=>{
 const x=fixture(),hp=x.f.life[ids[0]];run(x,10000);assert.equal(x.f.phase,'player');assert.equal(x.f.life[ids[0]],hp);K.cast(x.f,'slash');assert.equal(x.f.phase,'casting');assert.equal(K.cast(x.f,'v'),false);
 run(x,7500);assert.equal(x.f.phase,'player');assert.equal(x.f.turnNumber,2);assert.ok(x.f.life[ids[0]]<hp);assert.equal(x.f.life[ids[1]],1000);assert.equal(x.f.life[ids[2]],1000);
});
test('voluntary switching spends a turn; fainting requires a choice and a fresh enemy turn',()=>{
 const x=fixture();assert.equal(K.switchActor(x.f,1),true);assert.equal(x.f.phase,'enemy');assert.equal(K.cast(x.f,'slash'),false);run(x,6000);assert.equal(x.f.phase,'player');assert.ok(x.f.life[ids[1]]<1000);assert.equal(x.f.life[ids[0]],1000);
 const y=fixture();y.f.life[ids[0]]=1;K.cast(y.f,'slash');run(y,6000);assert.equal(y.f.phase,'awaitSwitch');assert.equal(y.f.life[ids[0]],0);assert.equal(y.f.life[ids[1]],1000);assert.equal(K.switchActor(y.f,1),true);assert.equal(y.f.phase,'enemy');run(y,6000);assert.ok(y.f.life[ids[1]]<1000);
});
test('one potion per player turn is free, does not revive, and resets only on the next turn',()=>{
 const x=fixture(),s=g.initial();s.potions=3;x.f.life[ids[0]]=100;
 assert.equal(K.potion(x.f,s,x.ctx),true);assert.equal(x.f.phase,'player');assert.equal(s.potions,2);assert.equal(K.potion(x.f,s,x.ctx),false);
 K.cast(x.f,'slash');assert.equal(K.potion(x.f,s,x.ctx),false);run(x,7500);assert.equal(x.f.potionUsed,false);assert.equal(K.potion(x.f,s,x.ctx),true);assert.equal(s.potions,1);
});
test('ultimate requires an individual full gauge; circle builds protection; all skill names are unique per actor',()=>{
 const x=fixture();assert.equal(K.cast(x.f,'ultimate'),false);assert.equal(x.f.phase,'player');K.cast(x.f,'circle');run(x,700);assert.ok(x.f.shields[ids[0]]>0);run(x,7000);x.f.charges[ids[0]]=100;assert.equal(K.cast(x.f,'ultimate'),true);assert.equal(x.f.charges[ids[0]],0);
 for(const kind of ['slash','circle','v','ultimate'])assert.equal(new Set(C.characters.filter(c=>!c.disabled).map(c=>c.gestureSkills[kind])).size,C.characters.filter(c=>!c.disabled).length);
});
test('meaningful failed attempts grant recovery once, and role-matched jobs keep their bonus',()=>{
 const s=g.initial(),x=fixture();x.f.defeated=true;assert.equal(g.trainingReward(s,x.f),null);x.f.stats.manualHits=1;const before=s.materials;g.trainingReward(s,x.f);assert.ok(s.materials>before);assert.equal(g.trainingReward(s,x.f),null);
 const j=C.jobs[0],id=C.characters.findIndex(c=>!c.disabled&&j.specialties.includes(c.combatRole));s.levels[id]=3;s.team=s.team.map(v=>v===id?null:v);const rewards=g.jobRewards(s,j,id,0);g.assign(s,j,id,0);const mats=s.materials;g.collect(s,j,j.seconds*1000);assert.equal(s.materials,mats+rewards.materials);
});
test('canvas pointer input delivers recognized glowing strokes and cancellation never casts',()=>{
 const previous={requestAnimationFrame:global.requestAnimationFrame,cancelAnimationFrame:global.cancelAnimationFrame,addEventListener:global.addEventListener,removeEventListener:global.removeEventListener};
 const handlers={},frames=[],strokes=[];let casts=0,allowed=true;
 const ctx={setTransform(){},clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},fillRect(){},stroke(){strokes.push({blur:this.shadowBlur,width:this.lineWidth})}};
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:400,height:300}),setPointerCapture(){},addEventListener(k,fn){handlers[k]=fn},removeEventListener(k){delete handlers[k]}};
 global.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};global.cancelAnimationFrame=()=>{};global.addEventListener=()=>{};global.removeEventListener=()=>{};
 try{
  const input=G.mount(canvas,{canDraw:()=>allowed,onGesture:r=>{assert.equal(r.kind,'slash');casts++}}),event=(x,y)=>({pointerId:1,clientX:x,clientY:y,preventDefault(){}});
  handlers.pointerdown(event(20,100));handlers.pointermove(event(120,100));handlers.pointerup(event(240,100));assert.equal(casts,1);
  frames.shift()(performance.now()+16);assert.ok(strokes.some(s=>s.blur>=20));assert.ok(strokes.some(s=>s.width<=3));
  handlers.pointerdown(event(20,100));handlers.pointercancel(event(20,100));handlers.pointerup(event(240,100));assert.equal(casts,1);
  allowed=false;handlers.pointerdown(event(20,100));handlers.pointerup(event(240,100));assert.equal(casts,1);input.dispose();assert.equal(handlers.pointerdown,undefined);
 }finally{for(const [key,value]of Object.entries(previous)){if(value===undefined)delete global[key];else global[key]=value}}
});
