const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),L=require('../dist/lucky-system.js'),g=require('../dist/game.js');
test('rebirth requires level200, resets to owned level0, follows initial-relative multipliers and stops at six',()=>{
 const s=g.initial(),i=19,baseAtk=g.power(s,i),baseHp=g.vitality(s,i);s.coins=1e9;s.materials=1e9;s.levels[i]=199;assert.throws(()=>g.rebirth(s,i));
 for(const multiplier of [2,2,3,4,5,6]){s.levels[i]=200;const prior=g.rebirthCount(s,i);assert.equal(g.rebirth(s,i),multiplier);assert.equal(g.rebirthCount(s,i),prior+1);assert.equal(s.levels[i],0);assert.equal(g.owns(s,i),true);assert.equal(g.power(s,i),baseAtk*multiplier);assert.equal(g.vitality(s,i),baseHp*multiplier);assert.ok(g.combatPower(s,i)>0);assert.equal(g.teamPower(s),g.combatPower(s,i));const cost=g.upgradeCost(s,i,0);assert.ok(cost.coins>0&&cost.materials>0);g.upgrade(s,i,0);assert.equal(s.levels[i],1);assert.equal(g.power(s,i),baseAtk*multiplier)}
 s.levels[i]=200;const raw=JSON.stringify(s);assert.throws(()=>g.rebirth(s,i));assert.equal(JSON.stringify(s),raw);assert.equal(g.rebirthCount(s,i),6);
});
test('rebirth retains mutations, mastery choices, evolution payment and team, but resets form and level unlocks',()=>{
 const s=g.initial(),i=C.characters.findIndex(c=>c.id==='music1');s.levels[i]=200;s.mutations.music1={star:true,magma:true};s.proficiency.music1={xp:150,choices:{slash:'focus'}};s.evolutions.music1=4;s.team=[i,null,null];s.xp=19**2*C.playerProgression.xpPerLevelSquared;const permanent=JSON.stringify([s.mutations,s.proficiency,s.evolutions,s.team]);g.rebirth(s,i);assert.equal(JSON.stringify([s.mutations,s.proficiency,s.evolutions,s.team]),permanent);assert.equal(g.evolutionStage(s,i),1);s.levels[i]=119;assert.equal(g.evolutionStage(s,i),3);s.levels[i]=120;assert.equal(g.evolutionStage(s,i),4);assert.equal(s.evolutions.music1,4);
});
test('level0 duplicates and fossils treat a reborn character as owned without resetting its level',()=>{
 const s=g.initial(),i=19;s.levels[i]=200;g.rebirth(s,i);s.fossils={star:1,magma:0,space:0};g.applyFossil(s,i,'star');assert.equal(s.mutations.benitsubu.star,true);const owned=g.missionProgress(s,{metric:'owned'});assert.equal(owned,1);const b=C.banners[0];const old=C.characters.filter(c=>c.rarity==='common'&&!c.disabled&&!c.stageExclusive),index=old.findIndex(c=>c.id==='benitsubu'),seq=[0,(index+.1)/old.length,.99,.99,.99];const r=g.drawCharacter(s,b,()=>seq.shift(),0);assert.equal(r.i,i);assert.equal(r.dupe,true);assert.equal(s.levels[i],0);assert.equal(s.duplicateCounts.benitsubu,1);
});
test('rebirth is blocked while deployed or in an active hunt, and unowned zero is never usable',()=>{
 const s=g.initial();assert.equal(g.owns(s,8),false);assert.equal(g.combatPower(s,8),0);assert.throws(()=>g.upgrade(s,8));s.levels[19]=200;g.beginHunt(s);assert.throws(()=>g.rebirth(s,19));g.endHunt(s);s.jobs.farm={char:19,end:999999};assert.throws(()=>g.rebirth(s,19));assert.equal(s.levels[19],200);assert.equal(g.rebirthCount(s,19),0);
});
