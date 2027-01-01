(function(root){'use strict';
function mount(canvas,options={}){
 if(!canvas?.getContext)return null;const ctx=canvas.getContext('2d');if(!ctx)return null;
 const cols=10,rows=8,cells=Array.from({length:cols*rows},(_,i)=>({x:i%cols,y:Math.floor(i/cols),cut:0}));
 let width=1,height=1,pointer=null,origin=null,last=null,heldAt=0,timer=null,frame=0,dead=false,pending=0,particles=[],trail=[],cursor=null;
 function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2);width=Math.max(1,r.width);height=Math.max(1,r.height);canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
 function pos(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(width,e.clientX-r.left)),y:Math.max(0,Math.min(height,e.clientY-r.top))}}
 function flush(){if(pending){options.onHarvest?.(pending);pending=0}}
 function cut(p,now){const cw=width/cols,ch=height/rows;for(const c of cells){if(c.cut&&now-c.cut<4500)continue;const x=(c.x+.5)*cw,y=(c.y+.5)*ch;if(Math.hypot(x-p.x,y-p.y)>Math.max(cw,ch)*.62)continue;c.cut=now;pending++;root.MushroomAudio?.harvest?.(1);for(let i=0;i<(options.lite?2:9);i++)particles.push({x,y,vx:(Math.random()-.5)*3,vy:-1-Math.random()*3,life:1,color:i%3?'#b9fa63':'#fff39c'});particles=particles.slice(-160);if(pending>=40)flush();}}
 function sweep(p,now){if(pointer===null||now-heldAt<260)return;const from=last||p,d=Math.hypot(p.x-from.x,p.y-from.y),steps=Math.min(30,Math.max(1,Math.ceil(d/15)));for(let i=1;i<=steps;i++)cut({x:from.x+(p.x-from.x)*i/steps,y:from.y+(p.y-from.y)*i/steps},now);last=p;trail.push({...p,life:1});trail=trail.slice(-12)}
 let lastFrame=0;
 function draw(now){if(dead)return;const dt=Math.min(32,now-lastFrame||16);lastFrame=now;ctx.clearRect(0,0,width,height);const ground=ctx.createLinearGradient(0,0,0,height);ground.addColorStop(0,'#103d30');ground.addColorStop(1,'#173e20');ctx.fillStyle=ground;ctx.fillRect(0,0,width,height);const cw=width/cols,ch=height/rows;
 for(const c of cells){const cutAge=c.cut?now-c.cut:99999,grown=Math.min(1,cutAge/4500),x=(c.x+.5)*cw,y=(c.y+.75)*ch;ctx.strokeStyle=c.cut&&grown<1?'#3e8a47':'#72cf43';ctx.lineWidth=2.5;ctx.lineCap='round';for(let i=-2;i<=2;i++){const h=(13+((c.x*7+c.y*11+i*5)%12))*grown;ctx.beginPath();ctx.moveTo(x+i*4,y);ctx.quadraticCurveTo(x+i*6+Math.sin(now/1000+c.x)*2,y-h*.5,x+i*8,y-h);ctx.stroke()}if(c.cut&&grown<.13){ctx.fillStyle='#c7ff6a';ctx.font='bold 12px sans-serif';ctx.fillText('+1',x-8,y-22-cutAge*.025)}}
 if(trail.length>1){ctx.strokeStyle='#d8ff7c';ctx.shadowColor='#b3ff4a';ctx.shadowBlur=options.lite?0:12;ctx.lineWidth=3;ctx.beginPath();trail.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.shadowBlur=0}trail=trail.filter(p=>(p.life-=dt/250)>0);
 particles=particles.filter(p=>(p.life-=dt/600)>0);for(const p of particles){p.x+=p.vx*dt/16;p.y+=p.vy*dt/16;p.vy+=dt/400;ctx.globalAlpha=p.life;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,3,5)}ctx.globalAlpha=1;
 if(cursor&&pointer!==null){ctx.strokeStyle=now-heldAt>=260?'#e4ff98':'#50835e';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cursor.x,cursor.y,18,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,(now-heldAt)/260));ctx.stroke()}
 frame=root.requestAnimationFrame(draw)}
 function down(e){if(pointer!==null||e.button>0)return;pointer=e.pointerId;origin=pos(e);last=origin;cursor=origin;heldAt=performance.now();canvas.setPointerCapture?.(pointer);e.preventDefault();timer=setTimeout(()=>{if(pointer!==null)sweep(cursor,performance.now())},270)}
 function move(e){if(e.pointerId!==pointer)return;cursor=pos(e);sweep(cursor,performance.now());e.preventDefault()}
 function stop(){root.MushroomAudio?.stopHarvest?.();clearTimeout(timer);pointer=null;cursor=null;origin=null;last=null;flush()}
 resize();canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);root.addEventListener('blur',stop);root.addEventListener('resize',resize);frame=root.requestAnimationFrame(draw);
 return {dispose(){if(dead)return;dead=true;stop();root.cancelAnimationFrame(frame);root.removeEventListener('blur',stop);root.removeEventListener('resize',resize);for(const [name,fn]of [['pointerdown',down],['pointermove',move],['pointerup',stop],['pointercancel',stop]])canvas.removeEventListener(name,fn)}};
}
root.MushroomGarden={mount};if(typeof module==='object')module.exports=root.MushroomGarden;
})(typeof window!=='undefined'?window:globalThis);
