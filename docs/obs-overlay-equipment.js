import {overlayStats,skillProgress} from "./obs-overlay-model.js?v=overlay-colors-20261219";
// Mirrors CalculatedStats and EquipmentBonuses in index-CRQP536T.js (2026-12-18).
const labels={attack:"Attack",strength:"Strength",defense:"Defense",ranged:"Ranged",evilMagic:"Evil Magic",goodMagic:"Good Magic",piety:"Piety",eatRecovery:"Food recovery",attackCooldown:"Attack cooldown",mining:"Mining",woodcutting:"Woodcutting",fishing:"Fishing",smithing:"Smithing",cooking:"Cooking",firemaking:"Firemaking",fletching:"Fletching",crafting:"Crafting",herblaw:"Herblaw",abilitySlots:"Extra ability slots"};
const slots=[["head","Head"],["cape","Cape"],["amulet","Amulet"],["weapon","Weapon"],["shield","Shield"],["body","Body"],["hands","Hands"],["feet","Feet"],["ring","Ring"],["tool","Tool"],["ammo","Ammunition"],["food","Food"],["pet","Pet"],["potion1","Potion 1"],["potion2","Potion 2"],["potion3","Potion 3"]];
export function equippedOverlayItems(equipment,items){
  return slots.filter(([slot])=>equipment[slot]).map(([slot,label])=>{const id=equipment[slot],item=items[id];return {slot,label,id,name:item?.name||"Item unavailable",icon:item?.icon||null};});
}
export function overlayEquipment(player,items){
  const ids=Object.values(player.equipment).filter(Boolean),missing=ids.filter(id=>!Object.hasOwn(items,id));
  const maxHp=Math.max(10,overlayStats(player.exp).combatLevel);
  if(missing.length)return {complete:false,maxHp,maxMeleeHit:null,maxRangedHit:null,bonuses:[],missing};
  const totals={};
  for(const id of ids)for(const [stat,value]of Object.entries(items[id].bonuses||{}))if(Number.isFinite(value))totals[stat]=(totals[stat]||0)+value;
  const bonuses=[];
  for(const [id,label]of Object.entries(labels)){
    const amount=totals[id]??(id==="attackCooldown"?4:0);if(amount===0&&id!=="attackCooldown")continue;
    const value=id==="attackCooldown"?amount*2+"s":(amount>0?"+":"")+amount+(id==="eatRecovery"?" HP":"");
    bonuses.push({id,label,value});
  }
  bonuses.push({id:"autoEat",label:"Auto-eat at",value:Math.min(90,35+(totals.autoEat??0))+"%"});
  return {complete:true,maxHp,bonuses,totals,
    maxMeleeHit:1+Math.floor((skillProgress(player.exp.strength).level+(totals.strength||0))/6),
    maxRangedHit:1+Math.floor((skillProgress(player.exp.ranged).level+(totals.ranged||0))/6)};
}
