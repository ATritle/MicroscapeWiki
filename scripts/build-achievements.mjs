import fs from "node:fs/promises";
import assert from "node:assert/strict";
import {itemIcons, itemIconGroups} from "../docs/item-icons.js";

const catalogUrl=new URL("../docs/reference.json",import.meta.url);
const evidence=JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/achievements-2026-12-16.json",import.meta.url),"utf8"));
const definitions=JSON.parse(await fs.readFile(new URL("../docs/assets/game-data/release-2026-11-19.json",import.meta.url),"utf8")).definitions;
const existing=JSON.parse(await fs.readFile(catalogUrl,"utf8")).filter(entry=>entry.category!=="achievements");
const groups=new Map(evidence.groups),n=new Intl.NumberFormat("en");
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
function find(category,id) {
  const definition=definitions[category]?.[id];
  const entry=existing.find(e=>e.category===category&&e.gameId===id)
    ||existing.find(e=>e.category===category&&e.id===id)
    ||existing.find(e=>e.category===category&&normalize(e.title)===normalize(definition?.name||id));
  assert(entry,`Missing ${category} link: ${id}`);return entry;
}
function item(id){return existing.find(e=>e.category==="pets"&&e.gameId===id)||find("items",id);}
function icon(entry){
  const name=itemIconGroups[entry.id]?.[0]||entry.id;
  const file=itemIcons[name];
  return entry.abilityBottle||entry.portrait?.src||entry.artwork||(file?new URL(file,file.startsWith("./")?"https://microscapewiki.com/":"https://microscape.cc/play/assets/").href:undefined);
}
const entries=evidence.achievements.map(a=>{
  const r=a.requirement,related=[],targets=[],rows=[];
  let requirement,detail;
  if(r.type==="monster-kills"||r.type==="item-obtainments") {
    for(const id of r.targets){const target=r.type==="monster-kills"?find("foes",id):item(id);if(!targets.some(t=>t.id===target.id)){targets.push(target);related.push(target.id);rows.push([target.title,r.type==="monster-kills"?"Enemy defeat counter":"Item obtained counter"]);}}
    requirement=(r.type==="monster-kills"?"Defeat ":"Obtain ")+n.format(r.count)+(targets.length>1?" total across: ":" × ")+targets.map(t=>t.title).join(" / ");
    detail="The Tome checks your recorded "+(r.type==="monster-kills"?"defeat":"item-obtainment")+" counters for the listed targets"+(targets.length>1?", added together":"")+". The required total is "+n.format(r.count)+".";
  } else if(r.type==="ability-unlock") {
    const target=find("abilities",r.abilityId),ability=definitions.abilities[r.abilityId];targets.push(target);related.push(target.id);
    if(ability.onItem)related.push(item(ability.onItem).id);
    requirement="Permanently unlock "+target.title+(ability.permanentUnlockLevel?" · ability level "+ability.permanentUnlockLevel:"");
    detail="Fully learn this ability by investing its required items and earning the experience needed for permanent unlock. Equipping its source item alone does not complete this achievement. Open the ability page for its limit breaks, costs and requirements.";
    rows.push([target.title,ability.permanentUnlockLevel?"Permanent unlock at ability level "+ability.permanentUnlockLevel:"Permanent unlock"]);
  } else if(r.type==="skill-level") {
    const target=find("skills",r.skill);targets.push(target);related.push(target.id);
    requirement=target.title+" level "+r.level;detail="Reach trained level "+r.level+" in "+target.title+". This check uses skill experience; equipment and temporary boosts do not replace trained levels.";rows.push([target.title,"Trained level "+r.level]);
  } else if(r.type==="skill-level-any") {
    requirement="Reach level "+r.level+" in any skill";detail="Reach trained level "+r.level+" in at least one skill. The Tome checks the highest skill level calculated from your experience.";
  } else if(r.type==="any-weapon-equipped") {
    requirement="Equip a weapon or tool";detail="Equip an item in your weapon or tool slot. The Tome checks either equipment slot.";
  } else if(r.type==="any-ability-limit-broken") {
    requirement="Limit break any ability once";detail="Invest items into any ability to perform your first limit break. This achievement checks for an ability investment; permanent unlock is a separate requirement on the mastery achievements.";
  } else throw Error("Unrecognized achievement requirement: "+r.type);
  const rewards=(a.rewards?.items||[]).map(reward=>{const target=item(reward.itemId);related.push(target.id);return {target,quantity:reward.quantity};});
  const art=icon(targets[0]||rewards[0]?.target||item("audienceFavor"));
  return {
    id:"achievement-"+a.id,gameId:a.id,title:a.name,category:"achievements",group:groups.get(a.category),
    achievement:{groupId:a.category,isFeat:!!a.isFeat,requirement:r,...(a.rewards?{rewards:a.rewards}:{})},
    summary:(a.isFeat?"Feat · ":"")+requirement,
    facts:[["Tome group",groups.get(a.category)],["Type",a.isFeat?"Feat (hidden in game until earned)":"Regular achievement"],["Requirement",requirement],["Counts toward completion",a.isFeat?"No · feats are excluded":"Yes"],["Item reward",rewards.length?rewards.map(x=>n.format(x.quantity)+" × "+x.target.title).join(" · "):"No individual item reward listed"]],
    sections:[["Tome description",a.description],["How to complete it",detail],...(a.isFeat?[["About this feat","The game hides this feat until you earn it and excludes it from the regular achievement completion percentage. This wiki lists it so you can plan ahead."]]:[])],
    tables:[...(rows.length?[{title:"Required targets",columns:["Target","Progress requirement"],rows,links:targets.map(t=>[t.title,t.id])}]:[]),...(rewards.length?[{title:"Item rewards",showItemIcons:true,columns:["Item","Quantity"],rows:rewards.map(x=>[x.target.title,String(x.quantity)]),links:rewards.map(x=>[x.target.title,x.target.id])}]:[])],
    related:[...new Set(related)],...(art?{artwork:art}:{}),statsDate:evidence.checkedAt,
    sources:[["Achievement definitions · checked December 16, 2026","./assets/game-data/achievements-2026-12-16.json"],["Official Microscape game","https://microscape.cc/play/"]]
  };
});
assert.equal(entries.length,196);assert.equal(new Set(entries.map(e=>e.id)).size,196);
await fs.writeFile(catalogUrl,JSON.stringify([...existing,...entries],null,2)+"\n");
console.log(`Generated ${entries.length} achievement pages (${entries.filter(e=>e.achievement.isFeat).length} feats). Existing entries preserved.`);
