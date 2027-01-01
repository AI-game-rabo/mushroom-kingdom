(function(){
"use strict";
window.assetsReady=false;
const title=document.getElementById("title-screen");
const play=document.getElementById("title-play");
const loading=document.getElementById("loading-screen");
const tip=document.getElementById("loading-tip");
const MIN_LOADING_MS=6000;
const FADE_IN_MS=1100;
const transition=document.getElementById("loading-transition");
const tips=[
 "次の目標に迷ったら、ログイン直後の「前回の続き」をチェック。",
 "あと少しで勝てそうなら、仲間を1回強化してから再挑戦。",
 "フューズが完成していたら、編成画面から受け取れます。",
 "バイトの報酬は施設ごとに違います。今ほしい素材で選んでみよう。",
 "編成の出撃順は、キャラを選んで左右に入れ替えられます。",
 "横線で斬撃。敵を1体ずつ減らすと戦いやすくなります。",
 "円を描いて結界。敵の攻撃が重なるターンに役立ちます。",
 "V字は複数の敵を相手にするときに試してみよう。",
 "Zゲージが金色で「使用可」になったら、Zを描いて必殺技。",
 "回復薬は自分のターンに1回。飲んでも行動は消費しません。",
 "薬草の庭では、指でなぞって回復薬の材料を集められます。",
 "ミッションに受取バッジが出ていたら、達成した報酬を確認できます。",
 "イベントステージには、コインや素材など報酬が違うコースがあります。",
 "レジェンドステージは、2体のボスを倒すと限定の仲間を獲得できます。",
 "開催中のアドベントでは、7日分の受け取りで限定シークレットが仲間になります。"
];
let tipIndex=Math.floor(Math.random()*tips.length)-1,tipTimer=null,openedAt=0;
function nextTip(){
 tipIndex=(tipIndex+1)%tips.length;
 tip.textContent=tips[tipIndex];
}
function stopTips(){
 if(tipTimer!==null)clearInterval(tipTimer);
 tipTimer=null;
}
const progress=document.getElementById("loading-progress");
const track=document.getElementById("loading-track");
const count=document.getElementById("loading-count");
const message=document.getElementById("loading-message");
const retry=document.getElementById("loading-retry");
const sources=[...new Set([
 ...MUSHROOM_CONFIG.characters.filter(c=>!c.disabled).map(c=>c.art),
 ...Array.from({length:9},(_,i)=>"art/enemies/enemy"+(i+1)+".gif")
])];
const retained=new Map();
const assetMap=window.GAME_ASSET_MAP||{};
let cachePromise;
function imageCache(){
 if(!cachePromise)cachePromise=typeof caches!=="undefined"?caches.open("mushroom-animations-v1").catch(()=>null):Promise.resolve(null);
 return cachePromise;
}
async function loadImage(src){
 const controller=new AbortController();
 let timer=setTimeout(()=>controller.abort(),30000),url;
 try{
  const version=window.GAME_ASSET_HASHES?.[src]||"original";
  const path=assetMap[src]||src;
  const key=path+"?content="+version;
  const cache=await imageCache();
  let response;
  try{response=await cache?.match(key)}catch(e){}
  const fromCache=!!response;
  if(!response)response=await fetch(key,{signal:controller.signal,cache:"force-cache",credentials:"same-origin"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const blob=await response.blob();
  const signature=String.fromCharCode(...new Uint8Array(await blob.slice(0,12).arrayBuffer()));
  const webp=signature.startsWith("RIFF")&&signature.slice(8,12)==="WEBP";
  const gif=signature.startsWith("GIF87a")||signature.startsWith("GIF89a");
  if(!webp&&!gif)throw Error("画像形式ではありません");
  if(blob.size<20)throw Error("画像データが不完全です");
  clearTimeout(timer);
  if(cache&&!fromCache){
   try{await cache.put(key,new Response(blob,{headers:{"Content-Type":webp?"image/webp":"image/gif"}}))}catch(e){console.warn("端末への画像保存に失敗しました",e)}
  }
  const animationBlob=new Blob([blob],{type:webp?"image/webp":"image/gif"});
  url=URL.createObjectURL(animationBlob);
  // Receiving the complete, validated file completes preloading.
  // Decode only images currently displayed to avoid exhausting mobile memory.
  retained.set(src,{url,blob:animationBlob});

 }catch(error){
  if(url)URL.revokeObjectURL(url);
  throw error;
 }finally{clearTimeout(timer)}
}
window.gameAssetURL=src=>retained.get(src)?.url||src;
window.createAttackImageURL=src=>{const entry=retained.get(src);return entry?.blob?{url:URL.createObjectURL(entry.blob),owned:true}:{url:window.gameAssetURL(src),owned:false}};
let running=false;
async function prepare(){
 if(running)return;
 running=true;retry.hidden=true;
 message.textContent="";
 const queue=sources.filter(src=>!retained.has(src));
 let done=retained.size,failed=0,next=0;const errors=[];
 function update(){
  const assetsPercent=done/sources.length*100;
  const timePercent=(Date.now()-openedAt)/MIN_LOADING_MS*100;
  progress.value=Math.min(assetsPercent,timePercent);
  track.style.setProperty("--loading-fill",progress.value+"%");
  count.textContent=Math.floor(progress.value)+"%";
 }
 update();
 const progressTimer=setInterval(update,50);
 async function worker(){
  while(next<queue.length){
   const src=queue[next++];
   try{await loadImage(src);done++;update()}catch(e){failed++;errors.push(src+" ("+e.message+")")}
  }
 }
 await Promise.all(Array.from({length:6},worker));
 if(failed){
  clearInterval(progressTimer);
  running=false;
  message.textContent=failed+"件の画像を読み込めませんでした。";
  console.warn("GIF loading failed",errors);
  retry.hidden=false;retry.focus?.();return;
 }
 const remaining=MIN_LOADING_MS-(Date.now()-openedAt);
 if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
 clearInterval(progressTimer);
 update();
 stopTips();
 transition.classList.add("is-white");
 await new Promise(resolve=>setTimeout(resolve,FADE_IN_MS));
 window.assetsReady=true;
 // Reuse downloaded compressed images without keeping invisible animations running.
 window.preloadedGameImages=retained;
 document.getElementById("app-content").inert=false;
 loading.hidden=true;
 document.body.classList.remove("is-loading");
 window.restoreGameRoute();
 window.showGameResumeNotice?.();
 transition.classList.remove("is-white");
 running=false;
}
retry.addEventListener("click",prepare);
play.addEventListener("click",()=>{
 if(!loading.hidden)return;
 openedAt=Date.now();
 nextTip();
 title.hidden=true;
 loading.hidden=false;
 tipTimer=setInterval(nextTip,4200);
 window.MushroomAudio?.unlock?.();
 prepare();
});
})();
