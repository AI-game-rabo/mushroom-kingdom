const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),L=require('../dist/lucky-system.js');require('../dist/game.js');
test('events use only 5, 15, 20, 25, 40 minute or full-day durations with stable expiry',()=>{
 const allowed=new Set([5,15,20,25,1440]),seen=new Set();
 for(let n=0;n<7*24*12;n++){
  const now=C.liveEventSettings.epoch+n*300000,list=E.current(now);assert.equal(list.length,E.eventLimit(now));assert.equal(new Set(list.map(e=>e.id)).size,list.length);assert.deepEqual(list,E.current(now+1));
  for(const e of list){assert.ok((e.id==="rainbowdragon"||e.id==="candy"||e.id==="orange")?e.duration===40:allowed.has(e.duration));seen.add(e.duration);assert.equal(e.end-e.start,e.duration*60000);assert.ok(e.start<=now&&now<e.end);assert.ok(E.current(e.end-1).some(v=>v.key===e.key),'event must remain until its stated expiry: '+e.id);assert.ok(!E.current(e.end).some(v=>v.key===e.key))}
 }
 for(let n=0;n<90;n++){const now=C.liveEventSettings.epoch+n*86400000,day=L.luckyDay(now);if(day){const e=E.current(now).find(e=>e.id==='luckyday');assert.equal(e.end-e.start,86400000);assert.equal(e.duration,1440);seen.add(e.duration);break}}
 assert.deepEqual([...seen].sort((a,b)=>a-b),[5,15,20,25,40,1440]);
});
test('limited banners are within their actual period and never include permanent themes',()=>{
 for(const now of [C.newYear.startAt-1,C.newYear.startAt,C.newYear.endAt-1,C.newYear.endAt]){
  const list=L.activeLimitedBanners(now);assert.ok(list.every(b=>!['music','god'].includes(b.id)));assert.equal(list.some(b=>b.id==='newyear'),now>=C.newYear.startAt&&now<C.newYear.endAt);assert.equal(list.some(b=>b.id==='luckyblock'),!!L.luckyDay(now));for(const b of list){assert.ok(b.endsAt>now);assert.ok(fs.existsSync('dist/'+b.cover))}
 }
});
test('home places announcements and facilities alongside their related sections',()=>{
 const html=fs.readFileSync('dist/index.html','utf8');
 const order=['class="camp-paths"','id="online-open"','id="home-event-stages"','id="home-limited"','id="guild-open"','class="event-ledger"'];
 const offsets=order.map(marker=>html.indexOf(marker));
 assert.ok(offsets.every((offset,i)=>offset>=0&&(i===0||offset>offsets[i-1])));
 assert.match(html,/id="home-limited-banners"/);
 assert.match(html,/data-game="herbs" data-unlock-level="10" disabled/);
 assert.match(html,/data-game="branches" data-unlock-level="20" disabled/);
});
