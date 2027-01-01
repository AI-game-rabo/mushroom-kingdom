let levelNoticeTimer=null,levelNoticeExitTimer=null,levelNoticeVersion=0;
function showLevelNotice(s){
 if(!s.levelReward)return;
 const key=MUSHROOM_CONFIG.saveKey+'-reward-seen',reward=s.levelReward;
 if(localStorage.getItem(key)===String(reward.to))return;
 const panel=document.getElementById('level-reward');if(!panel)return;
 clearTimeout(levelNoticeTimer);clearTimeout(levelNoticeExitTimer);const version=++levelNoticeVersion;
 panel.dataset.noticeState='visible';
 panel.innerHTML='<img class="level-up-icon" src="art/ui/player-level.png" alt="レベルアップ"><b>Lv.'+reward.from+' → '+reward.to+'</b>'+Object.entries(reward.rewards).map(([key,value])=>'<span><img src="'+({coins:'art/ui/coins.png',materials:'art/gem.svg',tickets:'art/ui/ticket.png'}[key])+'" alt="'+key+'"><b>+'+value+'</b></span>').join('')+'<button id="dismiss-level-reward" aria-label="閉じる">×</button>';
 globalThis.MushroomAudio?.play('levelup',{haptic:[20,30,20]});panel.hidden=false;localStorage.setItem(key,String(reward.to));
 const dismiss=()=>{if(version!==levelNoticeVersion)return;clearTimeout(levelNoticeTimer);panel.dataset.noticeState='leaving';levelNoticeExitTimer=setTimeout(()=>{if(version!==levelNoticeVersion)return;panel.hidden=true;panel.dataset.noticeState='hidden'},360)};
 panel.querySelector('button').onclick=dismiss;
 levelNoticeTimer=setTimeout(dismiss,4000);
}

