import {communityApiBase} from "./api-config.js?v=community-api-20261119";
import {overlaySkills,validOverlayName} from "./obs-overlay-model.js?v=overlay-colors-20261219";
const base=["localhost","127.0.0.1"].includes(window.location.hostname)?new URL("/api/",window.location.origin):new URL(communityApiBase);
const channelProfiles=new Map();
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
  return [...new Map(data.communities.filter(row=>validOverlayName(row?.channel)&&typeof row.name==="string"&&row.name.length<=80).map(row=>[row.channel.toLowerCase(),{channel:row.channel.toLowerCase(),name:row.name,...(/^https:\/\/static-cdn\.jtvnw\.net\/jtv_user_pictures\/[a-zA-Z0-9._-]+$/.test(row.avatar||'')?{avatar:row.avatar}:{})}])).values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function matchingOverlayCommunities(communities,query){
  const value=query.trim().toLocaleLowerCase();return communities.filter(row=>!value||row.name.toLocaleLowerCase().includes(value)||row.channel.includes(value));
}
export async function readOverlayChannel(channel,{signal,fetcher=fetch}={}){
  if(!validOverlayName(channel))throw Error("Choose a valid Twitch channel.");
  channel=channel.toLowerCase();
  const cached=channelProfiles.get(channel);
  if(fetcher===fetch&&cached?.expiresAt>Date.now())return cached.profile;
  const [directory,featured]=await Promise.allSettled([
    readOverlayCommunities({signal,fetcher}),
    channel==="mzdunk"?read(new URL("mzdunk.json",base),signal,fetcher):Promise.resolve(null)
  ]);
  const profile=directory.status==="fulfilled"?directory.value.find(row=>row.channel===channel):null;
  const twitch=featured.status==="fulfilled"&&Number.isFinite(featured.value?.checkedAt)&&(featured.value.stream===null||featured.value.stream?.channel===channel)?featured.value:null;
  const featuredStream=twitch?.stream?.channel===channel?twitch.stream:null;
  const avatar=featuredStream?.avatarUrl||twitch?.avatarUrl||profile?.avatar;
  const name=featuredStream?.name||profile?.name||(channel==="mzdunk"&&twitch?"MzDunk":null);
  if(typeof name!=="string"||!name.trim()||name.length>80||/[\x00-\x1f\x7f]/.test(name))throw Error("Twitch channel details are unavailable.");
  const result={channel,name,avatar:typeof avatar==="string"&&/^https:\/\/static-cdn\.jtvnw\.net\/jtv_user_pictures\/[a-zA-Z0-9._-]+$/.test(avatar)?avatar:null};
  if(fetcher===fetch){if(channelProfiles.size>=100)channelProfiles.delete(channelProfiles.keys().next().value);channelProfiles.set(channel,{profile:result,expiresAt:Date.now()+3600000});}
  return result;
}
export async function readOverlaySnapshot(config,{signal,fetcher=fetch}={}){
  if(!validOverlayName(config.player)||!validOverlayName(config.channel))throw Error("Enter a valid username.");
  const profileUrl=new URL("player.json",base);profileUrl.searchParams.set("username",config.player);
  const [profile,community,channel]=await Promise.allSettled([
    read(profileUrl,signal,fetcher).then(data=>{
      const p=data?.player;
      if(!Number.isFinite(data?.checkedAt)||!validOverlayName(p?.name)||p.name.toLowerCase()!==config.player.toLowerCase()
        ||!p.equipment||typeof p.equipment!=="object"||Array.isArray(p.equipment)
        ||overlaySkills.some(id=>!Number.isFinite(p.exp?.[id])||p.exp[id]<0))throw Error("The public player profile could not be read.");
      return {checkedAt:data.checkedAt,player:{name:p.name,exp:p.exp,equipment:p.equipment,isMember:p.isMember===true}};
    }),
    read(new URL("stream-communities.json",base),signal,fetcher).then(data=>{
      if(!Number.isFinite(data?.checkedAt)||!Array.isArray(data.streams))throw Error("The community feed could not be read.");return data;
    }),
    readOverlayChannel(config.channel,{signal,fetcher})
  ]);
  return {profile:profile.status==="fulfilled"?profile.value:null,profileError:profile.status==="rejected"?profile.reason.message:null,
    communityCheckedAt:community.status==="fulfilled"?community.value.checkedAt:null,
    community:community.status==="fulfilled"?community.value.streams.find(row=>row.channel===config.channel)||null:null,
    communityError:community.status==="rejected"?"Community status is temporarily unavailable.":null,
    channelProfile:channel.status==="fulfilled"?channel.value:null};
}
