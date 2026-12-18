import {communityApiBase} from "./api-config.js?v=community-api-20261119";
import {overlaySkills,validOverlayName} from "./obs-overlay-model.js?v=obs-auto-20261218";
const base=["localhost","127.0.0.1"].includes(window.location.hostname)?new URL("/api/",window.location.origin):new URL(communityApiBase);
async function read(url,signal,fetcher){
  const r=await fetcher(url,{signal,credentials:"omit",cache:"no-store"});
  const data=await r.json();if(!r.ok)throw Error(data.error||"Public data is temporarily unavailable.");return data;
}
export async function readOverlayPlayers(query,{signal,fetcher=fetch}={}){
  const value=query.trim();if(!/^[a-zA-Z0-9_]{2,25}$/.test(value))return [];
  const url=new URL("player-search.json",base);url.searchParams.set("query",value);
  const data=await read(url,signal,fetcher);
  if(!Array.isArray(data.results))throw Error("Player suggestions are temporarily unavailable. You can still enter a full username.");
  return [...new Set(data.results.map(row=>row?.name).filter(validOverlayName))].slice(0,8);
}
export async function readOverlayCommunities({signal,fetcher=fetch}={}){
  const data=await read(new URL("communities.json",base),signal,fetcher);
  if(!Array.isArray(data.communities))throw Error("The community directory is temporarily unavailable.");
  return [...new Map(data.communities.filter(row=>validOverlayName(row?.channel)&&typeof row.name==="string"&&row.name.length<=80).map(row=>[row.channel.toLowerCase(),{channel:row.channel.toLowerCase(),name:row.name}])).values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function matchingOverlayCommunities(communities,query){
  const value=query.trim().toLocaleLowerCase();return communities.filter(row=>!value||row.name.toLocaleLowerCase().includes(value)||row.channel.includes(value));
}
export async function readOverlaySnapshot(config,{signal,fetcher=fetch}={}){
  if(!validOverlayName(config.player)||!validOverlayName(config.channel))throw Error("Enter a valid username.");
  const profileUrl=new URL("player.json",base);profileUrl.searchParams.set("username",config.player);
  const [profile,community]=await Promise.allSettled([
    read(profileUrl,signal,fetcher).then(data=>{
      const p=data?.player;
      if(!Number.isFinite(data?.checkedAt)||!validOverlayName(p?.name)||p.name.toLowerCase()!==config.player.toLowerCase()
        ||!p.equipment||typeof p.equipment!=="object"||Array.isArray(p.equipment)
        ||overlaySkills.some(id=>!Number.isFinite(p.exp?.[id])||p.exp[id]<0))throw Error("The public player profile could not be read.");
      return {checkedAt:data.checkedAt,player:{name:p.name,exp:p.exp,equipment:p.equipment,isMember:p.isMember===true}};
    }),
    read(new URL("stream-communities.json",base),signal,fetcher).then(data=>{
      if(!Number.isFinite(data?.checkedAt)||!Array.isArray(data.streams))throw Error("The community feed could not be read.");return data;
    })
  ]);
  return {profile:profile.status==="fulfilled"?profile.value:null,profileError:profile.status==="rejected"?profile.reason.message:null,
    communityCheckedAt:community.status==="fulfilled"?community.value.checkedAt:null,
    community:community.status==="fulfilled"?community.value.streams.find(row=>row.channel===config.channel)||null:null,
    communityError:community.status==="rejected"?"Community status is temporarily unavailable.":null};
}