const facilities=[['team','team','編成','PARTY','#285f9d'],['upgrade','upgrade','強化','TRAIN','#a55312'],['summon','summon','召喚','SUMMON','#684598'],['shop','shop','ショップ','SHOP','#34795b']];
document.querySelector('#facilities').innerHTML=facilities.map(([key,icon,name,en,color])=>`<button class="facility" data-game="${key}" style="--tile:${color}"><img src="art/ui/${icon}.png" alt=""><strong>${name}</strong><small>${en}</small></button>`).join('');
document.querySelector('#dock').innerHTML=[['home','ホーム'],['team','編成'],['story','討伐'],['jobs','バイト'],['shop','ショップ']].map(([id,n])=>`<button class="${id==='home'?'active':''}" data-game="${id}"><img src="art/ui/${id==='jobs'?'job':id}.png" alt="">${n}</button>`).join('');
document.addEventListener('click',e=>{const btn=e.target.closest('[data-game]');if(!btn||btn.disabled)return;window.openGame(btn.dataset.game,btn.dataset.eventId??(btn.dataset.index===undefined?null:Number(btn.dataset.index)))});
function sync(){syncLimitedBanners();const s=window.gameStats?.();if(!s)return;document.getElementById("player-level").textContent=s.playerLevel;
 for(const button of document.querySelectorAll('.camp-paths [data-unlock-level]')){
  const level=Number(button.dataset.unlockLevel),locked=s.playerLevel<level;
  if(button.disabled===locked)continue;
  button.disabled=locked;
  const status=button.querySelector('[data-camp-status]');
  if(locked)status.innerHTML='<span aria-hidden="true">🔒</span> プレイヤーLv.'+level+'で解放';
  else status.textContent=button.dataset.game==='herbs'?'薬草を採集':'技の特性を選ぶ';
 }
 const trail=window.gameTrailStatus?.();
 const trailLink=document.getElementById('home-trail');
 if(trail&&trailLink){
  trailLink.hidden=!trail.next&&!trail.claimable.length&&!trail.support;
  trailLink.querySelector('small').textContent=trail.support?'再挑戦支援を受け取れます':trail.claimable.length?'到達報酬を受け取れます':trail.next?'次の目標 '+trail.next.label+' クリア':'';
 }
 const base=(s.playerLevel-1)**2*MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;
 const next=s.playerLevel**2*MUSHROOM_CONFIG.playerProgression.xpPerLevelSquared;
 const meter=document.getElementById("player-xp");meter.max=next-base;meter.value=s.xp-base;meter.title="累計経験値 "+s.xp.toLocaleString();
 document.getElementById("player-xp-value").textContent=(s.xp-base).toLocaleString()+" / "+(next-base).toLocaleString();
 document.getElementById("hud-materials").textContent=s.materials.toLocaleString();
 document.getElementById("hud-gold").textContent=s.goldTickets.toLocaleString();
 showLevelNotice(s);
for(const k of ['coins','tickets'])document.getElementById(k).textContent=s[k].toLocaleString('ja-JP');const config=window.MUSHROOM_CONFIG;
 const stage=config.stages[s.stage-1];
 document.querySelector('.hero h1').textContent=stage.name;
 document.querySelector('.chapter b').textContent=String(Number(stage.label.split("-")[0])).padStart(2,'0');
 document.querySelector('#stage').textContent=stage.label;
 const badges=window.gameBadges();
 for(const el of document.querySelectorAll("[data-badge]")){
  const value=badges[el.dataset.badge]||0;
  el.hidden=value===0;el.textContent=String(value);
  el.setAttribute("aria-label","受け取れる報酬 "+value+"件");
 }
 const activeEvents=window.MushroomEvents.current();
 const guild=document.getElementById('guild-open');
 if(guild&&window.MushroomExpansion){
  const rooms=window.MushroomExpansion.opened(),key=rooms.map(e=>e.key).join('|');
  guild.hidden=!rooms.length;
  if(guild.dataset.key!==key){
   guild.dataset.key=key;
   guild.innerHTML=rooms.map(e=>`<button data-game="eventHub" data-event-id="${e.id}" style="background-image:url(${e.art})"><small>特設施設　開館中</small><strong>${e.name}</strong><b>入る</b></button>`).join('');
  }
 }
 const eventContainer=document.querySelector('#events');
 eventContainer.innerHTML=activeEvents.length?activeEvents.map(e=>`<button class="eventcard" data-game="events" data-event-id="${e.id}" style="--event:url(${e.art});--tint:#ffdf8c;background-size:cover;background-position:center"><span class="event-period-chip">${e.duration===1440?'1日':e.duration+'分'}更新</span><small>開催中　${new Date(e.end).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})}まで</small><strong>${e.name}</strong></button>`).join(''):'<button class="eventcard" data-game="events" style="--event:url(art/forest.svg);--tint:#ffdf8c"><strong>イベント予定を見る</strong></button>';
}

window.addEventListener('gamechange',sync);sync();



document.addEventListener("dblclick",event=>event.preventDefault(),{passive:false});

let saveIndicatorTimer;
window.onSaveStatus=state=>{
 const indicator=document.getElementById("autosave-indicator"),label=document.getElementById("autosave-text");
 clearTimeout(saveIndicatorTimer);
 if(state.state==="pending"){indicator.dataset.state="pending";label.textContent="セーブ待機";return}
 if(state.state==="error"){indicator.dataset.state="error";label.textContent="保存失敗";return}
 if(state.state==="saving"){indicator.dataset.state="saving";label.textContent="保存中";return}
 saveIndicatorTimer=setTimeout(()=>{
  indicator.dataset.state=state.state;
  label.textContent=state.state==="saved"?"保存済み":"オートセーブ";
  indicator.title=state.time?new Date(state.time).toLocaleString("ja-JP"):"";
 },500);
};
window.onSaveStatus(window.gameSaveState());

