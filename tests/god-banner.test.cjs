const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const c=require("../dist/config.js");require("../dist/live-events.js");const game=require("../dist/game.js");
test("god cover exists and all ten exclusive secrets can be drawn",()=>{
 const banner=c.banners.find(b=>b.id==="god"),music=c.banners.find(b=>b.id==="music");
 assert.ok(fs.existsSync(__dirname+"/../dist/"+banner.cover));
 assert.equal(banner.secretIds.length,10);
 assert.ok(!banner.secretIds.some(id=>music.secretIds.includes(id)));
 for(let i=0;i<10;i++){
  const seq=[.999,(i+.1)/10,.9,.9],s=game.initial(0);
  const result=game.drawCharacter(s,banner,()=>seq.shift(),0);
  assert.equal(c.characters[result.i].id,banner.secretIds[i]);
  s.goldTickets=1;
  const golden=game.drawCharacter(s,banner,()=>.999,0,true);
  assert.ok(banner.secretIds.includes(c.characters[golden.i].id));
 }
});
test("shared rarities are common to both banners while secret draws stay exclusive",()=>{
 const god=c.banners.find(b=>b.id==="god"),music=c.banners.find(b=>b.id==="music");
 for(const banner of [god,music]){
  for(let n=0;n<200;n++){
   const s=game.initial(0),r=game.drawCharacter(s,banner,()=>n/200,0),character=c.characters[r.i];
   if(character.rarity==="secret")assert.ok(banner.secretIds.includes(character.id));
   else assert.ok(["common","rare","legendary"].includes(character.rarity));
  }
 }
});
