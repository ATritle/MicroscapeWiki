import {skillName} from "./obs-overlay-model.js?v=obs-readable-20261218";
import {renderOverlayChannel} from "./obs-overlay-channel.js?v=obs-branding-20261218";

export function renderReadableCompact({player,identity,character,pet,skill,progress:p,gain,stats,delayed=false},e){
  const number=value=>new Intl.NumberFormat("en").format(Math.round(value));
  const portraits=e("div",{class:"obs-readable-portraits",...(pet?{"data-has-pet":""}:{})},character,...(pet?[pet]:[]));
  const training=e("div",{class:"obs-readable-skill"},e("strong",{},skill?skillName(skill):"Watching skill XP",...(p?[" ",e("span",{class:"obs-readable-level"},"Lv "+p.level)]:[])),...(p?[e("span",{class:"obs-readable-gain","aria-label":"XP gained since this overlay opened"},"+"+number(gain)+" XP")]:[]));
  const bar=e("div",{class:"obs-readable-progress",role:"progressbar","aria-label":skill?skillName(skill)+" level progress":"Waiting for an XP increase","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":(p?.percent||0).toFixed(1)},e("span",{style:"width:"+(p?.percent||0)+"%"}));
  const xp=e("div",{class:"obs-readable-xp"},...(!p?["Waiting for an XP increase"]:p.next===undefined?["Maximum supported level"]:[e("strong",{},number(p.remaining))," XP to level "+(p.level+1)]));
  return e("section",{class:"obs-stream-card obs-readable-compact","aria-label":"Microscape readable compact overlay"},
    e("div",{class:"obs-readable-header"},renderOverlayChannel(identity,e,{showGame:false}),e("span",{class:"obs-readable-brand"},"MICROSCAPE")),
    e("div",{class:"obs-readable-body"},portraits,e("div",{class:"obs-readable-info"},e("h1",{class:"obs-readable-name",title:player.name},player.name),e("div",{class:"obs-readable-meta"},"Combat "+stats.combatLevel+" · Total level "+number(stats.totalLevel)),training,bar,xp)),
    e("span",{class:"obs-readable-events","data-obs-event":"",hidden:""}),
    ...(delayed?[e("div",{class:"obs-readable-warning",role:"status"},"Profile refresh delayed")]:[]));
}

export function renderOverlayFormat({layout,player,identity,character,pet,art,skill,progress:p,gain,stats,event,nameplate},e){
  const number=value=>new Intl.NumberFormat("en").format(Math.round(value));
  const portrait=()=>e("div",{class:"obs-portrait-pair"},character,...(pet?[pet]:[]));
  const channel=()=>renderOverlayChannel(identity,e,{showGame:false});
  const bar=()=>e("div",{class:"obs-xp-track",role:"progressbar","aria-label":skill?skillName(skill)+" level progress":"Waiting for an XP increase","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":(p?.percent||0).toFixed(1)},e("div",{class:"obs-xp-fill",style:"width:"+(p?.percent||0)+"%"}));
  const remaining=!p?"Waiting for an XP increase":p.next===undefined?"Maximum supported level":number(p.remaining)+" XP to "+(p.level+1);
  const card=e("section",{class:"obs-stream-card obs-alt obs-"+layout,"aria-label":"Microscape "+({ribbon:"XP ribbon",sprites:"animated sprites",sidebar:"vertical sidebar",popup:"level-up alert"}[layout]),...(layout==="popup"?{role:"status"}: {})});
  if(layout==="ribbon")card.append(e("div",{class:"obs-ribbon-channel"},channel()),portrait(),e("div",{class:"obs-ribbon-info"},e("div",{class:"obs-ribbon-heading"},e("strong",{},player.name),e("span",{},skill?skillName(skill)+" · Lv "+p.level:"Watching skill XP")),bar(),e("div",{class:"obs-xp-detail"},e("span",{},remaining),e("span",{},"+"+number(gain)+" XP"))));
  if(layout==="sprites"){
    const petName=art?.pets?.[player.equipment.pet]?.name;
    card.append(portrait(),...(nameplate!=="hide"?[e("div",{class:"obs-sprite-nameplate"},channel(),e("strong",{},player.name),...(petName?[e("span",{},"+ "+petName)]:[]))]:[]));
  }
  if(layout==="sidebar")card.append(e("div",{class:"obs-sidebar-channel"},channel(),e("small",{},"MICROSCAPE")),portrait(),e("h1",{class:"obs-sidebar-name"},player.name),e("div",{class:"obs-sidebar-stats"},e("div",{},e("span",{},"Combat"),e("b",{},String(stats.combatLevel))),e("div",{},e("span",{},"Total level"),e("b",{},number(stats.totalLevel)))),e("div",{class:"obs-skill-line"},e("span",{},skill?skillName(skill):"Watching skill XP"),...(p?[e("b",{},"Lv "+p.level)]:[])),bar(),e("div",{class:"obs-xp-detail"},remaining));
  if(layout==="popup")card.append(portrait(),e("div",{class:"obs-popup-copy"},e("div",{class:"obs-popup-label"},"LEVEL UP",...(event.demo?[e("span",{class:"obs-demo-badge"},"DEMO")]:[])),e("h1",{},skillName(event.skill)),e("div",{class:"obs-popup-level"},"Level "+event.from+" → ",e("strong",{},String(event.to))),e("div",{class:"obs-popup-player"},player.name+(event.demo?" · Simulated preview event":""))));
  return card;
}
