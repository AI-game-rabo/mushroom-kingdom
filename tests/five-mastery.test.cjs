const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),K=require('../dist/combat-engine.js'),g=require('../dist/game.js');
function state(xp=300){const s=g.initial();s.xp=19**2*C.playerProgression.xpPerLevelSquared;s.proficiency.benitsubu={xp,choices:{}};return s}
function fixture(traits,random=()=>.99){const f={index:0,round:0,team:[19,8,9],life:{19:1000,8:100,9:100},uid:'five'};K.beginRound(f,0);f.enemies.forEach(e=>{e.hp=e.maxHp=1000000;e.atk=1000});return {f,ctx:{traits:()=>traits,attack:()=>100,maxHp:()=>10000,random}}}
function advance(f,ctx,ms){for(let t=0;t<ms;t+=100)K.advance(f,(f.lastAt||0)+100,ctx)}
function cast(kind,traits,random){const {f,ctx}=fixture(traits,random);K.cast(f,kind,1,ctx);advance(f,ctx,700);return {f,ctx}}
test('mastery299 has one slot; 300 has two per spell, toggles safely, rejects third and persists',()=>{
 const s=state(299);g.setBranch(s,19,'slash','focus');g.setBranch(s,19,'slash','keen');assert.deepEqual(g.selectedBranches(s,19,'slash'),['keen']);assert.equal(g.branchCapacity(s,19),1);g.learn(s,19,1);g.setBranch(s,19,'slash','focus');assert.deepEqual(g.selectedBranches(s,19,'slash'),['keen','focus']);assert.equal(g.branchCapacity(s,19),2);const before=JSON.stringify(s);assert.throws(()=>g.setBranch(s,19,'slash','echo'));assert.equal(JSON.stringify(s),before);g.setBranch(s,19,'slash','keen');g.setBranch(s,19,'slash','echo');assert.deepEqual(g.selectedBranches(s,19,'slash'),['focus','echo']);const saved=JSON.parse(JSON.stringify(s));assert.deepEqual(g.selectedBranches(saved,19,'slash'),['focus','echo']);assert.equal(g.proficiency(saved,19).xp,300);assert.equal(g.skillStats(saved,19,0).slash.splash,.6);
});
test('all thirty two-trait pairs have finite shared profiles and preserve each chosen capability',()=>{
 for(const n of g.branchNodes){assert.equal(n.options.length,5);for(let a=0;a<5;a++)for(let b=a+1;b<5;b++){const chosen={[n.kind]:[n.options[a].id,n.options[b].id]},stats=K.skillStats(C.characters[19],100,10000,0,chosen)[n.kind];for(const key of ['normal','critical','shield','heal','criticalChance','criticalMultiplier'])assert.ok(Number.isFinite(stats[key]));assert.deepEqual(K.traitIds(chosen,n.kind),[n.options[a].id,n.options[b].id]);}}
});
test('slash absorb plus wave damages all three and heals from the actual total; keen plus focus uses exact displayed critical',()=>{
 const {f}=cast('slash',{slash:['siphon','echo']});assert.equal(f.enemies[1].hp,1000000-310);assert.equal(f.enemies[0].hp,1000000-186);assert.equal(f.enemies[2].hp,1000000-186);assert.equal(f.life[19],1137);
 const stats=K.skillStats(C.characters[19],100,10000,0,{slash:['keen','focus']}).slash,{f:crit}=cast('slash',{slash:['keen','focus']},()=>0);assert.equal(stats.critical,1860);assert.equal(crit.enemies[1].damage.amount,stats.critical);assert.equal(crit.enemies[1].breakMeter,80);
});
test('full-power ricochet reaches every surviving foe and records both visual destinations',()=>{
 const {f,ctx}=fixture({slash:['focus','ricochet']});f.enemies[1].hp=10;K.cast(f,'slash',1,ctx);advance(f,ctx,700);assert.equal(f.enemies[0].hp,1000000-620);assert.equal(f.enemies[2].hp,1000000-620);assert.deepEqual(f.effect.rebounds,[{from:1,to:0},{from:1,to:2}]);
});
test('party healing and shields include reserves; lunar and fortify fill gauges and convert blocked damage',()=>{
 const {f}=cast('circle',{circle:['mend','aegis']});assert.equal(f.life[19],4500);assert.equal(f.life[8],3600);assert.equal(f.life[9],3600);assert.equal(f.shields[19],10000);assert.equal(f.shields[8],3500);assert.equal(f.shields[9],3500);
 const {f:guard,ctx}=cast('circle',{circle:['fortify','lunar']});assert.equal(guard.shields[19],13000);assert.equal(guard.charges[19],100);assert.equal(guard.charges[8],48);advance(guard,ctx,800);guard.charges[19]=0;advance(guard,ctx,1600);assert.equal(guard.charges[19],20);
});
test('sanctuary halves only the next incoming enemy hit',()=>{
 const {f,ctx}=cast('circle',{circle:'sanctuary'});assert.equal(f.life[19],2500);let seen=new Set(),blocked=[];for(let i=0;i<110;i++){advance(f,ctx,100);if(f.enemyEffect&&!seen.has(f.enemyEffect.id)){seen.add(f.enemyEffect.id);blocked.push(f.enemyEffect.blocked)}}assert.deepEqual(blocked.slice(0,3),[450,900,900]);assert.equal(f.wards[19],0);
});
test('triple comet applies aggregate listed damage, three-hit metadata and nova shield; shatter breaks every enemy',()=>{
 const {f}=cast('v',{v:['comet','nova']}),stat=K.skillStats(C.characters[19],100,10000,0,{v:['comet','nova']}).v;assert.ok(f.enemies.every(e=>e.damage.amount===stat.normal&&e.damage.hits===3));assert.equal(f.shields[19],4000);
 const {f:broken}=cast('v',{v:['shatter','charged']});assert.ok(broken.enemies.every(e=>e.breakMeter===100&&e.broken===2));assert.equal(broken.stats.breaks,3);assert.equal(broken.charges[19],100);
});
test('campaign has unique finite encounters through 80-0 and keeps original story and event checkpoints',()=>{
 assert.equal(C.stages.length,790);assert.equal(C.stages.at(-1).label,'80-0');assert.equal(C.stages[399].label,'40-10');assert.equal(C.stages[400].label,'41-1');assert.equal(C.stages[788].label,'79-9');assert.equal(new Set(C.stages.map(s=>s.id)).size,790);assert.ok(C.stages.every(s=>s.name&&Number.isFinite(s.hp)&&Number.isFinite(s.atk)));assert.ok(C.stages[789].hp>C.stages[399].hp);assert.equal(C.eventStages.find(s=>s.id==='gold').index,289);
});
test('overlapping wave and ricochet report the full damage actually applied to each enemy',()=>{const {f,ctx}=fixture({slash:['echo','ricochet']});f.enemies[1].hp=10;K.cast(f,'slash',1,ctx);advance(f,ctx,700);for(const n of [0,2]){assert.equal(f.enemies[n].hp,1000000-496);assert.equal(f.enemies[n].damage.amount,496)}});