window.updateGameViewport=()=>{
 const page=document.getElementById("game-page"),fight=!page?.hidden&&page?.dataset.view==="fight";
 const reveal=!page?.hidden&&["summonReveal","blockReveal"].includes(page?.dataset.view);
 const revealing=reveal&&!document.body.classList.contains("reveal-screen-active");
 document.body.classList.toggle("reveal-screen-active",reveal);
 const entering=fight&&!document.body.classList.contains("battle-screen-active");
 document.body.classList.toggle("battle-screen-active",fight);
 if(entering||revealing)window.scrollTo(0,0);
 const dock=Math.ceil(document.querySelector(".dock").getBoundingClientRect().height);
 document.documentElement.style.setProperty("--menu-space",(dock+18)+"px");
 if(!fight&&!reveal)return;
 const top=document.querySelector(".top").getBoundingClientRect().height;
 const hud=document.querySelector(".player-hud").getBoundingClientRect().height;

 const viewport=window.visualViewport?.height||window.innerHeight;
 document.documentElement.style.setProperty("--reveal-height",Math.max(120,Math.floor(viewport-top-hud-dock-6))+"px");
 document.documentElement.style.setProperty("--battle-height",Math.max(140,Math.floor(viewport-top-hud-dock-10))+"px");
};
window.addEventListener("resize",window.updateGameViewport);
window.visualViewport?.addEventListener("resize",window.updateGameViewport);
if(window.ResizeObserver){
 const observer=new ResizeObserver(window.updateGameViewport);
 for(const element of document.querySelectorAll(".top,.player-hud,.dock"))observer.observe(element);
}

window.updateGameViewport();
let homeStageSignature="";
function syncHomeStages(){
 const legends=MushroomEvents.legendCurrent(),events=MushroomEvents.stageCurrent();
 const signature=[...legends,...events].map(e=>e.key).join("|");
 if(signature===homeStageSignature)return;
 homeStageSignature=signature;
 const card=(e,legend)=>'<button class="stage-home-card '+(legend?'legend-card':'event-stage-home')+'" '+(legend?'data-legend-stage':'data-event-stage')+'="'+e.id+'"><img src="'+(legend?e.art:e.cover)+'" alt=""><span><strong>'+e.name+'</strong><time class="live-countdown" data-until="'+e.end+'">'+String(Math.floor((e.end-Date.now())/60000)).padStart(2,'0')+':00</time></span></button>';
 document.getElementById('home-legend-stages').innerHTML=legends.map(e=>card(e,true)).join('');
 document.getElementById('home-event-stages').innerHTML=events.map(e=>card(e,false)).join('');
}
document.addEventListener('click',event=>{
 const legend=event.target.closest('[data-legend-stage]');
 if(legend){window.startLegendStage(legend.dataset.legendStage);return}
 const stage=event.target.closest('[data-event-stage]');
 if(stage)window.startEventStage(stage.dataset.eventStage);
});
window.addEventListener('stagechange',syncHomeStages);
window.addEventListener('gamechange',syncHomeStages);
syncHomeStages();

var limitedBannerSignature;
function syncLimitedBanners(){
 const api=globalThis.MushroomLucky||window.MushroomLucky,section=document.getElementById('home-limited');if(!section||!api?.activeLimitedBanners)return;
 const banners=api.activeLimitedBanners(),signature=banners.map(b=>b.id+":"+b.endsAt).join('|');if(signature===limitedBannerSignature)return;limitedBannerSignature=signature;section.hidden=!banners.length;
 document.getElementById('home-limited-count').textContent=banners.length+'件開催中';
 document.getElementById('home-limited-banners').innerHTML=banners.map(b=>'<article class="limited-banner-card" data-theme="'+b.id+'"><header class="bill-title"><h3>'+b.name+'</h3>'+(b.endsAt?'<time class="live-countdown limited-until" data-until="'+b.endsAt+'">'+limitedCountdown(b.endsAt)+'</time>':'')+'</header><div class="limited-cover"><img src="'+b.cover+'" width="2172" height="724" alt="'+b.name+'"></div><div class="limited-banner-footer"><div><small>イベントチケットで召喚</small></div><button class="limited-draw" data-open-banner="'+b.id+'" aria-label="'+b.name+'の召喚画面へ"><img src="art/ui/summon.png" alt="">引く</button></div><i class="limited-gem" aria-hidden="true"></i></article>').join('');
}
function limitedCountdown(until){const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));return String(Math.floor(seconds/3600)).padStart(2,'0')+':'+String(Math.floor(seconds%3600/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
document.addEventListener('click',event=>{const button=event.target.closest('[data-open-banner]');if(button)window.openSummonBanner?.(button.dataset.openBanner)});
window.addEventListener('gamechange',syncLimitedBanners);window.addEventListener('focus',syncLimitedBanners);syncLimitedBanners();
