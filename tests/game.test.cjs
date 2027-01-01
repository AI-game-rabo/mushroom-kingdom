const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js");require("../dist/live-events.js");const game=require("../dist/game.js");
test("formation, levels and currency survive local save and load",()=>{
  const memory=new Map();global.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  const s=game.initial();s.team=[19,null,null];game.upgrade(s,19);game.write(s);assert.deepEqual(game.read(),s);assert.equal(s.levels[19],2);
  s.coins=0;assert.throws(()=>game.upgrade(s,19));assert.equal(s.levels[19],2);
});
test("summon applies rarity, cost, duplicate and expiry",()=>{
 const s=game.initial(0),b=c.banners[0];let r=game.drawCharacter(s,b,()=>0,0);assert.equal(c.characters[r.i].rarity,"common");assert.equal(s.tickets,c.initial.tickets-1);
 r=game.drawCharacter(s,b,()=>0,0);assert.equal(r.dupe,true);assert.equal(s.materials,35);
 r=game.drawCharacter(s,b,()=>.8,0);assert.equal(c.characters[r.i].rarity,"rare");
 r=game.drawCharacter(s,b,()=>.96,0);assert.equal(c.characters[r.i].rarity,"legendary");
 assert.throws(()=>game.drawCharacter(s,{...b,event:"magic"},()=>0,14*86400000));s.tickets=0;assert.throws(()=>game.drawCharacter(s,b,()=>0,0));
});
test("dispatch and claim can only happen once",()=>{const s=game.initial(0),j=c.jobs[0];s.levels[8]=1;game.assign(s,j,8,0,()=>.99);
 assert.throws(()=>game.assign(s,c.jobs[2],8,0));assert.throws(()=>game.collect(s,j,999));game.collect(s,j,60000);assert.equal(s.coins,c.initial.coins+game.jobRewards(s,j,8,0).coins);assert.throws(()=>game.collect(s,j,60000));
});
test("shop rechecks price, wallet and exchange end independently of event",()=>{const s=game.initial(0),o=c.offers[0],e=c.offers[2];
 assert.throws(()=>game.exchange(s,o,350,8*86400000));s.coins=0;assert.throws(()=>game.exchange(s,o,350,0));s.pollen=40;game.exchange(s,e,15,15*86400000);assert.equal(s.pollen,25);assert.throws(()=>game.exchange(s,e,15,17*86400000));assert.equal(s.pollen,25);
});
test("battle rewards progress once",()=>{const s=game.initial();s.result={index:0,xp:20,materials:5,pollen:0,coins:500};game.reward(s);assert.equal(s.stage,2);assert.equal(s.coins,12980);assert.throws(()=>game.reward(s))});
