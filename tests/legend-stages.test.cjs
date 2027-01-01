const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/config.js'),E=require('../dist/live-events.js'),g=require('../dist/game.js');
test('legend lineups have two distinct stages and rotate exactly every thirty minutes',()=>{
 const now=C.liveEventSettings.epoch;
 const list=E.legendCurrent(now);assert.equal(list.length,2);assert.equal(new Set(list.map(e=>e.id)).size,2);
 assert.deepEqual(list,E.legendCurrent(now+1799999));assert.ok(E.legendCurrent(now+1800000).every(e=>!list.some(old=>old.key===e.key)));
 assert.deepEqual(C.legendStages.map(e=>e.bosses.map(b=>C.stages[b.index].label)),[['10-1','12-5'],['15-6','15-10'],['9-5','14-2'],['21-5','24-1']]);
});
test('each stage awards either boss at level one; duplicates preserve levels and give material',()=>{
 for(const definition of C.legendStages)for(const random of [0,.999]){
  const s=g.initial();const reward=g.legendDrop(s,definition,()=>random);const id=definition.bosses[random===0?0:1].id;
  assert.equal(C.characters[reward.i].id,id);assert.equal(s.levels[reward.i],1);assert.equal(reward.dupe,false);
  s.levels[reward.i]=120;assert.equal(g.evolutionStage(s,reward.i),4);
  const material=s.materials;const dupe=g.legendDrop(s,definition,()=>random);
  assert.equal(dupe.dupe,true);assert.equal(s.levels[dupe.i],120);assert.equal(s.materials,material+C.duplicateMaterials);assert.equal(s.duplicateCounts[id],1);
 }
});
test('all eight uploaded animations have cache hashes, compressed mappings and remain stage exclusive',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/asset-map.js','utf8'),ctx);
 const characters=C.characters.filter(c=>c.stageExclusive&&c.id.startsWith("legend-"));assert.equal(characters.length,8);
 for(const c of characters){assert.ok(fs.existsSync(__dirname+'/../dist/'+c.art));assert.ok(ctx.window.GAME_ASSET_HASHES[c.art]);assert.ok(fs.existsSync(__dirname+'/../dist/'+ctx.window.GAME_ASSET_MAP[c.art]))}
 for(const banner of C.banners)for(let i=0;i<100;i++){const s=g.initial();s.eventTickets=1;const result=g.drawCharacter(s,banner,()=>.9,banner.eventMutation?require('./helpers/event-time.cjs')(C,E)(banner.id):banner.startAt??i);assert.equal(!!C.characters[result.i].stageExclusive,false)}
});
