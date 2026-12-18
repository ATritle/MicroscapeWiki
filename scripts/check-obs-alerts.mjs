import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {overlaySkills} from "../docs/obs-overlay-model.js";

// Run the actual display module against public-profile responses and a controlled clock.
const saved=Object.fromEntries(["window","document","fetch","setTimeout","clearTimeout","setInterval","clearInterval","requestAnimationFrame","cancelAnimationFrame"].map(key=>[key,globalThis[key]]));
const {window,document}=parseHTML('<html><body><main id="obs-overlay-root"></main></body></html>');
const stamp=Date.now(),exp=Object.fromEntries(overlaySkills.map(id=>[id,0]));
let profile={checkedAt:stamp,player:{name:"User12345",exp,equipment:{}}},timerId=0;
const timers=new Map(),intervals=new Map();
try{
  window.location=new URL("https://microscapewiki.com/overlays/obs/?player=User12345&layout=popup");window.parent=window;
  globalThis.window=window;globalThis.document=document;
  globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};
  globalThis.setTimeout=(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;};globalThis.clearTimeout=id=>timers.delete(id);
  globalThis.setInterval=(fn,ms)=>{intervals.set(++timerId,{fn,ms});return timerId;};globalThis.clearInterval=id=>intervals.delete(id);
  globalThis.fetch=async url=>{
    const pathname=new URL(url).pathname;
    return Response.json(pathname.endsWith("player-reference.json")?{equipment:{},pets:{}}:pathname.endsWith("player.json")?profile:pathname.endsWith("communities.json")&&!pathname.endsWith("stream-communities.json")?{communities:[]}:{checkedAt:stamp,streams:[]});
  };
  await import("../docs/obs-overlay-display.js");await new Promise(resolve=>setImmediate(resolve));
  const root=document.getElementById("obs-overlay-root"),refresh=[...intervals.values()].find(row=>row.ms===30000).fn;
  assert.equal(root.children.length,0,"A fresh OBS source stays transparent; loading a profile must not trigger a historical level-up");
  profile={...profile,checkedAt:stamp+30000,player:{...profile.player,exp:{...exp,attack:830,cooking:1740}}};
  await refresh();await new Promise(resolve=>setImmediate(resolve));
  assert.match(root.textContent,/AttackLevel 1 → 2/);assert(!root.querySelector('.obs-demo-badge'));
  const expire=()=>{const timer=[...timers].find(([,row])=>row.ms===8000);assert(timer,"Each alert must have an eight-second expiry");timers.delete(timer[0]);timer[1].fn();};
  expire();assert.match(root.textContent,/CookingLevel 1 → 3/,"Multiple skills queue sequentially rather than overwriting one another");
  expire();assert.equal(root.children.length,0,"The overlay must disappear after the last alert");
  await refresh();assert.equal(root.children.length,0,"Repeated cached profiles cannot replay old level-ups");
  profile={...profile,checkedAt:stamp+1,player:{...profile.player,exp:{...exp,attack:1740}}};
  await refresh();assert.equal(root.children.length,0,"Older responses must not trigger an alert or roll the baseline back");
  window.dispatchEvent(new window.Event("pagehide"));assert.equal(intervals.size,0);assert.equal(timers.size,0);
}finally{for(const [key,value]of Object.entries(saved))globalThis[key]=value;}
