const test=require("node:test"),assert=require("node:assert/strict");
const c=require("../dist/config.js");require("../dist/live-events.js");const g=require("../dist/game.js");
test("music secrets are exclusive, all shared rarities remain available",()=>{
 const music=c.banners.find(b=>b.id==="music"),other=c.banners.find(b=>b.id!=="music");
 for(let n=0;n<10;n++){
  const seq=[.995,(n+.1)/10];const s=g.initial(0);
  const result=g.drawCharacter(s,music,()=>seq.shift(),0);
  assert.equal(c.characters[result.i].id,"music"+(n+1));
 }
 for(let n=0;n<1000;n++){const s=g.initial(0);const result=g.drawCharacter(s,other,()=>n/1000,0);if(c.characters[result.i].rarity==="secret")assert.ok(other.secretIds.includes(c.characters[result.i].id))}
 assert.equal(Object.values(music.rates).reduce((a,b)=>a+b),100);
 assert.equal(music.secretIds.length,10);
});
