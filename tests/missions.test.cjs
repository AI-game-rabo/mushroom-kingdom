const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js");require("../dist/live-events.js");const g=require("../dist/game.js");
test("141 unique missions cover the original goal types and new activities",()=>{
 assert.equal(c.missions.length,141);assert.equal(new Set(c.missions.map(m=>m.id)).size,141);
 assert.equal(c.missions.filter(m=>m.id.startsWith("expedition-")).length,50);
 assert.equal(c.weeklyMissions.filter(m=>m.id.startsWith("weekly-expedition-")).length,30);
 assert.equal(c.weeklyMissions.filter(m=>m.id.startsWith("weekly-quick-")).length,30);
 assert.equal(c.extraDailyMissions.length,10);
 const final=c.missions.find(m=>m.id==="stage-400");
 assert.deepEqual(final.rewards,{coins:625000,tickets:3,materials:2500,goldTickets:1});
});
test("old claim keys stay claimed and failed or duplicate claims change nothing",()=>{
 const s=g.initial();s.wins=250;s.claims[0]=true;
 const before=JSON.stringify(s);assert.throws(()=>g.claimMission(s,"0"));assert.equal(JSON.stringify(s),before);
 g.claimMission(s,"wins-100");const saved=JSON.parse(JSON.stringify(s));
 const coins=saved.coins;assert.throws(()=>g.claimMission(saved,"wins-100"));assert.equal(saved.coins,coins);
 assert.throws(()=>g.claimMission(saved,"stage-400"));assert.equal(saved.coins,coins);
});
test("goals measure collection, summoning, character level, player level and true cleared stages",()=>{
 const s=g.initial();
 s.stage=15;assert.equal(g.missionProgress(s,c.missions.find(m=>m.id==="stage-10")),14);
 s.stage=16;g.claimMission(s,"stage-10");assert.equal(s.claims["stage-10"],true);
 s.pulls={music:6,god:4};assert.equal(g.missionProgress(s,{metric:"pulls"}),10);
 s.levels[19]=30;assert.equal(g.missionProgress(s,{metric:"characterLevel"}),30);
 s.xp=640;assert.equal(g.missionProgress(s,{metric:"playerLevel"}),5);
 assert.equal(g.missionProgress(s,{metric:"owned"}),1);
 s.stage=400;s.completed=false;assert.throws(()=>g.claimMission(s,"stage-400"));
 s.completed=true;g.claimMission(s,"stage-400");assert.equal(s.goldTickets,1);
});
