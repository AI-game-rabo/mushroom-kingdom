(function(){
"use strict";
const steps=[
 {route:"home",selector:'.hero [data-game="story"]',text:"光る線を描いて魔法を出すターン制バトルです。「ボス討伐へ」をタップ。"},
 {route:"story",selector:'[data-do="start"]',text:"「討伐開始」をタップ。最初は子分3体が同時出現。次は中央のボスと左右の子分です。",check:"battle"},
 {route:"story",selector:'.gesture-canvas',text:"フィールドに横線を描こう。狙う敵をタップし、横線で単体斬撃。技を出すと敵のターンです。",check:"gesture"},
 {route:"story",selector:'[data-spell="circle"]',text:"円を描くと結界。召喚中の仲間に盾を作ります。全キャラで同じ形ですが、技名と効果は異なります。",info:true},
 {route:"story",selector:'[data-spell="v"]',text:"V字は全体魔法。敵が複数いる時に有効です。形を認識できなかった時はターンを消費しません。",info:true},
 {route:"story",selector:'[data-spell="ultimate"]',text:"必殺ゲージが満ちたらZ字。大きな演出とともに必殺技が発動します。通常3種類＋必殺の形は全キャラ共通です。",info:true},
 {route:"story",selector:'.summon-party',text:"編成は3体、戦場は1体。仲間を選ぶ交代は1ターン消費し、敵が行動します。戦闘不能後の交代でも敵のターンになります。",info:true},
 {route:"story",selector:'.turn-potion',text:"回復薬は自分のターンに1回まで。ターンを消費せず、回復した後に技を描けます。戦闘不能は回復薬では戻せません。",info:true},
 {route:"home",selector:'.facility[data-game="summon"]',text:"ガチャで新しい仲間を集めよう。「召喚」をタップ。"},
 {route:"summon",selector:'[data-do="draw"]',text:"召喚券1枚で仲間を迎えます。演出後に召喚画面へ戻れます。",check:"pull"},
 {route:"home",selector:'.facility[data-game="team"]',text:"「編成」をタップ。3体の組み合わせが交代の選択肢になります。"},
 {route:"team",selector:'.character-dialog [data-do="equip"]',text:"枠を選び、キャラをタップして詳細を開こう。「枠に編成」でパーティに加わります。",check:"equip"},
 {route:"team",selector:'[data-do="go"][data-v="upgrade"]',text:"次は強化。「強化へ」をタップ。",check:"open"},
 {route:"upgrade",selector:'[data-do="upgrade"]',text:"必要なコインと素材を確認して強化。キャラの3種類の技と必殺技の名前も確認できます。",check:"upgrade"},
 {route:"upgrade",selector:'[data-do="upgrade"]',text:"Lv.10・30・120で進化。シークレットの第4進化には指定コモンの重複分も必要です。役割と特性も技の効果に影響します。",info:true},
 {route:"upgrade",selector:'.g-body',text:"キャラLv.70でつなぎ魔法。技の直後に短い受付ゲージが出たら、横線か円を描くと2技目を発動。最大2連続です。",info:true},
 {route:"upgrade",selector:'.g-body',text:"ストーリー5ステージ連続クリアごとに3択の祝福。終了・敗北・討伐画面から2分離れると一時強化は消え、獲得報酬と熟練度は残ります。",info:true},
 {route:"upgrade",selector:'.g-body',text:"Lv.200でリボーン。各キャラ6回まで、Lv.0へ戻る代わりに基礎倍率が増えます。変異と熟練度は引き継ぎます。",info:true},
 {route:"home",selector:'.camp-paths [data-game="branches"]',text:"プレイヤーLv.20で熟練の枝。技・つなぎ・ボス攻略で育て、拠点で各技5特性から無料選択。熟練度300になると各技2特性を組み合わせられます。",info:true},
 {route:"home",selector:'.camp-paths [data-game="herbs"]',text:"プレイヤーLv.10で薬草の庭。長押ししながら芝をなぞり、薬草100個を回復薬店で回復薬1個に調合できます。",info:true},
 {route:"story",selector:'.g-body',text:"技を描いて挑んでいれば、敗北時も修練報酬。次回は根性で被害を軽減。クリア済みステージにも修練で再挑戦できます。",info:true},
 {route:"home",selector:'.player-title',text:"プレイヤー経験値でレベルアップ。コインと素材は毎レベル、召喚券は5レベルごとに1枚。編成は常に3枠です。",info:true},
 {route:"summon",selector:'[data-do="drawTen"]',text:"10連は券10枚。横スワイプでテーマを切替。ゴールド券は選んだ通常ガチャの限定シークレット確定。正月ガチャは専用券とゴールド券が使えます。ラック補正はありません。",info:true},
 {route:"home",selector:'#dock [data-game="jobs"]',text:"バイトで資源を集めよう。「バイト」をタップ。"},
 {route:"jobs",selector:'.job-card',text:"施設強化で報酬が増え、時間が短縮。得意役割なら報酬1.35倍。派遣中は重複派遣や出撃ができません。終了後に受け取ろう。",info:true},
 {route:"home",selector:'.facility[data-game="shop"]',text:"ショップで回復薬・素材・経験値などを購入できます。",check:"open"},
 {route:"shop",selector:'[data-do="offer"]',text:"商品は6枠、8分ごとに更新。購入をタップして注文確認を開こう。",check:"order"},
 {selector:'.order-dialog [data-do="cancel"]',text:"内容・現在価格を確認して注文確定。今回はキャンセル。確定時に残高・在庫・価格・期限を再確認します。",check:"cancel"},
 {route:"home",selector:'.home-shortcuts [data-game="daily"]',text:"デイリーは日本時間0時更新。受取可能な報酬があるとバッジが出ます。"},
 {route:"daily",selector:'.compact-missions',text:"達成した項目を受け取ろう。同じ報酬は二重受取できません。",info:true},
 {route:"home",selector:'.home-shortcuts [data-game="missions"]',text:"ミッションは通常とイベントに分かれています。「ミッション」をタップ。"},
 {route:"missions",selector:'.compact-missions',text:"討伐・召喚・育成に加え、精密描画・ブレイク・連続ジェスチャーでも報酬。受け取れるものが先頭に並びます。",info:true},
 {route:"home",selector:'.all[data-game="events"]',text:"「一覧を見る」で開催中イベントを確認しよう。"},
 {route:"events",selector:'.next-event',text:"通常イベントは最大3個、日本時間11〜14時は最大5個。素材割引・報酬倍率・変異などが発生。ラックは低頻度です。",info:true},
 {route:"home",selector:'#home-event-stages [data-event-stage]',text:"イベントステージはストーリーと別進行。子分3体を同時に倒し、その後は中央のボスと左右の子分を討伐。最大3種類が入れ替わります。",info:true},
 {route:"home",selector:'#home-legend-stages [data-legend-stage]',text:"レジェンドは30分ごとに最大2種類。指定ボスを順番に討伐し、どちらか1体を獲得。新しいターン制でも強化・進化できます。",info:true},
 {route:"home",selector:'.settings-button',text:"最後に設定を開こう。魔法の演出は「華やか／軽め」を切替できます。"},
 {route:"settings",selector:'[data-do="manualSave"]',text:"行動確定・ターン終了・購入などで保存します。「今すぐ保存」で完了。初回に読み込んだ画像は同じデータなら再利用します。",check:"save"}
];
function didComplete(step,before,after,target){
 const pulls=s=>Object.values(s.pulls||{}).reduce((sum,n)=>sum+n,0);
 switch(step.check){
 case "attack":return (after.combat?.stats?.manualHits||0)>(before.combat?.stats?.manualHits||0);
 case "pull":return pulls(after)>pulls(before);
 case "upgrade":return (after.levels||[]).some((v,i)=>v>(before.levels?.[i]||0));
 case "equip":return (after.team||[]).includes(Number(target.dataset.v));
 case "battle":return !!after.combat;
 case "save":return !!after.savedAt&&after.savedAt>=(before.savedAt||0);
 default:return true;
 }
}
const advancedStart=0;
if(typeof document==="undefined"){module.exports={steps,didComplete,advancedStart};return}
const key=MUSHROOM_CONFIG.saveKey+"-tutorial-v1";
let progress;
try{progress=JSON.parse(localStorage.getItem(key)||"null")}catch(e){}
if(!progress||!Number.isInteger(progress.step)||progress.step<0)progress={step:0,done:false};
if(!progress.done&&progress.version!==4)progress={step:0,done:false,version:4};
if(progress.step>=steps.length)progress.done=true;
const panel=document.createElement("aside");panel.id="tutorial-panel";panel.setAttribute("aria-label","チュートリアル");panel.hidden=true;document.body.append(panel);
const arrow=document.createElement("div");arrow.id="tutorial-arrow";arrow.textContent="▼";arrow.hidden=true;arrow.setAttribute("aria-hidden","true");document.body.append(arrow);
let entered=-1,highlight=null,pending=false,generation=0,gestureBaseline=0,cancelSkipHold=()=>{};
function save(){localStorage.setItem(key,JSON.stringify({...progress,version:4}))}
function stop(){cancelSkipHold();window.tutorialPause=false;if(highlight)highlight.classList.remove("tutorial-target");highlight=null;panel.hidden=true;arrow.hidden=true}
function currentSave(){try{return JSON.parse(JSON.stringify(window.gameStats?.()||JSON.parse(localStorage.getItem(MUSHROOM_CONFIG.saveKey)||"{}")))}catch(e){return {}}}
function next(){
 generation++;pending=false;progress.step++;
 if(progress.step>=steps.length)progress.done=true;
 save();entered=-1;stop();if(!progress.done)update();
}
window.restartTutorial=advanced=>{generation++;pending=false;progress={step:advanced?advancedStart:0,done:false};save();entered=-1;stop();update()};
function update(){
 if(progress.done||!window.assetsReady||document.getElementById("game-page")?.dataset.view==="summonReveal"){stop();return}
 window.tutorialPause=true;
 const step=steps[progress.step];
 if(entered!==progress.step){
  entered=progress.step;
  if(step.route)window.openGame(step.route);
  gestureBaseline=currentSave().combat?.stats?.manualHits||0;
  panel.innerHTML='<p>チュートリアル '+(progress.step+1)+' / '+steps.length+'</p><strong>'+step.text+'</strong><div class="tutorial-actions"><button id="tutorial-next">'+(step.info?'次へ':'この手順を省略')+'</button><button id="tutorial-skip">チュートリアルをスキップ（長押し）</button></div>';
  panel.querySelector("#tutorial-next").onclick=next;
  const skip=panel.querySelector("#tutorial-skip");
  let holdTimer=null,press=null;
  cancelSkipHold=()=>{
   if(holdTimer!==null)clearTimeout(holdTimer);
   holdTimer=null;press=null;skip.classList.remove("is-holding");
  };
  const hold=()=>{
   if(holdTimer!==null)return;
   skip.classList.add("is-holding");
   holdTimer=setTimeout(()=>{
    if(panel.hidden||progress.done){cancelSkipHold();return}
    generation++;pending=false;progress.done=true;progress.skipped=true;save();stop();
   },950);
  };
  skip.onclick=e=>e?.preventDefault();
  skip.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;press={x:e.clientX,y:e.clientY};hold()};
  skip.onpointermove=e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12)cancelSkipHold()};
  skip.onpointerup=skip.onpointercancel=skip.onpointerleave=skip.onblur=cancelSkipHold;
  skip.oncontextmenu=e=>e.preventDefault();
  skip.onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();if(!e.repeat)hold()}};
  skip.onkeyup=e=>{if(e.key===" "||e.key==="Enter")cancelSkipHold()};
 }
 // Native purchase dialogs use the top layer: keep the guide visible inside it.
 const host=document.querySelector('dialog[open]')||document.body;
 if(panel.parentNode!==host){host.append(panel);host.append(arrow)}
 let target=document.querySelector(step.selector);
 if(!target?.getClientRects().length&&step.fallback)target=document.querySelector(step.fallback);
 if(step.check==="battle"&&!target&&document.querySelector('.battle-arena')){next();return}
 if(highlight!==target){if(highlight)highlight.classList.remove("tutorial-target");highlight=null}
 if(!target||!target.getClientRects().length){panel.hidden=false;arrow.hidden=true;panel.style.cssText="width:min(340px,calc(100vw - 24px));left:12px;bottom:80px;top:auto";return}
 highlight=target;target.classList.add("tutorial-target");
 const rect=target.getBoundingClientRect();
 if(rect.top<0||rect.bottom>innerHeight||rect.left<0||rect.right>innerWidth){target.scrollIntoView({block:"center",inline:"nearest",behavior:"smooth"});return}
 panel.hidden=false;arrow.hidden=false;
 const width=Math.min(340,innerWidth-24),height=panel.offsetHeight||180;
 const below=rect.top<height+69;
 panel.style.bottom="auto";panel.style.width=width+"px";
 panel.style.left=Math.max(12,Math.min(innerWidth-width-12,rect.left+rect.width/2-width/2))+"px";
 panel.style.top=(below?Math.min(innerHeight-height-10,rect.bottom+61):Math.max(10,rect.top-height-61))+"px";
 arrow.dataset.direction=below?"up":"down";
 arrow.dataset.prompt=step.info?"":step.check==="gesture"?"なぞる":"タップ";
 arrow.textContent=below?"▲":"▼";
 arrow.style.left=Math.max(8,Math.min(innerWidth-78,rect.left+rect.width/2-35))+"px";
 arrow.style.top=(below?rect.bottom+4:rect.top-(arrow.offsetHeight||54)-4)+"px";
}
document.addEventListener("click",event=>{
 if(progress.done||pending||!window.assetsReady)return;
 const step=steps[progress.step];if(step.info||step.check==="gesture")return;
 const target=event.target.closest(step.selector);if(!target)return;
 const before=currentSave(),token=generation;pending=true;
 let attempts=0;
 function check(){
  if(token!==generation)return;
  const after=currentSave();
  const success=step.check==="save"?(window.gameSaveState?.().state==="saved"&&didComplete(step,before,after,target)):step.check==="order"?!!document.querySelector('dialog[open]'):step.check==="cancel"?!document.querySelector('dialog[open]'):didComplete(step,before,after,target);
  if(success){pending=false;next();return}
  if(++attempts<10)setTimeout(check,100);else pending=false;
 }
 setTimeout(check,100);
},true);
window.addEventListener("gesturecast",()=>{if(!progress.done&&steps[progress.step].check==="gesture"&&(currentSave().combat?.stats?.manualHits||0)>gestureBaseline)next()});
setInterval(update,250);
})();
