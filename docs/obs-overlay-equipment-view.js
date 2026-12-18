import {overlayEquipment,equippedOverlayItems} from "./obs-overlay-equipment.js?v=obs-gear-20261218";
export function renderOverlayEquipment(player,art,e,{activeTab="bonuses",onTab=()=>{}}={}){
  let tab=activeTab==="gear"?"gear":"bonuses";
  const equipment=overlayEquipment(player,art.items),metric=(label,value)=>e("div",{},e("dt",{},label),e("dd",{},value));
  const tabs=e("div",{class:"obs-equipment-tabs",role:"tablist","aria-label":"Player equipment views"});
  const panel=e("div",{id:"obs-equipment-panel",role:"tabpanel"});
  const buttons=[["bonuses","Bonuses"],["gear","Equipped Gear"]].map(([id,label])=>{
    const button=e("button",{id:"obs-equipment-tab-"+id,type:"button",role:"tab","aria-controls":"obs-equipment-panel"},label);
    button.addEventListener("click",()=>{if(tab===id)return;tab=id;update();onTab(id);});
    return button;
  });
  buttons.forEach((button,index)=>button.addEventListener("keydown",event=>{
    const target={ArrowRight:(index+1)%buttons.length,ArrowLeft:(index+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
    if(target===undefined)return;event.preventDefault();buttons[target].focus();buttons[target].click();
  }));
  tabs.append(...buttons);
  function gearItem(item){
    const missing=()=>e("span",{class:"obs-gear-missing","aria-label":"Icon unavailable"},"?");
    const icon=item.icon?e("img",{src:new URL(item.icon,import.meta.url).href,alt:item.label+": "+item.name,width:28,height:28,referrerpolicy:"no-referrer"}):missing();
    if(item.icon)icon.addEventListener("error",()=>icon.replaceWith(missing()),{once:true});
    return e("figure",{class:"obs-gear-item",role:"listitem","aria-label":item.label+": "+item.name},icon,e("figcaption",{},item.name.replace(/^./,letter=>letter.toUpperCase())));
  }
  function update(){
    buttons.forEach((button,index)=>{const selected=(index===1)===(tab==="gear");button.setAttribute("aria-selected",String(selected));button.setAttribute("tabindex",selected?"0":"-1");});
    panel.setAttribute("aria-labelledby","obs-equipment-tab-"+tab);
    if(tab==="bonuses")panel.replaceChildren(...(equipment.complete?[e("dl",{class:"obs-equipment-grid"},...equipment.bonuses.map(row=>metric(row.label,row.value)))]:[e("p",{class:"obs-art-error"},"Some equipped item data is unavailable.")]));
    else{
      const items=equippedOverlayItems(player.equipment,art.items);
      panel.replaceChildren(items.length?e("div",{class:"obs-gear-grid",role:"list","aria-label":"Equipped gear"},...items.map(gearItem)):e("p",{class:"obs-art-error"},"No equipped items reported."));
    }
  }
  update();
  return e("section",{class:"obs-equipment","aria-label":"Equipment bonuses and base stats"},
    e("div",{class:"obs-equipment-heading"},tabs,e("small",{},"Base stats · buffs excluded")),panel,
    e("dl",{class:"obs-derived-stats"},metric("Max HP",String(equipment.maxHp)),metric("Max melee hit",equipment.maxMeleeHit===null?"—":String(equipment.maxMeleeHit)),metric("Max ranged hit",equipment.maxRangedHit===null?"—":String(equipment.maxRangedHit))));
}
