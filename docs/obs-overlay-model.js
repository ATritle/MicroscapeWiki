import {normalizeOverlayAccent,normalizeOverlayColor} from './overlay-themes.js?v=overlay-colors-20261219';
export const overlaySkills=["attack","strength","defense","evilMagic","ranged","piety","woodcutting","firemaking","fishing","cooking","mining","smithing","crafting","goodMagic","fletching","herblaw"];
export const skillName=id=>({evilMagic:"Evil Magic",goodMagic:"Good Magic"}[id]||id[0].toUpperCase()+id.slice(1));
export const validOverlayName=value=>typeof value==="string"&&/^[a-zA-Z0-9_]{1,25}$/.test(value);
export const overlayRefreshMs=30000;
export const overlayLayouts=["card","details","compact","ribbon","sprites","sidebar","popup","frame"];
export const overlayPopupDurationMs=8000;
const thresholds=[0,0];let points=0;
for(let n=1;n<999;n++){points+=Math.floor(n+300*2**(n/7));thresholds[n+1]=Math.floor(points/4)*10;}
export function skillProgress(xp){
  if(!Number.isFinite(xp)||xp<0)throw Error("Skill XP is unavailable.");
  let level=1;while(level<999&&thresholds[level+1]<=xp)level++;
  const next=thresholds[level+1];return {level,next,remaining:next===undefined?0:next-xp,percent:next===undefined?100:(xp-thresholds[level])/(next-thresholds[level])*100};
}
export function overlayStats(exp){
  const levels=Object.fromEntries(overlaySkills.map(id=>[id,skillProgress(exp[id]).level]));
  return {totalLevel:Object.values(levels).reduce((a,b)=>a+b,0),combatLevel:Math.floor((Math.max((levels.attack+levels.strength)/2,levels.ranged,levels.evilMagic)+levels.defense)/2)};
}
export function overlayConfiguration(params){
  const p=new URLSearchParams(params),player=p.get("player")?.trim()||"",channel=p.get("channel")?.trim()||player;
  if(!validOverlayName(player)||!validOverlayName(channel))throw Error("Enter a valid game username and Twitch channel name (letters, numbers and underscores).");
  const config={player,channel:channel.toLowerCase(),skill:overlaySkills.includes(p.get("skill"))?p.get("skill"):"auto",accent:normalizeOverlayAccent(p.get("accent")),layout:overlayLayouts.includes(p.get("layout"))?p.get("layout"):"card",tab:p.get("tab")==="gear"?"gear":"bonuses",size:["small","large"].includes(p.get("size"))?p.get("size"):"standard",position:["top-left","top-right","bottom-right"].includes(p.get("position"))?p.get("position"):"bottom-left",nameplate:p.get("nameplate")==="hide"?"hide":"show"};
  if(config.accent==='custom')config.color=normalizeOverlayColor(p.get('color'));
  if(config.layout==="frame"&&(p.has("frameWidth")||p.has("frameHeight"))){
    for(const [key,fallback]of [["frameWidth",1920],["frameHeight",1080]]){
      const value=p.get(key)??String(fallback);if(!/^\d{3,4}$/.test(value)||Number(value)<240||Number(value)>7680)throw Error("Use OBS canvas dimensions between 240 and 7680 pixels.");config[key]=Number(value);
    }
  }
  return config;
}
// Keep one coordinate system for the frame: text, sprites and panels scale together.
export function overlayFrameViewport(width,height){
  const w=Number.isFinite(width)&&width>0?width:1920,h=Number.isFinite(height)&&height>0?height:1080;
  const scale=Math.min(w/1920,h/1080);return {scale,width:w/scale,height:h/scale};
}
// Infer only an observed XP change. Cached/older profiles cannot reset tracking.
export function trackOverlayXp(state,profile){
  const exp=profile.player.exp;
  if(!state)return {baseline:{...exp},previous:{...exp},checkedAt:profile.checkedAt,skill:null,observedAt:null};
  if(profile.checkedAt<=state.checkedAt)return state;
  const gains=overlaySkills.map(id=>({id,gain:exp[id]-state.previous[id]})).filter(row=>row.gain>0).sort((a,b)=>b.gain-a.gain);
  return {...state,previous:{...exp},checkedAt:profile.checkedAt,...(gains.length?{skill:gains[0].id,observedAt:profile.checkedAt}:{})};
}
// First load establishes a baseline. Only newer snapshots of the same player can trigger alerts.
export function overlayLevelGains(previous,next){
  if(!previous||!next||next.checkedAt<=previous.checkedAt||next.player.name.toLowerCase()!==previous.player.name.toLowerCase())return [];
  return overlaySkills.flatMap(skill=>{
    const from=skillProgress(previous.player.exp[skill]).level,to=skillProgress(next.player.exp[skill]).level;
    return to>from?[{skill,from,to,player:next.player.name,checkedAt:next.checkedAt}]:[];
  });
}
export function overlayUrl(config,base){
  const url=new URL("/overlays/obs/",base);url.search=new URLSearchParams(overlayConfiguration(new URLSearchParams(config))).toString();return url.href;
}
export const freshSnapshot=(stamp,now=Date.now())=>Number.isFinite(stamp)&&stamp<=now+60000&&now-stamp<120000;
export function overlayEvent(event,now=Date.now()){
  if(!["favor","key"].includes(event?.type))return null;
  const name=event.type==="favor"?"Favor drops":"Dungeon keys";
  if(event.endsAt===null)return name+" active";
  if(!Number.isFinite(event.endsAt))return null;
  const minutes=Math.ceil((event.endsAt-now)/60000);return minutes>0?name+" · "+(minutes>=60?Math.floor(minutes/60)+"h ":"")+(minutes%60)+"m left":"Checking event status";
}
