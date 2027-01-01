(function(root){
"use strict";
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function simplify(points,epsilon){
 if(points.length<3)return points;
 const a=points[0],b=points.at(-1),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
 let maximum=0,index=0;
 for(let i=1;i<points.length-1;i++){const d=Math.abs(dy*points[i].x-dx*points[i].y+b.x*a.y-b.y*a.x)/len;if(d>maximum){maximum=d;index=i}}
 if(maximum<=epsilon)return [a,b];
 return [...simplify(points.slice(0,index+1),epsilon).slice(0,-1),...simplify(points.slice(index),epsilon)];
}
function recognize(input,width=400,height=400){
 const p=input.filter((v,i)=>!i||distance(v,input[i-1])>1);if(p.length<2)return null;
 const xs=p.map(v=>v.x),ys=p.map(v=>v.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys),length=p.slice(1).reduce((n,v,i)=>n+distance(v,p[i]),0),diagonal=Math.hypot(w,h);
 if(length<Math.max(42,Math.min(width,height)*.13)||diagonal<24)return null;
 const a=p[0],b=p.at(-1),closure=distance(a,b)/Math.max(1,diagonal);
 if(p.length>=8&&w>25&&h>25&&Math.min(w,h)/Math.max(w,h)>.48&&closure<.32&&length/diagonal>2){
  let turn=0;for(let i=1;i<p.length-1;i++){let angle=Math.atan2(p[i+1].y-p[i].y,p[i+1].x-p[i].x)-Math.atan2(p[i].y-p[i-1].y,p[i].x-p[i-1].x);while(angle>Math.PI)angle-=2*Math.PI;while(angle<-Math.PI)angle+=2*Math.PI;turn+=angle}
  if(Math.abs(turn)>Math.PI*1.35)return {kind:"circle",quality:closure<.12?1.2:1.08};
 }
 if(w>h*2.6&&distance(a,b)/length>.84)return {kind:"slash",quality:distance(a,b)/length>.96?1.2:1.08};
 const bottom=p.reduce((best,v,i)=>v.y>p[best].y?i:best,0),tip=p[bottom];
 if(bottom>p.length*.18&&bottom<p.length*.82&&h>35&&w>h*.45&&w<h*3&&Math.abs(a.y-b.y)<h*.4&&tip.y-Math.max(a.y,b.y)>h*.55&&tip.x>Math.min(a.x,b.x)+w*.12&&tip.x<Math.max(a.x,b.x)-w*.12){
  const clean=simplify(p,diagonal*.065);if(clean.length<=5)return {kind:"v",quality:clean.length===3?1.2:1.08};
 }
 const corners=simplify(p,diagonal*.075);
 if(corners.length===4&&w>45&&h>35){
  const [p0,p1,p2,p3]=corners,dx1=p1.x-p0.x,dx2=p2.x-p1.x,dx3=p3.x-p2.x;
  if(Math.abs(dx1)>w*.55&&Math.abs(dx2)>w*.55&&Math.abs(dx3)>w*.55&&Math.sign(dx1)===Math.sign(dx3)&&Math.sign(dx1)!==Math.sign(dx2)&&Math.abs(p1.y-p0.y)<h*.3&&Math.abs(p3.y-p2.y)<h*.3&&Math.abs(p2.y-p1.y)>h*.6)return {kind:"ultimate",quality:1.2};
 }
 return null;
}
const colors={slash:"#ffcc77",circle:"#70ffdd",v:"#c597ff",ultimate:"#ffe99d"};
function mount(canvas,options){
 if(!canvas?.getContext)return null;
 const ctx=canvas.getContext("2d");if(!ctx)return null;
 let points=[],pointer=null,frame=0,disposed=false,fadeAt=0,particles=[],color=colors.slash,lastFrame=0;
 const bounds=()=>canvas.getBoundingClientRect();
 function resize(){const r=bounds(),dpr=Math.min(root.devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0)}
 function position(e){const r=bounds();return {x:Math.max(0,Math.min(r.width,e.clientX-r.left)),y:Math.max(0,Math.min(r.height,e.clientY-r.top))}}
 function draw(time){
  if(disposed)return;const dt=Math.min(32,time-lastFrame||16);lastFrame=time;const r=bounds();ctx.clearRect(0,0,r.width,r.height);
  const alpha=pointer!==null?1:Math.max(0,1-(time-fadeAt)/650);
  if(points.length===1&&pointer!==null){ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=20;ctx.fillRect(points[0].x-2,points[0].y-2,4,4);ctx.shadowBlur=0}
  if(points.length>1&&alpha>0){
   ctx.save();ctx.globalAlpha=alpha;ctx.lineCap="round";ctx.lineJoin="round";ctx.shadowColor=color;ctx.shadowBlur=24;ctx.strokeStyle=color;ctx.lineWidth=7;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.shadowBlur=10;ctx.strokeStyle="#ffffff";ctx.lineWidth=2.5;ctx.stroke();ctx.restore();
  }
  particles=particles.filter(p=>p.life>0);for(const p of particles){p.life-=dt;p.x+=p.vx*dt/16;p.y+=p.vy*dt/16;ctx.globalAlpha=Math.max(0,p.life/450);ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.fillRect(p.x,p.y,2,2)}ctx.globalAlpha=1;ctx.shadowBlur=0;
  if(pointer!==null||alpha>0||particles.length)frame=root.requestAnimationFrame(draw);else frame=0;
 }
 const startFrame=()=>{if(!frame)frame=root.requestAnimationFrame(draw)};
 function down(e){if(pointer!==null||!options.canDraw()||(e.pointerType==="mouse"&&e.button!==0))return;pointer=e.pointerId;points=[position(e)];particles=[];color=colors.slash;canvas.setPointerCapture?.(e.pointerId);e.preventDefault();startFrame()}
 function move(e){if(pointer!==e.pointerId)return;const p=position(e);if(distance(points.at(-1),p)<2)return;points.push(p);if(points.length>600)points.splice(1,1);for(let i=0;i<2;i++)particles.push({...p,vx:(Math.random()-.5)*2,vy:(Math.random()-.5)*2,life:450});e.preventDefault();startFrame()}
 function up(e){if(pointer!==e.pointerId)return;move(e);pointer=null;fadeAt=performance.now();const r=bounds(),length=points.slice(1).reduce((n,v,i)=>n+distance(v,points[i]),0);
  if(length<15)options.onTap?.(e.clientX,e.clientY);else{const result=recognize(points,r.width,r.height);if(result){color=colors[result.kind];options.onGesture(result,points)}else options.onHint?.("形が認識できませんでした。横線・円・V字・Z字を描こう。ターンは消費しません。")}
  e.preventDefault();startFrame();
 }
 const cancel=e=>{if(pointer!==e.pointerId)return;pointer=null;points=[];fadeAt=0;particles=[]};
 resize();canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",cancel);
 const reset=()=>{pointer=null;points=[];fadeAt=0;particles=[]};
 root.addEventListener("blur",reset);root.addEventListener("resize",resize);const observer=root.ResizeObserver?new root.ResizeObserver(resize):null;observer?.observe(canvas);
 return {dispose(){disposed=true;root.cancelAnimationFrame(frame);observer?.disconnect();root.removeEventListener("resize",resize);root.removeEventListener("blur",reset);for(const [name,fn]of [["pointerdown",down],["pointermove",move],["pointerup",up],["pointercancel",cancel]])canvas.removeEventListener(name,fn)}};
}
const traitVisuals={
 siphon:{kind:'slash',name:'紅命の牙',color:'#ffa7cc',accent:'#d84c92',paths:'<path class="trait-edge" d="M65 80Q210 5 335 80L250 300 218 190 200 345 182 190 150 300Z"/><circle class="trait-runes" cx="200" cy="200" r="145"/><path class="trait-heal-cross" d="M188 172H212V188H228V212H212V228H188V212H172V188H188Z"/>'},
 echo:{kind:'slash',name:'星砕の波動斬',color:'#ffe9a3',accent:'#f9a74e',paths:'<path class="trait-edge" d="M30 290Q190 30 370 85Q240 160 30 290Z"/><g class="trait-winds">'+[0,1,2].map(i=>'<path style="--wind:'+i+'" d="M'+(75+i*35)+' 80Q'+(220+i*35)+' 200 '+(75+i*35)+' 320"/>').join('')+'</g>'},
 aegis:{kind:'circle',name:'蒼天の守護陣',color:'#aff4ff',accent:'#6b8cff',paths:'<g>'+[85,200,315].map((x,i)=>'<path class="trait-shield" style="animation-delay:'+i*.1+'s" d="M'+x+' 110L'+(x+45)+' 135 '+(x+35)+' 230 '+x+' 265 '+(x-35)+' 230 '+(x-45)+' 135Z"/>').join('')+'</g><ellipse class="trait-gate" cx="200" cy="280" rx="180" ry="35"/>'},
 sanctuary:{kind:'circle',name:'不滅の聖殿',color:'#e5ffc0',accent:'#bcb1ff',paths:'<path class="trait-shield" d="M40 130L200 50 360 130ZM65 150H335V300H65ZM100 160V280M170 160V280M230 160V280M300 160V280"/><circle class="trait-runes" cx="200" cy="200" r="163"/><path class="trait-heal-cross" d="M190 170H210V190H230V210H210V230H190V210H170V190H190Z"/>'},
 nova:{kind:'v',name:'日輪の大爆発',color:'#fff1b0',accent:'#ff8948',paths:'<circle class="trait-impact" cx="200" cy="200" r="100"/><g class="trait-fractures">'+Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 200 200)" d="M190 100L200 30 215 105 200 85Z"/>').join('')+'</g><circle class="trait-bloom" cx="200" cy="200" r="145"/>'},
 comet:{kind:'v',name:'三連星の終焉',color:'#b4eeff',accent:'#db95ff',paths:'<g class="trait-meteors">'+[85,200,315].map((x,i)=>'<path style="--meteor:'+i+'" d="M'+(x-35)+' 0L'+(x+25)+' 240 '+x+' 285 '+(x-25)+' 240Z"/><circle class="trait-impact" cx="'+x+'" cy="265" r="30"/>').join('')+'</g><ellipse class="trait-gate" cx="200" cy="300" rx="170" ry="40"/>'},

 focus:{kind:'slash',name:'一極の刃',color:'#ffd878',accent:'#ff7847',paths:'<path class="trait-edge edge-a" d="M35 320Q150 80 365 65Q245 175 35 320Z"/><path class="trait-edge edge-b" d="M55 75Q245 130 345 325Q185 220 55 75Z"/><circle class="trait-impact" cx="200" cy="200" r="72"/>'},
 ricochet:{kind:'slash',name:'渡りの刃',color:'#80ffdb',accent:'#4c9cff',paths:'<circle class="trait-orbit" cx="200" cy="200" r="120"/><g class="trait-blades"><path d="M200 40L230 115 200 95 170 115Z"/><path d="M65 270L145 255 120 280 125 315Z"/><path d="M335 270L275 315 280 280 255 255Z"/></g><path class="trait-trace" d="M200 40Q410 240 65 270Q190 390 335 270"/>'},
 keen:{kind:'slash',name:'急所の刃',color:'#ff9fda',accent:'#ff445c',paths:'<circle class="trait-reticle" cx="200" cy="200" r="95"/><path class="trait-reticle" d="M200 50V125M200 275V350M50 200H125M275 200H350M140 140L260 260M260 140L140 260"/><path class="trait-pierce" d="M200 35L217 180 365 200 217 219 200 365 182 219 35 200 182 180Z"/>'},
 fortify:{kind:'circle',name:'深根の護り',color:'#a8eaff',accent:'#6387ff',paths:'<path class="trait-shield shield-a" d="M200 48L320 110 300 260 200 345 100 260 80 110Z"/><path class="trait-shield shield-b" d="M200 80L285 127 271 244 200 307 129 244 115 127Z"/><path class="trait-shield shield-c" d="M200 115L250 144 243 223 200 264 157 223 150 144Z"/><circle class="trait-runes" cx="200" cy="200" r="150"/>'},
 mend:{kind:'circle',name:'若葉の息吹',color:'#c0ff8c',accent:'#38e8a5',paths:'<circle class="trait-bloom" cx="200" cy="220" r="100"/><g class="trait-leaves">'+Array.from({length:6},(_,i)=>'<path style="--leaf:'+i+'" transform="rotate('+i*60+' 200 200)" d="M200 200Q120 110 200 55Q280 110 200 200Z"/>').join('')+'</g><path class="trait-heal-cross" d="M184 151H216V184H249V216H216V249H184V216H151V184H184Z"/>'},
 lunar:{kind:'circle',name:'月輪の護り',color:'#eddaff',accent:'#af8aff',paths:'<g class="trait-moons"><path d="M224 55A125 125 0 1 0 320 245A104 104 0 0 1 224 55Z"/><path transform="rotate(120 200 200) scale(.72) translate(78 78)" d="M224 55A125 125 0 1 0 320 245A104 104 0 0 1 224 55Z"/></g><circle class="trait-runes" cx="200" cy="200" r="146"/><path class="trait-star" d="M200 127L218 182 273 200 218 218 200 273 182 218 127 200 182 182Z"/>'},
 storm:{kind:'v',name:'花嵐の術',color:'#f7b0ff',accent:'#9363ff',paths:'<g class="trait-winds">'+Array.from({length:5},(_,i)=>'<path style="--wind:'+i+'" d="M10 '+(110+i*34)+'Q330 '+(i*24)+' 320 '+(145+i*30)+'T45 '+(260+i*12)+'"/>').join('')+'</g><g class="trait-petals">'+Array.from({length:9},(_,i)=>'<path transform="rotate('+i*40+' 200 200)" d="M200 70Q232 95 200 123Q168 95 200 70Z"/>').join('')+'</g>'},
 charged:{kind:'v',name:'星導の術',color:'#9ceaff',accent:'#ffd670',paths:'<g class="trait-lightning">'+[85,200,315].map((x,i)=>'<path style="--bolt:'+i+'" d="M'+x+' 10L'+(x-29)+' 130H'+(x+14)+'L'+(x-12)+' 245H'+(x+25)+'L'+(x-2)+' 360"/>').join('')+'</g><ellipse class="trait-gate" cx="200" cy="300" rx="160" ry="38"/>'},
 shatter:{kind:'v',name:'砕殻の術',color:'#ffeaa0',accent:'#ff823e',paths:'<g class="trait-meteors">'+[90,200,310].map((x,i)=>'<path style="--meteor:'+i+'" d="M'+(x-50)+' 15L'+(x+12)+' 230 '+(x-10)+' 270 '+(x-35)+' 245Z"/>').join('')+'</g><g class="trait-fractures">'+Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+' 200 240)" d="M200 242L187 190 210 140 205 200 220 210Z"/>').join('')+'</g><ellipse class="trait-impact" cx="200" cy="270" rx="150" ry="42"/>'}
};
function traitVisual(kind,id){const meta=traitVisuals[id];return meta?.kind===kind?meta:null}
function traitBadge(kind,id){const v=traitVisual(kind,id);return v?'<svg class="trait-card-art trait-art-'+id+'" viewBox="0 0 400 400" aria-hidden="true" style="--trait-color:'+v.color+';--trait-accent:'+v.accent+'">'+v.paths+'</svg>':''}
function rebound(host,data,lite=false){
 if(!host||![0,1,2].includes(data?.from)||![0,1,2].includes(data?.to))return;
 const el=document.createElement('div');el.className='trait-rebound'+(lite?' rebound-lite':'');el.setAttribute('aria-hidden','true');const from=[18,50,82][data.from],to=[18,50,82][data.to];
 el.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M'+from+' 29Q'+((from+to)/2)+' 3 '+to+' 29"/></svg><span style="left:'+to+'%"></span>';host.append(el);const older=host.querySelectorAll?.('.trait-rebound')||[];if(older.length>3)older[0].remove();setTimeout(()=>el.remove(),850);
}

function effect(host,data,lite=false){
 if(!host)return;const ids=[...new Set(Array.isArray(data.traits)?data.traits:[data.trait])].filter(id=>traitVisual(data.kind,id)).slice(0,2),visual=traitVisual(data.kind,ids[0]);const el=document.createElement("div");el.className="spell-fx fx-"+data.kind+(lite?" fx-lite":"")+(data.mastered?" fx-mastery":"")+(data.followup?" fx-chain":"")+(visual?" fx-trait "+ids.map(id=>"fx-trait-"+id).join(" "):"")+(data.critical?" trait-critical":"");el.setAttribute("aria-hidden","true");
 const x=data.kind==="circle"?50:[18,50,82][data.target??1],y=data.kind==="circle"?75:28;el.style.setProperty("--fx-x",x+"%");el.style.setProperty("--fx-y",y+"%");
 el.innerHTML='<div class="spell-wash"></div><div class="spell-ring ring-one"></div><div class="spell-ring ring-two"></div><div class="spell-core"></div><svg class="spell-strokes" viewBox="0 0 400 400" preserveAspectRatio="none"><path d="M-40 180 Q200 80 450 260 M-30 230 Q200 130 450 310 M-20 280 Q200 180 450 360"/><path class="bolt-path" d="M80 0L150 170 110 190 270 400M320 0L250 170 290 190 130 400"/></svg><div class="spell-title"><strong></strong></div>';
 el.querySelector("strong").textContent=data.name.split("・").at(-1);
 if(visual){el.style.setProperty("--trait-color",visual.color);el.style.setProperty("--trait-accent",visual.accent);ids.forEach((id,index)=>{const v=traitVisual(data.kind,id),scene=document.createElement("div");scene.className="trait-scene"+(index?" trait-secondary":"");scene.style.setProperty('--trait-color',v.color);scene.style.setProperty('--trait-accent',v.accent);scene.innerHTML=traitBadge(data.kind,id);el.append(scene)})}
 if(data.mastered){const halo=document.createElement("div");halo.className="mastery-halo";el.append(halo)}
 const sparkCount=lite?8:data.mastered?(data.kind==="ultimate"?108:visual?84:72):data.kind==="ultimate"?72:visual?60:42;
 for(let i=0;i<sparkCount;i++){const spark=document.createElement("i");spark.className="spell-spark";const angle=Math.PI*2*i/sparkCount,radius=80+Math.random()*170;spark.style.setProperty("--dx",Math.cos(angle)*radius+"px");spark.style.setProperty("--dy",Math.sin(angle)*radius+"px");spark.style.setProperty("--delay",Math.random()*220+"ms");el.append(spark)}
 host.append(el);const prior=host.querySelectorAll?.(".spell-fx")||[];if(prior.length>3)prior[0].remove();setTimeout(()=>el.remove(),1850);
}
function damage(host,data){
 if(!host)return;
 const hits=Math.min(3,Math.max(1,data.hits||1));if(hits>1){const amount=Math.round(data.amount);for(let i=0;i<hits;i++){const part=Math.floor(amount/hits)+(i<amount%hits?1:0);if(part)setTimeout(()=>damage(host,{...data,hits:1,amount:part,critical:data.critical&&i===0,x:data.x+(i-1)*3,y:data.y-i*5}),i*110)}return}
const el=document.createElement("span");el.className="damage-pop"+(data.critical?" critical-hit":"")+(data.received?" received":"")+(data.blocked?" blocked":"");el.textContent=(data.amount>0?"−":"")+Math.round(data.amount);if(data.critical){const label=document.createElement("small");label.textContent="CRITICAL";el.append(label)}el.style.left=data.x+"%";el.style.top=data.y+"%";host.append(el);setTimeout(()=>el.remove(),1100);
}
function barrierBreak(host,lite=false){
 if(!host)return;const el=document.createElement("div");el.className="barrier-shatter";for(let i=0;i<(lite?4:12);i++){const shard=document.createElement("i");const a=i*Math.PI/6;shard.style.setProperty("--dx",Math.cos(a)*90+"px");shard.style.setProperty("--dy",Math.sin(a)*90+"px");shard.style.rotate=i*31+"deg";el.append(shard)}host.append(el);setTimeout(()=>el.remove(),900);
}
function note(host,text){if(!host)return;const el=document.createElement("span");el.className="gesture-note";el.textContent=text;host.append(el);setTimeout(()=>el.remove(),950)}
root.MushroomGesture={traitVisual,traitBadge,rebound,recognize,mount,effect,damage,barrierBreak,note};if(typeof module==="object")module.exports=root.MushroomGesture;
})(globalThis);
