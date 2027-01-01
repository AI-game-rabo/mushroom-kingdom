const test=require("node:test"),assert=require("node:assert/strict");
require("../dist/config.js");require("../dist/live-events.js");const g=require("../dist/game.js");
test("auto-save exposes saving and success states and reports storage failure",()=>{
 const states=[],store=new Map();
 global.window={onSaveStatus:state=>states.push(state.state)};
 global.localStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
 const s=g.initial();g.write(s);assert.deepEqual(states,["saving","saved"]);
 global.localStorage.setItem=()=>{throw Error("Storage full")};
 assert.throws(()=>g.write(s));assert.deepEqual(states.slice(-2),["saving","error"]);
 delete global.window;
});
