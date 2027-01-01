const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('dist/audio-feedback.js','utf8');
function harness({vibration=true,fail=false,readyState}={}){
 const handlers={},stored={},started=[],audios=[],pulses=[],requests=[];let contexts=0,now=1000000,timerId=0;const timers=new Map();class Clock extends Date{static now(){return now}}
 const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v}}),node=()=>({gain:param(),connect(){},disconnect(){}});
 class AC{constructor(){contexts++;this.state='running';this.currentTime=0;this.destination={}}createGain(){return node()}createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}}createMediaElementSource(){return node()}resume(){return Promise.resolve()}decodeAudioData(){return Promise.resolve({})}createBufferSource(){const n={...node(),start(...args){n.args=args;started.push(n)},stop(){n.stopped=true;n.onended?.()}};return n}}
 class Audio{constructor(src){this.src=src;this.paused=true;this.plays=0;audios.push(this)}play(){this.plays++;this.paused=false;return Promise.resolve()}pause(){this.paused=true}}
 const document={hidden:false,readyState,addEventListener(k,fn){handlers[k]=fn}},window={MushroomExpansion:globalThis.MushroomExpansion,document,AudioContext:AC,Audio,navigator:vibration?{vibrate:p=>{pulses.push(p);return true}}:{},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},fetch:(url)=>{requests.push(url);return fail?Promise.reject(Error('offline')):Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(2))})},setTimeout:(fn,ms=0)=>{const id=++timerId;timers.set(id,{at:now+ms,fn});return id},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(code,{window,Date:Clock,Promise,Map,Set});return {api:window.MushroomAudio,window,document,handlers,stored,started,audios,pulses,requests,advance(ms){const end=now+ms;let guard=0;while(++guard<1000){const found=[...timers].filter(([id,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!found)break;now=found[1].at;timers.delete(found[0]);found[1].fn()}now=end;},get contexts(){return contexts}};
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
test('audio waits for interaction, caches samples, bounds voices and does not restart scene',async()=>{
 const h=harness();h.api.play('hit');assert.equal(h.contexts,0);h.api.unlock();await flush();h.advance(100);await flush();const count=h.requests.length;h.api.scene('fight');assert.equal(h.audios.at(-1).src,'audio/bgm-battle.mp3?v=120');h.api.scene('fight');assert.equal(h.audios.at(-1).plays,1);
 for(const cue of ['click','navigate','confirm','coins','hit','critical','magic','barrier','heal','stage','reward'])h.api.play(cue);await flush();assert.ok(h.started.length>=9);assert.ok(h.started.filter(n=>!n.stopped).length<=4);assert.equal(h.requests.length,count);
 h.api.configure({musicVolume:9,soundVolume:-1});assert.equal(h.api.preferences().musicVolume,1);assert.equal(h.api.preferences().soundVolume,0);assert.ok(h.stored['mushroom-audio-v1']);
});
test('muting sound retains independent vibration and hidden tab pauses everything',async()=>{
 const h=harness();h.api.unlock();await flush();h.api.configure({sfx:false});h.api.play('ultimate',{haptic:30});assert.ok(h.pulses.includes(30));assert.equal(h.started.length,0);h.document.hidden=true;h.handlers.visibilitychange();assert.ok(h.audios.every(a=>a.paused));h.api.play('hit');await flush();assert.equal(h.started.length,0);h.api.configure({haptics:false});assert.equal(h.api.pulse(15),false);
});
test('missing vibration and failed downloads never block game UI',async()=>{
 const h=harness({vibration:false,fail:true});h.api.unlock();await h.api.preload();h.api.play('ultimate');await flush();assert.equal(h.api.supportsHaptics,false);assert.equal(h.api.pulse(),false);assert.match(h.api.settingsHTML(),/対応していません/);assert.equal(h.started.length,0);
});
test('every shipped recording has matching source license and content hash',()=>{
 const crypto=require('node:crypto'),manifest=JSON.parse(fs.readFileSync('dist/audio/credits.json'));assert.equal(manifest.length,65);for(const m of manifest){assert.equal(m.license,m.id.startsWith('bgm-')?'CC0-1.0':'SoundEffectLab-terms');assert.match(m.source,/^https:\/\/(soundeffect-lab.info|opengameart.org)\//);assert.equal(crypto.createHash('sha256').update(fs.readFileSync('dist/audio/'+m.file)).digest('hex'),m.sha256)}
});

test('harvest emits short sample strokes at a steady cadence and stops on release; result sequences cancel on leaving',async()=>{
 const h=harness();h.api.unlock();await flush();h.api.harvest(5);await flush();assert.equal(h.started.length,1);assert.deepEqual(h.started[0].args,[0,.08,.12]);h.advance(65);await flush();assert.equal(h.started.length,2);h.advance(65);await flush();assert.equal(h.started.length,3);h.api.stopHarvest();h.advance(600);await flush();assert.equal(h.started.length,3);
 h.api.sequence('target',4,90);h.advance(0);await flush();const count=h.started.length;assert.equal(count,4);h.api.scene('team');h.advance(1000);await flush();assert.equal(h.started.length,count);
});

test('all scenes select the appropriate music; rapid navigation pauses stale tracks and returning to a scene resumes its track',async()=>{
 const h=harness();const groups={home:['home','news','settings','defeat'],battle:['fight','eventFight'],trail:['story'],summon:['summon','summonReveal','blockReveal'],festival:['events'],guild:['eventHub','fusionReveal'],facilities:['jobs'],forge:['upgrade','branches'],garden:['herbs','potionShop'],quests:['daily','missions'],market:['shop','exchange'],rest:['team','victory','huntEnd','blessing']};
 for(const [track,views]of Object.entries(groups))for(const view of views)assert.equal(h.api.musicFor(view),track);assert.equal(h.api.musicFor('unknown'),'home');
 h.api.scene('jobs');assert.equal(h.audios.length,0);h.api.unlock();await flush();assert.equal(h.audios[0].src,'audio/bgm-facilities.mp3?v=120');h.api.scene('jobs');h.api.scene('upgrade');assert.equal(h.audios[0].plays,1);
 h.api.scene('team');const rest=h.audios.at(-1);rest.currentTime=12;h.api.unlock();h.advance(400);assert.equal(h.audios[0].paused,true);assert.equal(rest.paused,false);
 h.api.scene('fight');h.api.scene('summon');h.api.scene('team');h.advance(400);assert.ok(h.audios.filter(a=>!a.paused).length===1);assert.equal(rest.currentTime,12);assert.equal(rest.paused,false);
 h.document.hidden=true;h.handlers.visibilitychange();assert.ok(h.audios.every(a=>a.paused));h.document.hidden=false;h.handlers.visibilitychange();assert.equal(rest.paused,false);h.api.configure({bgm:false});assert.ok(h.audios.every(a=>a.paused));h.api.scene('jobs');assert.ok(h.audios.every(a=>a.paused));h.api.configure({bgm:true});assert.equal(h.audios[0].paused,false);
 const manifest=JSON.parse(fs.readFileSync('dist/audio/credits.json'));for(const name of Object.keys(groups))assert.equal(manifest.find(m=>m.id==='bgm-'+name).targetBpm,120);
});
test('event themes switch a single music track, preserve indoor music and restore the correct scene when events end',async()=>{
 const h=harness();h.api.scene('home');h.api.unlock();await flush();
 const magma={id:'magma',start:900000,end:2000000,active:true};
 h.api.setEventContext([magma]);assert.equal(h.audios.at(-1).src,'audio/bgm-home.mp3?v=120');
 h.api.scene('events');assert.equal(h.audios.at(-1).src,'audio/bgm-festival.mp3?v=120');
 h.api.scene('jobs');assert.equal(h.audios.at(-1).src,'audio/bgm-facilities.mp3?v=120');
 const star={id:'star',start:950000,end:2000000,active:true};
 h.api.setEventContext([magma,star]);assert.equal(h.api.eventMusic().id,'star');
 h.api.setEventContext([{...magma,start:950000},star]);assert.equal(h.api.eventMusic().id,'magma');
 h.api.setEventContext([{...magma,mega:true}]);h.api.scene('shop');assert.equal(h.api.eventMusic().mega,true);
 const battle=h.audios.find(a=>a.src==='audio/bgm-battle.mp3?v=120');
 h.advance(400);assert.equal(h.audios.filter(a=>!a.paused).length,1);assert.equal(battle.paused,false);
 h.api.setEventContext([]);h.advance(400);assert.equal(h.api.eventMusic(),null);
 assert.equal(h.audios.find(a=>a.src==='audio/bgm-market.mp3?v=120').paused,false);assert.equal(battle.paused,true);
 assert.equal(h.api.chooseEventMusic([{id:'magma',start:0,end:1}],1000000),null);assert.equal(h.api.chooseEventMusic([{id:'unknown'}]),null);assert.notEqual(h.api.musicForEvent('magma'),h.api.musicForEvent('star'));assert.notEqual(h.api.musicForEvent('magma'),h.api.musicForEvent('space'));const C=require('../dist/config.js');require('../dist/live-events.js');require('../dist/lucky-system.js');h.window.MushroomExpansion=globalThis.MushroomExpansion;for(const e of C.liveEvents)assert.ok(h.api.musicForEvent(e.id));assert.ok(h.api.musicForEvent('luckyday'));
});
test('startup preloads only the home track and first interaction cues before playback is allowed',async()=>{
 const h=harness({readyState:'interactive'});
 assert.equal(h.audios.length,1);
 assert.equal(h.audios[0].preload,'auto');
 assert.equal(h.audios[0].plays,0);
 assert.equal(h.contexts,0);
 assert.equal(h.requests.length,2);
 h.handlers.touchend();
 await flush();
 assert.equal(h.audios.length,1);
 assert.equal(h.audios[0].plays,1);
 assert.equal(h.requests.length,2);
});
