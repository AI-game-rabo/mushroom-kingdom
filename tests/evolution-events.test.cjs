const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js"),E=require("../dist/live-events.js"),g=require("../dist/game.js");
const epoch=c.liveEventSettings.epoch,minute=n=>epoch+n*60000;
const when=require("./helpers/event-time.cjs")(c,E);
test("normal characters evolve at exact level thresholds",()=>{
 const s=g.initial(),i=19;
 for(const [level,form]of [[9,1],[10,2],[29,2],[30,3],[80,3],[119,3],[120,4]]){
  s.levels[i]=level;assert.equal(g.evolutionStage(s,i),form);
 }
 s.levels[i]=9;const before=g.power(s,i);s.levels[i]=10;assert.ok(g.power(s,i)>before*1.15);
});
test("secret fourth form consumes only designated duplicate copies and only once",()=>{
 const s=g.initial(),i=c.characters.findIndex(x=>x.id==="music1"),req=c.evolution.requirements.music1;
 s.levels[i]=120;assert.equal(g.evolutionStage(s,i),3);
 assert.throws(()=>g.evolveSecret(s,i));
 s.duplicateCounts[req.commonId]=req.copies-1;assert.throws(()=>g.evolveSecret(s,i));
 assert.equal(s.duplicateCounts[req.commonId],req.copies-1);
 s.duplicateCounts[req.commonId]=req.copies;
 const before=g.power(s,i);g.evolveSecret(s,i);
 assert.equal(g.evolutionStage(s,i),4);assert.ok(g.power(s,i)>before);
 assert.equal(s.duplicateCounts[req.commonId],0);
 assert.equal(s.levels[c.characters.findIndex(x=>x.id===req.commonId)],1);
 assert.throws(()=>g.evolveSecret(s,i));
});
test("common duplicates add evolution stock while retaining duplicate material rewards",()=>{
 const s=g.initial(),banner=c.banners[0];
 const commons=c.characters.filter(x=>x.rarity==="common");
 const index=commons.findIndex(x=>x.id==="benitsubu");
 for(let n=0;n<3;n++){
  const randoms=[0,(index+.1)/commons.length,.99,.99,.99];
  const result=g.drawCharacter(s,banner,()=>randoms.shift(),minute(40));
  assert.equal(result.dupe,true);
 }
 assert.equal(s.duplicateCounts.benitsubu,3);
 assert.equal(s.materials,c.initial.materials+c.duplicateMaterials*3);
});
test("frequent overlapping events and strongest reward multiplier with space bonus",()=>{
 for(let n=0;n<180;n++)assert.ok(E.current(minute(n)).length<=E.eventLimit(minute(n)));
 const s=g.initial(),st=c.stages[0];s.mutations.benitsubu={space:true};
 const rewards=g.battleRewards(s,0,[19,null,null],when("rewards3"));
 assert.equal(rewards.coins,Math.round(st.coins*3*1.25));
 assert.equal(rewards.materials,st.materials*3);assert.equal(rewards.xp,Math.round(st.xp*3*(E.has("trainingfestival",when("rewards3"))?1.5:1)));
 assert.equal(g.battleRewards(s,0,[19,19,null],when("rewards3")).coins,rewards.coins);
 const active=g.initial(),inactive=g.initial();
 const yes=g.drawCharacter(active,c.banners[0],()=>.05,when("space"));
 const no=g.drawCharacter(inactive,c.banners[0],()=>.05,when("space",false));
 assert.equal(yes.mutation.space,true);assert.equal(!!no.mutation.space,false);
});
test("temporary gold missions track their own event and expire at the boundary",()=>{
 const s=g.initial(),now=when("goldmissions");
 const mission=g.allMissions(s,now).find(m=>m.eventKey&&!m.weekly&&m.metric==="wins");
 assert.ok(mission);assert.throws(()=>g.claimMission(s,mission.id,now));
 for(let n=0;n<mission.goal;n++)E.recordProgress(s,"wins",now);
 g.claimMission(s,mission.id,now);assert.equal(s.goldTickets,1);
 assert.throws(()=>g.claimMission(s,mission.id,now));
 const pulls=g.allMissions(s,now).find(m=>m.eventKey&&!m.weekly&&m.metric==="pulls");
 for(let n=0;n<5;n++)E.recordProgress(s,"pulls",now);
 assert.throws(()=>g.claimMission(s,pulls.id,mission.end));
 assert.equal(s.goldTickets,1);
 const next=g.allMissions(s,when("goldmissions",true,mission.end)).find(m=>m.eventKey&&!m.weekly&&m.metric==="wins");
 assert.notEqual(next.id,mission.id);assert.equal(g.missionProgress(s,next),0);
});
test('secret fourth form rejects level119 even with enough copies and unlocks exactly at120',()=>{const s=g.initial(),i=c.characters.findIndex(x=>x.id==='music1'),req=c.evolution.requirements.music1;s.levels[i]=119;s.duplicateCounts[req.commonId]=req.copies;const before=JSON.stringify(s);assert.throws(()=>g.evolveSecret(s,i));assert.equal(JSON.stringify(s),before);s.levels[i]=120;g.evolveSecret(s,i);assert.equal(g.evolutionStage(s,i),4)});
