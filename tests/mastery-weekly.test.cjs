const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js');
const monday=Date.parse('2026-12-28T00:00:00+09:00');
test('119 to 120 unlocks mastery, numbers and combat power; growth continues to 250 and 251 is impossible',()=>{
 const s=g.initial();s.levels[19]=119;s.coins=1e9;s.materials=1e9;const before={atk:g.power(s,19),hp:g.vitality(s,19),cp:g.combatPower(s,19)};
 g.upgrade(s,19,monday);assert.equal(s.levels[19],120);assert.equal(C.upgrade.maxLevel,250);assert.ok(g.power(s,19)>before.atk*2);assert.ok(g.vitality(s,19)>before.hp*2);assert.ok(g.combatPower(s,19)>before.cp*2);assert.equal(g.skillStats(s,19,monday).slash.normal,Math.round(g.power(s,19)*3.1));
 g.upgrade(s,19,monday);assert.equal(s.levels[19],121);assert.ok(g.power(s,19)>before.atk*2);s.levels[19]=249;g.upgrade(s,19,monday);assert.equal(s.levels[19],250);
 const stored=JSON.stringify(s);assert.throws(()=>g.upgrade(s,19,monday));assert.equal(JSON.stringify(s),stored);E.normalize(s);assert.equal(s.levels[19],250);
 const legacy=g.initial();legacy.levels[19]=700;legacy.claims['wins-100']=true;E.normalize(legacy);assert.equal(legacy.levels[19],250);assert.equal(legacy.claims['wins-100'],true);
});
test('all existing and thirty new permanent missions are attainable within the level cap and keep claims',()=>{
 assert.equal(C.missions.filter(m=>m.id.startsWith('permanent-')).length,30);assert.equal(C.missions.length,141);assert.equal(new Set(C.missions.map(m=>m.id)).size,141);assert.ok(C.missions.filter(m=>m.metric==='characterLevel').every(m=>m.goal<=C.upgrade.maxLevel));
 const s=g.initial();s.levels[19]=180;g.claimMission(s,'permanent-characterLevel-120',monday);const saved=JSON.parse(JSON.stringify(s));assert.throws(()=>g.claimMission(saved,'permanent-characterLevel-120',monday+14*86400000));assert.equal(saved.claims['permanent-characterLevel-120'],true);
});
test('week boundaries are Monday midnight JST and old weekly claims cannot be repeated or claimed after expiry',()=>{
 assert.equal(E.weekWindow(monday).start,monday);assert.equal(E.weekWindow(monday-1).end,monday);const end=monday+7*86400000;assert.equal(E.weekWindow(end-1).start,monday);assert.equal(E.weekWindow(end).start,end);
 const s=g.initial(),missions=g.allMissions(s,monday).filter(m=>m.id.includes('-weekly-'));assert.equal(missions.length,75);assert.ok(missions.every(m=>m.end===end));const target=missions.find(m=>m.metric==='eventWins'&&m.goal===20);
 assert.throws(()=>g.claimMission(s,target.id,monday));for(let i=0;i<20;i++)E.recordProgress(s,'eventWins',monday);assert.equal(g.missionProgress(s,target),20);g.claimMission(s,target.id,monday);const raw=JSON.stringify(s);assert.throws(()=>g.claimMission(s,target.id,monday));assert.equal(JSON.stringify(s),raw);assert.throws(()=>g.claimMission(s,target.id,end));
 const next=g.allMissions(s,end).find(m=>m.id.endsWith('weekly-eventWins-10'));assert.notEqual(next.id,target.id);assert.equal(g.missionProgress(s,next),0);for(let i=0;i<20;i++)E.recordProgress(s,'eventWins',end);g.claimMission(s,next.id,end);assert.equal(s.eventTickets,2);assert.equal(s.claims[target.id],true);assert.equal(s.claims[next.id],true);
});
test('weekly counters collect only actions in their own week and survive serialization',()=>{
 let s=g.initial();for(const metric of ['wins','pulls','upgrades','eventWins','legendWins'])E.recordProgress(s,metric,monday-1);s=JSON.parse(JSON.stringify(s));for(const m of g.allMissions(s,monday).filter(m=>m.weekly))assert.equal(g.missionProgress(s,m),0);
 for(let i=0;i<60;i++)E.recordProgress(s,'wins',monday);const m=g.allMissions(s,monday).find(m=>m.id.endsWith('weekly-wins-30'));g.claimMission(s,m.id,monday);assert.ok(s.coins>C.initial.coins);
});
test('mastery effects add a halo and more particles, lightweight mode keeps the particle limit',()=>{
 let count=0;const make=()=>({style:{setProperty(){}},children:[],setAttribute(){},querySelector(){return {textContent:''}},append(n){this.children.push(n)},remove(){}});const ctx={document:{createElement:make},setTimeout(){}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/gesture-input.js','utf8'),ctx);const host=make();
 for(const mastered of [false,true])ctx.MushroomGesture.effect(host,{kind:'ultimate',name:'技',mastered});assert.equal(host.children[0].children.length,72);assert.equal(host.children[1].children.length,109);assert.match(host.children[1].className,/fx-mastery/);ctx.MushroomGesture.effect(host,{kind:'ultimate',name:'技',mastered:true},true);assert.equal(host.children[2].children.length,9);
});
