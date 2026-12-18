import {overlayConfiguration,skillProgress,skillName,overlayStats,freshSnapshot,overlayEvent,trackOverlayXp,overlayRefreshMs} from "./obs-overlay-model.js?v=obs-auto-20261218";
import {readOverlaySnapshot} from "./obs-overlay-data.js?v=obs-auto-20261218";
import {overlayCharacter,overlayPet} from "./obs-overlay-sprite.js?v=obs-pets-20261218";
import {overlayEquipment} from "./obs-overlay-equipment.js?v=obs-pets-20261218";
const root=document.getElementById("obs-overlay-root"),format=new Intl.NumberFormat("en");
const e=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [name,value]of Object.entries(attrs))node.setAttribute(name,String(value));node.append(...children);return node;};
const number=n=>format.format(Math.round(n));
let config,art,artError=false,snapshot={},tracking,controller,disposed=false,characterView,characterKey,petView,petKey,poll,ticker,pending=false,lastRequestAt=0;
function report(ok){if(window.parent!==window)window.parent.postMessage({type:"microscape-obs-status",player:config.player.toLowerCase(),ok},window.location.origin);}
function status(){
  const c=snapshot.community,fresh=!snapshot.communityError&&freshSnapshot(snapshot.communityCheckedAt),live=fresh&&c?.live===true;
  const energy=live&&c.energy?c.energy.toFixed(1)+"× Energy":fresh?c?"Community offline":"Channel not listed":"Checking community…";
  const events=live?c.events.map(event=>overlayEvent(event)).filter(Boolean).join(" · "):null;
  const eventText=!fresh?"Waiting for a fresh community update":events||(live?"No active drops reported for this channel":c?"No live community event reported":"Channel not in current Microscape stream list");
  for(const node of root.querySelectorAll("[data-obs-energy]"))node.textContent=energy;
  for(const node of root.querySelectorAll("[data-obs-event]"))node.textContent=eventText;
  for(const node of root.querySelectorAll("[data-obs-dot]"))node.classList.toggle("live",live);
  const stamp=snapshot.profile?.checkedAt,delayed=snapshot.profileError||!freshSnapshot(stamp);
  for(const node of root.querySelectorAll("[data-obs-stamp]")){node.textContent=!stamp?"Public profile":delayed?"Profile refresh delayed":"Updated "+Math.max(0,Math.floor((Date.now()-stamp)/1000))+"s ago";node.classList.toggle("obs-stale",Boolean(delayed));}
  for(const node of root.querySelectorAll("[data-obs-follow]")){
    const minutes=tracking?.observedAt?Math.max(0,Math.floor((Date.now()-tracking.observedAt)/60000)):0;
    node.textContent=config.skill!=="auto"?"Updates automatically":!tracking?.skill?"Auto · waiting for XP":minutes?"Last XP gain "+minutes+"m ago":"XP gain detected";
  }
}
function render(){
  const player=snapshot.profile?.player,card=e("section",{class:"obs-stream-card","aria-label":"Microscape character overlay"});
  card.append(e("div",{class:"obs-card-top"},e("span",{class:"obs-live-dot","data-obs-dot":""}),e("span",{},config.channel+" · Microscape"),e("span",{class:"obs-energy","data-obs-energy":""})));
  if(player){
    const s=overlayStats(player.exp),skill=config.skill==="auto"?tracking?.skill:config.skill,p=skill?skillProgress(player.exp[skill]):null,gain=skill?Math.max(0,player.exp[skill]-(tracking?.baseline[skill]??player.exp[skill])):0;
    const key=JSON.stringify([player.name,player.equipment]);
    if(art&&(!characterView||key!==characterKey)){characterView?.dispose();characterView=overlayCharacter(player,art,e);characterKey=key;}
    const petId=player.equipment.pet;
    if(!petId){petView?.dispose();petView=null;petKey=null;}
    else if(art&&(!petView||petKey!==petId)){petView?.dispose();petView=overlayPet(petId,art,e);petKey=petId;}
    card.append(e("div",{class:"obs-character-row"},e("div",{class:"obs-portrait-pair"},characterView?.node||e("div",{class:"obs-character-tile obs-art-error"},artError?"Sprite unavailable":"Loading sprite…"),...(petView?[petView.node]:[])),
      e("div",{class:"obs-character-info"},e("div",{class:"obs-character-title"},e("h1",{},player.name),...(player.isMember?[e("small",{},"MEMBER")]:[])),
        e("div",{class:"obs-mini-stats"},e("span",{},"Combat ",e("b",{},String(s.combatLevel))),e("span",{},"Total level ",e("b",{},number(s.totalLevel)))),
        e("div",{class:"obs-skill-line"},e("span",{},skill?skillName(skill)+" ":"Watching skill XP",...(p?[e("b",{},"Lv "+p.level)]:[])),e("small",{"data-obs-follow":""})),
        e("div",{class:"obs-xp-track",role:"progressbar","aria-label":skill?skillName(skill)+" level progress":"Waiting for an XP increase","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":(p?.percent||0).toFixed(1)},e("div",{class:"obs-xp-fill",style:"width:"+(p?.percent||0)+"%"})),
        e("div",{class:"obs-xp-detail"},e("span",{},!p?"Waiting for an XP increase":p.next===undefined?"Maximum supported level":number(p.remaining)+" XP to "+(p.level+1)),e("span",{},p?"+"+number(gain)+" XP since opened":"Checks every 30s")))));
    if(art){
      const equipment=overlayEquipment(player,art.items),metric=(label,value)=>e("div",{},e("dt",{},label),e("dd",{},value));
      card.append(e("section",{class:"obs-equipment","aria-label":"Equipment bonuses and base stats"},
        e("div",{class:"obs-equipment-heading"},e("strong",{},"Equipment bonuses"),e("small",{},"Base gear · buffs excluded")),
        ...(equipment.complete?[e("dl",{class:"obs-equipment-grid"},...equipment.bonuses.map(row=>metric(row.label,row.value)))]:[e("p",{class:"obs-art-error"},"Some equipped item data is unavailable.")]),
        e("dl",{class:"obs-derived-stats"},metric("Max HP",String(equipment.maxHp)),metric("Max melee hit",equipment.maxMeleeHit===null?"—":String(equipment.maxMeleeHit)),metric("Max ranged hit",equipment.maxRangedHit===null?"—":String(equipment.maxRangedHit)))));
    }
  }else card.append(e("p",{class:"obs-empty"},snapshot.profileError||"Loading public player profile…"));
  const avatar=snapshot.community?.avatar;
  card.append(e("div",{class:"obs-event-strip"},...(typeof avatar==="string"&&/^https:\/\/static-cdn\.jtvnw\.net\//.test(avatar)?[e("img",{src:avatar,alt:"",class:"obs-avatar",referrerpolicy:"no-referrer"})]:[e("span",{},"◈")]),e("span",{"data-obs-event":""}),e("small",{"data-obs-stamp":""})));
  root.replaceChildren(...(config.layout==="frame"?[e("div",{class:"obs-frame-heading"},e("strong",{},"MICROSCAPE"),e("span",{},config.channel+" community · ",e("span",{"data-obs-energy":""})))]:[]),card);status();
}
async function refresh(){
  if(disposed||pending)return;pending=true;lastRequestAt=Date.now();
  controller?.abort();controller=new AbortController();
  const request=controller,timeout=setTimeout(()=>request.abort(),20000);
  try{
    const data=await readOverlaySnapshot(config,{signal:request.signal});if(disposed||request!==controller)return;
    if(data.profile&&(!snapshot.profile||data.profile.checkedAt>=snapshot.profile.checkedAt))tracking=trackOverlayXp(tracking,data.profile);
    const profile=data.profile&&(!snapshot.profile||data.profile.checkedAt>=snapshot.profile.checkedAt)?data.profile:snapshot.profile;
    snapshot={...data,profile};render();report(Boolean(data.profile));
  }catch(error){if(disposed||request!==controller)return;snapshot={...snapshot,profileError:"Public profile is temporarily unavailable.",communityError:"Community status is temporarily unavailable."};render();report(false);}
  finally{clearTimeout(timeout);if(request===controller)pending=false;}
}
function start(){if(!poll)poll=setInterval(refresh,overlayRefreshMs);if(!ticker)ticker=setInterval(status,10000);refresh();}
function suspend(){disposed=true;clearInterval(poll);clearInterval(ticker);poll=null;ticker=null;pending=false;controller?.abort();characterView?.dispose();characterView=null;characterKey=null;petView?.dispose();petView=null;petKey=null;}
try{
  config=overlayConfiguration(window.location.search);document.body.dataset.layout=config.layout;
  document.body.style.setProperty("--obs-accent",{teal:"#62d9bc",gold:"#e6be75",violet:"#c2a6ff"}[config.accent]);render();
  fetch(new URL("./player-reference.json?v=patch-20261217",import.meta.url)).then(r=>{if(!r.ok)throw Error("Artwork unavailable");return r.json();}).then(data=>{art=data;if(!disposed)render();}).catch(()=>{artError=true;if(!disposed)render();});
  start();
  window.addEventListener("pagehide",suspend);
  window.addEventListener("pageshow",event=>{if(event.persisted){disposed=false;render();start();}});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!disposed&&Date.now()-lastRequestAt>5000)refresh();});
}catch(error){root.replaceChildren(e("p",{class:"obs-empty"},error.message));}
