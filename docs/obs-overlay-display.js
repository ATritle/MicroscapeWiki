import {overlayConfiguration,skillProgress,skillName,overlayStats,freshSnapshot,overlayEvent} from "./obs-overlay-model.js?v=obs-beta-20261218";
import {readOverlaySnapshot} from "./obs-overlay-data.js?v=obs-beta-20261218";
import {overlayCharacter} from "./obs-overlay-sprite.js?v=obs-beta-20261218";
const root=document.getElementById("obs-overlay-root"),format=new Intl.NumberFormat("en");
const e=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [name,value]of Object.entries(attrs))node.setAttribute(name,String(value));node.append(...children);return node;};
const number=n=>format.format(Math.round(n));
let config,art,snapshot={},baseline,controller,disposed=false;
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
  for(const node of root.querySelectorAll("[data-obs-stamp]")){node.textContent=!stamp?"Public profile":delayed?"Profile refresh delayed":"Profile "+new Date(stamp).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});node.classList.toggle("obs-stale",Boolean(delayed));}
}
function render(){
  const player=snapshot.profile?.player,card=e("section",{class:"obs-stream-card","aria-label":"Microscape character overlay"});
  card.append(e("div",{class:"obs-card-top"},e("span",{class:"obs-live-dot","data-obs-dot":""}),e("span",{},config.channel+" · Microscape"),e("span",{class:"obs-energy","data-obs-energy":""})));
  if(player){
    const s=overlayStats(player.exp),p=skillProgress(player.exp[config.skill]),gain=Math.max(0,player.exp[config.skill]-(baseline?.[config.skill]??player.exp[config.skill]));
    card.append(e("div",{class:"obs-character-row"},art?overlayCharacter(player,art,e):e("div",{class:"obs-character-tile obs-art-error"},"Sprite unavailable"),
      e("div",{class:"obs-character-info"},e("div",{class:"obs-character-title"},e("h1",{},player.name),...(player.isMember?[e("small",{},"MEMBER")]:[])),
        e("div",{class:"obs-mini-stats"},e("span",{},"Combat ",e("b",{},String(s.combatLevel))),e("span",{},"Total level ",e("b",{},number(s.totalLevel)))),
        e("div",{class:"obs-skill-line"},e("span",{},skillName(config.skill)+" ",e("b",{},"Lv "+p.level)),e("small",{},"Tracking selected skill")),
        e("div",{class:"obs-xp-track",role:"progressbar","aria-label":skillName(config.skill)+" level progress","aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":p.percent.toFixed(1)},e("div",{class:"obs-xp-fill",style:"width:"+p.percent+"%"})),
        e("div",{class:"obs-xp-detail"},e("span",{},p.next===undefined?"Maximum supported level":number(p.remaining)+" XP to "+(p.level+1)),e("span",{},"+"+number(gain)+" XP since opened")))));
  }else card.append(e("p",{class:"obs-empty"},snapshot.profileError||"Loading public player profile…"));
  const avatar=snapshot.community?.avatar;
  card.append(e("div",{class:"obs-event-strip"},...(typeof avatar==="string"&&/^https:\/\/static-cdn\.jtvnw\.net\//.test(avatar)?[e("img",{src:avatar,alt:"",class:"obs-avatar",referrerpolicy:"no-referrer"})]:[e("span",{},"◈")]),e("span",{"data-obs-event":""}),e("small",{"data-obs-stamp":""})));
  root.replaceChildren(...(config.layout==="frame"?[e("div",{class:"obs-frame-heading"},e("strong",{},"MICROSCAPE"),e("span",{},config.channel+" community · ",e("span",{"data-obs-energy":""})))]:[]),card);status();
}
async function refresh(){
  controller?.abort();controller=new AbortController();
  const request=controller,timeout=setTimeout(()=>request.abort(),20000);
  try{
    const data=await readOverlaySnapshot(config,{signal:request.signal});if(disposed||request!==controller)return;
    if(data.profile&&!baseline)baseline={...data.profile.player.exp};
    snapshot={...data,profile:data.profile||snapshot.profile};render();report(Boolean(data.profile));
  }catch(error){if(disposed||request!==controller)return;snapshot={...snapshot,profileError:"Public profile is temporarily unavailable.",communityError:"Community status is temporarily unavailable."};render();report(false);}
  finally{clearTimeout(timeout);}
}
try{
  config=overlayConfiguration(window.location.search);document.body.dataset.layout=config.layout;
  document.body.style.setProperty("--obs-accent",{teal:"#62d9bc",gold:"#e6be75",violet:"#c2a6ff"}[config.accent]);render();
  fetch(new URL("./player-reference.json?v=patch-20261217",import.meta.url)).then(r=>{if(!r.ok)throw Error("Artwork unavailable");return r.json();}).then(data=>{if(!disposed){art=data;render();}}).catch(()=>{});
  refresh();const poll=setInterval(refresh,60000),ticker=setInterval(status,10000);
  window.addEventListener("pagehide",()=>{disposed=true;clearInterval(poll);clearInterval(ticker);controller?.abort();},{once:true});
}catch(error){root.replaceChildren(e("p",{class:"obs-empty"},error.message));}
