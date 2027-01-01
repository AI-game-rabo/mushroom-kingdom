const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js");require("../dist/live-events.js");const g=require("../dist/game.js");
test("every crossed player level grants a reward once, including multi-level gains",()=>{
 const s=g.initial();s.xp=640;
 const old={coins:s.coins,tickets:s.tickets,materials:s.materials};
 const reward=g.grantLevelRewards(s);assert.equal(reward.from,1);assert.equal(reward.to,5);
 for(const key of Object.keys(c.levelRewards))assert.equal(s[key],old[key]+c.levelRewards[key]*4);
 const snapshot=JSON.stringify(s);assert.equal(g.grantLevelRewards(s),null);assert.equal(JSON.stringify(s),snapshot);
 s.xp=1000;g.grantLevelRewards(s);assert.equal(s.levelRewarded,6);
 assert.equal(s.tickets,old.tickets+1);
});
test("saved progress does not grant the same level rewards after reload",()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const s=g.initial();s.xp=640;g.write(s);const coins=s.coins;
 const restored=g.read();g.write(restored);assert.equal(restored.coins,coins);
});
test("old saves establish a level reward baseline without deleting progress",()=>{
 const data=new Map();global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const s=g.initial();delete s.levelRewarded;s.xp=640;g.write(s);
 const restored=g.read();assert.equal(restored.xp,640);assert.equal(restored.levelRewarded,5);
 restored.xp=1000;g.write(restored);assert.equal(restored.levelRewarded,6);
 assert.equal(restored.tickets,s.tickets);
});

test("tickets are granted only at each five-level milestone, including large gains and reloads",()=>{
 const s=g.initial(),before=s.tickets;
 for(const level of [2,3,4]){s.xp=(level-1)**2*40;g.grantLevelRewards(s);assert.equal(s.tickets,before)}
 s.xp=4**2*40;g.grantLevelRewards(s);assert.equal(s.tickets,before+1);
 s.xp=16**2*40;g.grantLevelRewards(s);assert.equal(s.tickets,before+3);
 g.grantLevelRewards(s);assert.equal(s.tickets,before+3);
 const old=g.initial();old.levelRewarded=30;old.xp=29**2*40;old.tickets=100;g.grantLevelRewards(old);assert.equal(old.tickets,100);
 old.xp=30**2*40;g.grantLevelRewards(old);assert.equal(old.tickets,100);
});
