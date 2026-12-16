import fs from "node:fs/promises";
import assert from "node:assert/strict";
const read=async path=>JSON.parse(await fs.readFile(new URL(path,import.meta.url),"utf8"));
const source=await read("../docs/assets/game-data/achievements-2026-12-16.json"),reference=await read("../docs/reference.json");
const entries=reference.filter(e=>e.category==="achievements"),byId=new Map(reference.map(e=>[e.id,e]));
const release=Object.values((await read("../docs/assets/game-data/release-2026-11-19.json")).definitions.achievements);
assert.equal(entries.length,196);assert.equal(new Set(entries.map(e=>e.id)).size,196);assert.equal(entries.filter(e=>e.achievement.isFeat).length,12);assert.equal(new Set(entries.map(e=>e.group)).size,11);
for(const a of source.achievements){
 const e=byId.get("achievement-"+a.id);assert(e,a.id);assert.equal(e.title,a.name);assert.equal(e.sections[0][1],a.description);assert.deepEqual(e.achievement.requirement,a.requirement);assert.deepEqual(e.achievement.rewards,a.rewards);
 const previous=release.find(x=>x.id===a.id);assert.deepEqual(previous.requirement,a.requirement,"Current source matches the archived requirement: "+a.id);
 assert.equal(e.achievement.isFeat,!!a.isFeat);assert(e.summary.length>10);assert(e.artwork);assert(!e.artwork.includes("undefined"));
 for(const id of [...e.related,...e.tables.flatMap(t=>(t.links||[]).map(x=>x[1]))])assert(byId.has(id),e.id+" links to "+id);
}
assert.deepEqual(entries.filter(e=>e.achievement.rewards).map(e=>e.achievement.rewards.items[0].quantity),[3,1,6,9]);
assert.match(byId.get("achievement-mastery-gurgle").summary,/10/);assert.match(byId.get("achievement-ability-stoneskin").summary,/50/);
assert.equal(byId.get("achievement-apprentice-cooking").achievement.requirement.level,30);
console.log("Passed: all 196 Tome definitions, 184 regular achievements, 12 feats, 11 groups, exact requirements/descriptions/rewards, permanent unlock levels, artwork and related links.");
