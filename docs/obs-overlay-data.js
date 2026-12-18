import {communityApiBase} from "./api-config.js?v=community-api-20261119";
import {overlaySkills,validOverlayName} from "./obs-overlay-model.js?v=obs-beta-20261218";
const base=["localhost","127.0.0.1"].includes(window.location.hostname)?new URL("/api/",window.location.origin):new URL(communityApiBase);
async function read(url,signal,fetcher){
  const r=await fetcher(url,{signal,credentials:"omit",cache:"no-store"});
  const data=await r.json();if(!r.ok)throw Error(data.error||"Public data is temporarily unavailable.");return data;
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
