const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),K=require('../dist/combat-engine.js'),g=require('../dist/game.js');
const when=require('./helpers/event-time.cjs')(C,E);
function fixture(){const f={index:0,round:0,team:[19,null,null],life:{19:10000},uid:'numbers'};K.beginRound(f,0);f.enemies.forEach(e=>{e.hp=100000;e.maxHp=100000});return f}
function resolve(f,ctx){for(let t=100;t<=700;t+=100)K.advance(f,t,ctx)}
const context=(random=()=>.99)=>({attack:()=>100,maxHp:()=>10000,random});
test('skill profiles are the exact normal and critical damage applied in battle',()=>{
 for(const kind of ['slash','v','ultimate'])for(const roll of [.99,0]){const f=fixture(),ctx=context(()=>roll);f.charges[19]=100;const stat=K.skillStats(C.characters[19],100,10000)[kind];K.cast(f,kind,1.2,ctx);resolve(f,ctx);const expected=roll===0?stat.critical:stat.normal;assert.equal(100000-f.enemies[1].hp,expected);assert.equal(f.enemies[1].damage.critical,roll===0);if(kind!=='slash')assert.equal(100000-f.enemies[0].hp,expected)}
});
test('quality, element, broken state and enemy HP do not add attack multipliers',()=>{
 for(const quality of [1,1.08,1.2])for(const broken of [0,2])for(const element of ['flame','tide','leaf']){const f=fixture(),ctx=context();f.enemies[1].element=element;f.enemies[1].broken=broken;K.cast(f,'slash',quality,ctx);resolve(f,ctx);assert.equal(100000-f.enemies[1].hp,K.skillStats(C.characters[19],100,10000).slash.normal)}
});
test('critical choice and numeric attack snapshot survive saving before impact without rerolling',()=>{
 const f=fixture(),ctx=context(()=>0);K.cast(f,'slash',1,ctx);assert.equal(f.pending.critical,true);const saved=JSON.parse(JSON.stringify(f));K.hydrate(saved,0);resolve(saved,{attack:()=>1,maxHp:()=>10000,random:()=>{throw Error('must not reroll')}});assert.equal(100000-saved.enemies[1].hp,K.skillStats(C.characters[19],100,10000).slash.critical);
});
test('circle has zero attack and its displayed shield matches the result',()=>{
 const f=fixture(),ctx=context(),stat=K.skillStats(C.characters[19],100,10000).circle;assert.equal(stat.normal,0);assert.equal(stat.critical,0);assert.equal(stat.criticalChance,0);K.cast(f,'circle',1.2,ctx);resolve(f,ctx);assert.equal(f.shields[19],stat.shield);assert.equal(f.enemies[1].hp,100000);
});
test('power reacts to level, evolution and all three stacked mutations; team power sums unique equipped members',()=>{
 const s=g.initial(),before=g.combatPower(s,19);s.levels[19]=10;const level=g.combatPower(s,19);assert.ok(level>before);let previous=level;s.fossils={star:1,magma:1,space:1};for(const type of ['star','magma','space']){g.applyFossil(s,19,type);const next=g.combatPower(s,19);assert.ok(next>previous);previous=next}assert.deepEqual(s.mutations.benitsubu,{star:true,magma:true,space:true});s.levels[8]=5;s.team=[19,8,null];assert.equal(g.teamPower(s),g.combatPower(s,19)+g.combatPower(s,8));s.team=[19,19,null];assert.equal(g.teamPower(s),g.combatPower(s,19));
});
test('precision event changes critical probability only; profile values remain fixed',()=>{
 const s=g.initial(),now=when('precisionfestival'),stats=g.skillStats(s,19,now),normal=K.skillStats(C.characters[19],g.power(s,19),g.vitality(s,19));assert.equal(stats.slash.normal,normal.slash.normal);assert.equal(stats.slash.critical,normal.slash.critical);assert.ok(Math.abs(stats.slash.criticalChance-normal.slash.criticalChance-.1)<1e-9);
});
test('opener and finisher bonuses are visible critical stats rather than conditional damage',()=>{
 const basic={...C.characters[19],talent:'insight'},opener={...basic,talent:'opener'},finisher={...basic,talent:'finisher'};const base=K.skillStats(basic,100),a=K.skillStats(opener,100),b=K.skillStats(finisher,100);assert.equal(a.slash.normal,base.slash.normal);assert.ok(Math.abs(a.slash.criticalChance-base.slash.criticalChance-.03)<1e-9);assert.equal(b.slash.criticalMultiplier,2.2);assert.equal(b.slash.critical,Math.round(base.slash.normal*2.2));
});
