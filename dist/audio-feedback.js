/* Existing recordings; per-source licenses: audio-credits.html */
(function(w){'use strict';
const d=w.document,key='mushroom-audio-v1',defaults={bgm:true,sfx:true,haptics:true,musicVolume:.25,soundVolume:.6};
let prefs={...defaults};try{const saved=JSON.parse(w.localStorage.getItem(key)||'{}');for(const k of ['bgm','sfx','haptics'])if(typeof saved[k]==='boolean')prefs[k]=saved[k];for(const k of ['musicVolume','soundVolume'])if(Number.isFinite(saved[k]))prefs[k]=Math.max(0,Math.min(1,saved[k]));}catch(_){}
let ctx,master,musicBus,soundBus,unlocked=false,current='home',lastPulse=0,eventTheme=null,viewKey='',sequenceVersion=0,harvestPending=0,harvestTimer=null;
const buffers=new Map(),voices=new Set(),last=new Map(),tracks=new Map();
const musicScenes=Object.freeze({eventHub:'guild',fusionReveal:'guild',home:'home',news:'home',settings:'home',story:'trail',fight:'battle',eventFight:'battle',summon:'summon',summonReveal:'summon',blockReveal:'summon',events:'festival',jobs:'facilities',upgrade:'forge',herbs:'garden',daily:'quests',team:'rest',shop:'market',exchange:'market',potionShop:'garden',branches:'forge',missions:'quests',result:'rest',victory:'rest',defeat:'home',huntEnd:'rest',blessing:'rest'});
const musicFor=view=>musicScenes[view]||'home';
const eventTracks=Object.freeze({orange:'festival',strawberry:'festival',candy:'festival',rainbowdragon:'festival',research:'facilities',star:'rest',magma:'battle',space:'summon',luck2:'home',luck4:'summon',luck8:'battle',rewards:'home',rewards3:'rest',refund:'facilities',spore:'rest',goldmissions:'summon',legendary:'battle',herbmarket:'rest',smithfestival:'facilities',jobrush:'facilities',trainingfestival:'home',guardiansblessing:'rest',precisionfestival:'summon',mutationfossil:'summon',luckyblocks:'summon',packfestival:'home',luckyday:'rest'});
const eventPriority={luckyday:100,space:95,magma:90,luck8:88,legendary:85,star:80,goldmissions:75,mutationfossil:70,luckyblocks:65};
const musicForEvent=id=>typeof eventTracks[id]==='string'?eventTracks[id]:(w.MushroomExpansion?.get(id)?.music||null);
function chooseEventMusic(events,now=Date.now()){
 const candidates=(Array.isArray(events)?events:[]).filter(e=>e&&musicForEvent(e.id)&&e.active!==false&&(e.start??-Infinity)<=now&&(e.end??Infinity)>now).slice().sort((a,b)=>Number(!!b.mega)-Number(!!a.mega)||(b.start||0)-(a.start||0)||(eventPriority[b.id]||0)-(eventPriority[a.id]||0)||String(a.id).localeCompare(String(b.id)));
 const selected=candidates[0];return selected?{id:selected.id,track:musicForEvent(selected.id),start:selected.start||0,mega:!!selected.mega}:null;
}
function resolvedMusic(view){
 const sceneTrack=musicFor(view);
 if(eventTheme?.mega)return eventTheme.track;
 return sceneTrack;
}
function setEventContext(events){eventTheme=chooseEventMusic(events);const name=resolvedMusic(viewKey||'home');if(name!==current){current=name;updateMusic();}}
const cues='click navigate confirm error coins equip slash hit critical barrier magic ultimate chain heal harvest reward levelup victory defeat summonStart revealCommon revealRare revealLegendary revealSecret rebirth evolve blessing stage swap target break hurt brew'.split(' ');
const selectionCues=new Set(['workSite','missionTab','banner','pick']);
const successCues=new Set(['buy','claim','dailyClaim','collect','assign','jobUpgrade','branchPick','equip','unequip','applyFossil','festivalAdvent','festivalCode','startFusion','claimFusion','brew','manualSave']);
const extraCues=new Set([...selectionCues,...successCues].map(action=>'ui-'+action));
function setup(){if(ctx)return ctx;const AC=w.AudioContext||w.webkitAudioContext;if(!AC)return null;try{ctx=new AC();master=ctx.createDynamicsCompressor();master.threshold.value=-10;master.knee.value=10;master.ratio.value=8;master.attack.value=.001;master.release.value=.15;const output=ctx.createGain();output.gain.value=.55;master.connect(output);output.connect(ctx.destination);musicBus=ctx.createGain();soundBus=ctx.createGain();musicBus.connect(master);soundBus.connect(master);applyVolumes();return ctx}catch(_){return null}}
function applyVolumes(){if(musicBus)musicBus.gain.value=prefs.bgm?prefs.musicVolume*.46:0;if(soundBus)soundBus.gain.value=prefs.sfx?prefs.soundVolume*.48:0;for(const t of tracks.values())if(!t.node)t.audio.volume=prefs.bgm?prefs.musicVolume*.46:0;}
const startupSounds=new Map();
function fetchSound(cue){
 return w.fetch('audio/'+cue+'.mp3?v=soundlab-3',{cache:'force-cache'}).then(response=>{
  if(!response.ok)throw Error('audio');
  return response.arrayBuffer();
 });
}
function load(cue){
 if((!cues.includes(cue)&&!extraCues.has(cue))||!ctx)return Promise.resolve(null);
 if(!buffers.has(cue)){
  const bytes=startupSounds.get(cue)||fetchSound(cue);
  startupSounds.delete(cue);
  buffers.set(cue,bytes.then(data=>data?ctx.decodeAudioData(data):null).then(buffer=>{
   if(!buffer)buffers.delete(cue);
   return buffer;
  }).catch(()=>{buffers.delete(cue);return null}));
 }
 return buffers.get(cue);
}
function pulse(pattern=12){const now=Date.now();if(!prefs.haptics||!unlocked||d.hidden||!w.navigator?.vibrate||now-lastPulse<100)return false;lastPulse=now;try{return w.navigator.vibrate(pattern)}catch(_){return false}}
function play(cue,options={}){
 if(options.haptic)pulse(options.haptic);
 if(!unlocked||!prefs.sfx||d.hidden||!ctx)return;
 const now=Date.now(),gap=cue==='harvest'?55:cue==='hit'?85:options.rapid?65:100;
 if(now-(last.get(cue)||0)<gap)return;
 last.set(cue,now);
 load(cue).then(buffer=>{
  if(!buffer||Date.now()-now>400||!prefs.sfx||d.hidden||ctx.state!=='running')return;
  const offset=options.offset||0;
  const available=(buffer.duration||1)-offset;
  if(available<=0)return;
  if(voices.size>=4){
   const oldest=voices.values().next().value;
   try{oldest.stop()}catch(_){}
   voices.delete(oldest);
  }
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  const volume=Math.min(.46,Math.max(0,options.volume??.46));
  const at=ctx.currentTime;
  const length=options.duration?Math.min(options.duration,available):null;
  node.buffer=buffer;
  if(node.playbackRate)node.playbackRate.value=options.rate||1;
  gain.gain.value=volume;
  if(gain.gain.setValueAtTime&&gain.gain.linearRampToValueAtTime){
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(volume,at+.006);
   if(length){
    const end=at+length/(options.rate||1);
    gain.gain.setValueAtTime(volume,Math.max(at+.006,end-.015));
    gain.gain.linearRampToValueAtTime(0,Math.max(at+.007,end));
   }
  }
  node.connect(gain);gain.connect(soundBus);voices.add(node);
  node.onended=()=>{voices.delete(node);node.disconnect();gain.disconnect()};
  if(length)node.start(0,offset,length);else node.start();
 });
}
function stopHarvest(){harvestPending=0;if(harvestTimer!==null)w.clearTimeout(harvestTimer);harvestTimer=null;}
function harvest(count=1){
 if(!unlocked||d.hidden)return;harvestPending=Math.min(5,harvestPending+Math.max(1,count));if(harvestTimer!==null)return;
 function next(){harvestTimer=null;if(!harvestPending||d.hidden)return;harvestPending--;play('harvest',{volume:.45,rate:1+(Math.random()-.5)*.12,duration:.12,offset:.08,haptic:8});harvestTimer=w.setTimeout(next,65)}next();
}
function sequence(cue,count=1,gap=100){const version=sequenceVersion;count=Math.min(10,count);for(let i=0;i<count;i++)w.setTimeout(()=>{if(version===sequenceVersion&&!d.hidden)play(cue,{volume:.23,rapid:true})},i*Math.max(70,gap));}
function stopEffects(){stopHarvest();sequenceVersion++;for(const n of voices)try{n.stop()}catch(_){}voices.clear();try{w.navigator?.vibrate?.(0)}catch(_){}}
function track(name,warm=false){
 if(!w.Audio)return null;
 try{
  let t=tracks.get(name);
  if(!t){
   const audio=new w.Audio();
   audio.loop=true;
   audio.preload=warm?'auto':'none';
   audio.src='audio/bgm-'+name+'.mp3?v=120';
   t={audio,node:null,gain:null};
   tracks.set(name,t);
  }
  if(ctx&&!t.node){
   t.audio.volume=1;
   t.node=ctx.createMediaElementSource(t.audio);
   t.gain=ctx.createGain();t.gain.gain.value=0;
   t.node.connect(t.gain);t.gain.connect(musicBus);
  }
  applyVolumes();
  return t;
 }catch(_){return null;}
}
let activeTrack=null,musicFade=null;
function updateMusic(){
 if(!unlocked||d.hidden||!prefs.bgm){
  if(musicFade!==null)w.clearTimeout(musicFade);
  musicFade=null;activeTrack=null;
  for(const t of tracks.values())t.audio.pause();
  return;
 }
 const next=track(current);
 if(!next)return;
 if(next!==activeTrack){
  if(musicFade!==null)w.clearTimeout(musicFade);
  const previous=activeTrack;
  activeTrack=next;
  for(const t of tracks.values()){
   const fade=t===previous&&!!t.gain&&!!next.gain;
   if(t.gain){
    t.gain.gain.cancelScheduledValues(ctx.currentTime);
    if(t!==next&&!fade)t.gain.gain.value=0;
    t.gain.gain.setTargetAtTime(t===next?1:0,ctx.currentTime,.045);
   }
   if(t!==next&&!fade)t.audio.pause();
  }
  musicFade=previous?w.setTimeout(()=>{
   if(previous!==activeTrack)previous.audio.pause();
   musicFade=null;
  },180):null;
 }
 if(next.audio.paused){try{next.audio.play()?.catch(()=>{})}catch(_){}}
}
function scene(view){if(viewKey!==view){viewKey=view;sequenceVersion++;stopHarvest()}const name=resolvedMusic(view);if(current===name)return;current=name;updateMusic();}
let soundWarmupStarted=false;
function unlock(){
 setup();unlocked=true;
 if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
 updateMusic();
 if(ctx&&!soundWarmupStarted){
  soundWarmupStarted=true;
  for(const cue of ['click','navigate'])load(cue);
  w.setTimeout(()=>{if(prefs.sfx)for(const cue of cues)load(cue);},100);
 }
}
function configure(update){for(const k of Object.keys(defaults))if(k in update){if(typeof defaults[k]==='boolean')prefs[k]=!!update[k];else if(Number.isFinite(Number(update[k])))prefs[k]=Math.max(0,Math.min(1,Number(update[k])))}try{w.localStorage.setItem(key,JSON.stringify(prefs))}catch(_){}applyVolumes();if(!prefs.sfx)stopEffects();if(!prefs.haptics)try{w.navigator?.vibrate?.(0)}catch(_){}updateMusic();}
function settingsHTML(){return '<section class="audio-settings"><h3>サウンド・振動</h3><small>場面・施設に合わせてBGMが自動で切り替わります。</small>'+[['bgm','BGM','musicVolume'],['sfx','効果音','soundVolume']].map(([k,label,v])=>'<div class="audio-setting"><label><input type="checkbox" data-audio="'+k+'" '+(prefs[k]?'checked':'')+'>'+label+'</label><input aria-label="'+label+'の音量" type="range" min="0" max="100" value="'+Math.round(prefs[v]*100)+'" data-audio="'+v+'"></div>').join('')+'<label class="audio-setting"><span>振動</span><input type="checkbox" data-audio="haptics" '+(prefs.haptics?'checked':'')+'></label><small>'+(w.navigator?.vibrate?'対応端末で振動します。':'このブラウザは振動に対応していません。')+'</small><div class="g-actions"><button type="button" data-audio-test>音を試す</button><a href="audio-credits.html" target="_blank" rel="noopener">音源・ライセンス</a></div></section>';}
if(typeof d.readyState==='string'&&!d.hidden){
 if(prefs.bgm)track(current,true);
 if(prefs.sfx)for(const cue of ['click','navigate'])startupSounds.set(cue,fetchSound(cue).catch(()=>null));
}
d.addEventListener('pointerdown',unlock,{passive:true,capture:true});
d.addEventListener('pointerup',unlock,{passive:true,capture:true});
d.addEventListener('touchend',unlock,{passive:true,capture:true});
d.addEventListener('keydown',unlock,{capture:true});
d.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&!b.disabled){unlock();const action=b.dataset?.do;
 if(selectionCues.has(action))play('ui-'+action,{volume:.46});
 else if(!successCues.has(action))play(b.matches?.('[data-game],[data-do="go"]')?'navigate':'click');
 pulse(8)}if(e.target.closest?.('[data-audio-test]')){unlock();play('reward',{haptic:[15,35,15]})}});
d.addEventListener('input',e=>{const k=e.target.dataset?.audio;if(k)configure({[k]:e.target.type==='checkbox'?e.target.checked:Number(e.target.value)/100})});
d.addEventListener('visibilitychange',()=>{if(d.hidden){stopEffects();updateMusic()}else if(unlocked){ctx?.resume().catch(()=>{});updateMusic()}});
w.MushroomAudio={musicForEvent,chooseEventMusic,setEventContext,eventMusic:()=>eventTheme?{...eventTheme}:null,musicFor,play,pulse,scene,sequence,harvest,stopHarvest,configure,settingsHTML,unlock,preload:()=>{setup();return Promise.all(cues.map(load))},preferences:()=>({...prefs}),supportsHaptics:!!w.navigator?.vibrate};
})(window);
