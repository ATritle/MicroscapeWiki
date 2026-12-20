import {overlayConfiguration,overlayFrameViewport,skillProgress,skillName,overlayStats,freshSnapshot,overlayEvent,trackOverlayXp,overlayRefreshMs,overlayLevelGains,overlayPopupDurationMs} from "./obs-overlay-model.js?v=overlay-colors-20261219";
import {readOverlaySnapshot} from "./obs-overlay-data.js?v=overlay-colors-20261219";
import {overlayChannelIdentity,renderOverlayChannel} from "./obs-overlay-channel.js?v=obs-branding-20261218";
import {overlayCharacter,overlayPet} from "./obs-overlay-sprite.js?v=obs-pets-20261218";
import {renderOverlayEquipment} from "./obs-overlay-equipment-view.js?v=obs-gear-20261218";
import {renderOverlayFormat,renderReadableCompact} from "./obs-overlay-formats.js?v=obs-details-20261218";
import {applyOverlayAccent} from './overlay-themes.js?v=overlay-colors-20261219';
const root=document.getElementById("obs-overlay-root"),format=new Intl.NumberFormat("en");
const e=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [name,value]of Object.entries(attrs))node.setAttribute(name,String(value));node.append(...children);return node;};
const number=n=>format.format(Math.round(n));
let config,art,artError=false,snapshot={},tracking,controller,disposed=false,characterView,characterKey,petView,petKey,poll,ticker,pending=false,lastRequestAt=0;
let activePopup=null,popupQueue=[],popupTimer;
function resizeFrame(){
  if(config?.layout!=="frame")return;
  const viewport=overlayFrameViewport(window.innerWidth,window.innerHeight);
  root.style.setProperty("--obs-frame-scale",viewport.scale);
  root.style.setProperty("--obs-frame-width",viewport.width+"px");root.style.setProperty("--obs-frame-height",viewport.height+"px");
}
const preview=window.parent!==window&&new URLSearchParams(window.location.search).get("preview")==="1";
function clearSprites(){characterView?.dispose();characterView=null;characterKey=null;petView?.dispose();petView=null;petKey=null;}
function nextPopup(){
  if(disposed||activePopup||!popupQueue.length)return;
  activePopup=popupQueue.shift();render();
  popupTimer=setTimeout(()=>{activePopup=null;render();nextPopup();},overlayPopupDurationMs);
}
function previewPopup(event){
  if(disposed||!preview||config.layout!=="popup"||event.source!==window.parent||event.origin!==window.location.origin||event.data?.type!=="microscape-obs-preview-level"||event.data.player!==config.player.toLowerCase()||!snapshot.profile)return;
  const player=snapshot.profile.player,skill=config.skill==="auto"?tracking?.skill||"fishing":config.skill,from=skillProgress(player.exp[skill]).level;
  clearTimeout(popupTimer);activePopup=null;popupQueue=[{skill,from,to:from+1,player:player.name,demo:true}];nextPopup();
}
function report(ok){if(window.parent!==window)window.parent.postMessage({type:"microscape-obs-status",player:config.player.toLowerCase(),ok},window.location.origin);}
function status(){
  const c=snapshot.community,fresh=!snapshot.communityError&&freshSnapshot(snapshot.communityCheckedAt),live=fresh&&c?.live===true;
  const energy=live&&c.energy?c.energy.toFixed(1)+"× Energy":fresh?c?"Community offline":"Not in game Streams":"Checking community…";
  const events=live?c.events.map(event=>overlayEvent(event)).filter(Boolean).join(" · "):null;
  const eventText=fresh&&events?events:"";
  for(const node of root.querySelectorAll("[data-obs-energy]"))node.textContent=energy;
  for(const node of root.querySelectorAll("[data-obs-event]")){node.textContent=eventText;node.hidden=!eventText;}
  for(const node of root.querySelectorAll("[data-obs-dot]"))node.classList.toggle("live",live);
  const stamp=snapshot.profile?.checkedAt,delayed=snapshot.profileError||!freshSnapshot(stamp);
  for(const node of root.querySelectorAll("[data-obs-stamp]")){node.textContent=!stamp?"Public profile":delayed?"Profile refresh delayed":"Updated "+Math.max(0,Math.floor((Date.now()-stamp)/1000))+"s ago";node.classList.toggle("obs-stale",Boolean(delayed));}
  for(const node of root.querySelectorAll("[data-obs-follow]")){
    const minutes=tracking?.observedAt?Math.max(0,Math.floor((Date.now()-tracking.observedAt)/60000)):0;
    node.textContent=config.skill!=="auto"?"Updates automatically":!tracking?.skill?"Auto · waiting for XP":minutes?"Last XP gain "+minutes+"m ago":"XP gain detected";
  }
}
function render(){
  if(config.layout==="popup"&&!activePopup){clearSprites();root.replaceChildren();return;}
  const player=snapshot.profile?.player,card=e("section",{class:"obs-stream-card","aria-label":"Microscape character overlay"}),identity=overlayChannelIdentity(config.channel,snapshot.channelProfile,snapshot.community);
  card.append(e("div",{class:"obs-card-top"},renderOverlayChannel(identity,e),e("span",{class:"obs-energy","data-obs-energy":""})));
  if(player){
    const s=overlayStats(player.exp),skill=config.skill==="auto"?tracking?.skill:config.skill,p=skill?skillProgress(player.exp[skill]):null,gain=skill?Math.max(0,player.exp[skill]-(tracking?.baseline[skill]??player.exp[skill])):0;
    const key=JSON.stringify([player.name,player.equipment]);
    if(art&&(!characterView||key!==characterKey)){characterView?.dispose();characterView=overlayCharacter(player,art,e);characterKey=key;}
    const petId=player.equipment.pet;
    if(!petId){petView?.dispose();petView=null;petKey=null;}
    else if(art&&(!petView||petKey!==petId)){petView?.dispose();petView=overlayPet(petId,art,e);petKey=petId;}
    if(config.layout==="compact"){
      root.replaceChildren(renderReadableCompact({player,identity,character:characterView?.node||e("div",{class:"obs-character-tile obs-art-error"},artError?"Sprite unavailable":"Loading sprite…"),pet:petView?.node,skill,progress:p,gain,stats:s,delayed:Boolean(snapshot.profileError||!freshSnapshot(snapshot.profile.checkedAt))},e));status();return;
    }
    if(["ribbon","sprites","sidebar","popup"].includes(config.layout)){
      root.replaceChildren(renderOverlayFormat({layout:config.layout,player,identity,character:characterView?.node||e("div",{class:"obs-character-tile obs-art-error"},artError?"Sprite unavailable":"Loading sprite…"),pet:petView?.node,art,skill,progress:p,gain,stats:s,event:activePopup,nameplate:config.nameplate},e));status();return;
    }
    card.append(e("div",{class:"obs-character-row"},e("div",{class:"obs-portrait-pair"},characterView?.node||e("div",{class:"obs-character-tile obs-art-error"},artError?"Sprite unavailable":"Loading sprite…"),...(petView?[petView.node]:[])),
      e("div",{class:"obs-character-info"},e("div",{class:"obs-character-title"},e("h1",{},player.name),...(player.isMember?[e("small",{},"MEMBER")]:[])),
        e("div",{class:"obs-mini-stats"},e("span",{},"Combat ",e("b",{},String(s.combatLevel))),e("span",{},"Total level ",e("b",{},number(s.totalLevel)))),
        e("div",{class:"obs-skill-line"},e("span",{},skill?skillName(skill)+" ":"Watching skill XP",...(p?[e("b",{},"Lv "+p.level)]:[])),e("small",{"data-obs-follow":""})),
        e("div",{class:"obs-xp-track",role:"progressbar","aria-label":skill?skillName(skill)+" level progress":"Waiting for an XP increase","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":(p?.percent||0).toFixed(1)},e("div",{class:"obs-xp-fill",style:"width:"+(p?.percent||0)+"%"})),
        e("div",{class:"obs-xp-detail"},e("span",{},!p?"Waiting for an XP increase":p.next===undefined?"Maximum supported level":number(p.remaining)+" XP to "+(p.level+1)),e("span",{},p?"+"+number(gain)+" XP since opened":"Checks every 30s")))));
    if(art&&config.layout!=="compact"){
      card.append(renderOverlayEquipment(player,art,e,{activeTab:config.tab,onTab:tab=>{
        config.tab=tab;const url=new URL(window.location.href);url.searchParams.set("tab",tab);window.history.replaceState(null,"",url);
        if(window.parent!==window)window.parent.postMessage({type:"microscape-obs-tab",player:config.player.toLowerCase(),tab},window.location.origin);
      }}));
    }
  }else card.append(e("p",{class:"obs-empty"},snapshot.profileError||"Loading public player profile…"));
  card.append(e("div",{class:"obs-event-strip"},e("span",{"data-obs-event":""}),e("small",{"data-obs-stamp":""})));
  if(config.layout==="frame")root.replaceChildren(e("div",{class:"obs-frame-stage"},e("div",{class:"obs-frame-heading"},e("strong",{},"MICROSCAPE"),e("span",{class:"obs-frame-community"},renderOverlayChannel(identity,e,{showGame:false}),e("span",{"data-obs-energy":""}))),card));
  else root.replaceChildren(card);status();
}
async function refresh(){
  if(disposed||pending)return;pending=true;lastRequestAt=Date.now();
  controller?.abort();controller=new AbortController();
  const request=controller,timeout=setTimeout(()=>request.abort(),20000);
  try{
    const data=await readOverlaySnapshot(config,{signal:request.signal});if(disposed||request!==controller)return;
    if(data.profile&&(!snapshot.profile||data.profile.checkedAt>=snapshot.profile.checkedAt))tracking=trackOverlayXp(tracking,data.profile);
    const profile=data.profile&&(!snapshot.profile||data.profile.checkedAt>=snapshot.profile.checkedAt)?data.profile:snapshot.profile;
    const levelGains=config.layout==="popup"?overlayLevelGains(snapshot.profile,profile):[];
    const channelProfile=overlayChannelIdentity(config.channel,data.channelProfile||snapshot.channelProfile,data.community);
    channelProfile.avatar ||= snapshot.channelProfile?.avatar||null;
    snapshot={...data,profile,channelProfile};popupQueue.push(...levelGains);
    if(config.layout==="popup"&&!activePopup&&popupQueue.length)nextPopup();else render();report(Boolean(data.profile));
  }catch(error){if(disposed||request!==controller)return;snapshot={...snapshot,profileError:"Public profile is temporarily unavailable.",communityError:"Community status is temporarily unavailable."};render();report(false);}
  finally{clearTimeout(timeout);if(request===controller)pending=false;}
}
function start(){if(!poll)poll=setInterval(refresh,overlayRefreshMs);if(!ticker)ticker=setInterval(status,10000);refresh();}
function suspend(){disposed=true;clearInterval(poll);clearInterval(ticker);clearTimeout(popupTimer);activePopup=null;popupQueue=[];poll=null;ticker=null;pending=false;controller?.abort();clearSprites();}
try{
  config=overlayConfiguration(window.location.search);document.body.dataset.layout=config.layout;document.body.dataset.position=config.position;
  if(config.layout==="frame"){resizeFrame();window.addEventListener("resize",resizeFrame);}
  document.body.style.setProperty("--obs-scale",{small:.8,standard:1,large:1.25}[config.size]);
  applyOverlayAccent(document.body,config.accent,config.color);render();
  fetch(new URL("./player-reference.json?v=patch-20261217",import.meta.url)).then(r=>{if(!r.ok)throw Error("Artwork unavailable");return r.json();}).then(data=>{art=data;if(!disposed)render();}).catch(()=>{artError=true;if(!disposed)render();});
  start();
  window.addEventListener("message",previewPopup);
  window.addEventListener("pagehide",suspend);
  window.addEventListener("pageshow",event=>{if(event.persisted){disposed=false;render();start();}});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!disposed&&Date.now()-lastRequestAt>5000)refresh();});
}catch(error){root.replaceChildren(e("p",{class:"obs-empty"},error.message));}
