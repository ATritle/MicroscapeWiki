const idPattern=/^[1-9][0-9]{0,24}$/;
const validName=value=>typeof value==="string"&&value.trim().length>0&&value.length<=80&&!/[\u0000-\u001f]/.test(value);
let directory,pendingDirectory;
export class HomeLookupError extends Error {constructor(message="The public home-community check is temporarily unavailable.",status=503){super(message);this.status=status;}}
async function read(procedure,input,signal) {
  const url=new URL(procedure,"https://microscape.cc/server/tapi/");if(input)url.searchParams.set("input",JSON.stringify(input));
  const response=await fetch(url,{credentials:"omit",cache:"no-store",signal});
  if(!response.ok)throw new HomeLookupError();
  const body=await response.json();if(!body?.result||!("data" in body.result))throw new HomeLookupError();return body.result.data;
}
async function communityDirectory() {
  if(directory?.expiresAt>Date.now())return directory.rows;
  if(!pendingDirectory)pendingDirectory=(async()=>{
    const rows=await read("communities",undefined,AbortSignal.timeout(4000));
    if(!Array.isArray(rows)||rows.length>20000)throw new HomeLookupError();
    const normalized=rows.filter(c=>idPattern.test(c?.twitchId)&&validName(c.displayName)).map(c=>{
      const channel=/^https:\/\/(?:www\.)?twitch\.tv\/([a-zA-Z0-9_]{1,25})\/?$/.exec(c.streamUrl)?.[1];
      return {id:c.twitchId,name:c.displayName,...(channel?{channel:channel.toLowerCase()}: {})};
    });
    directory={rows:normalized,expiresAt:Date.now()+300000};return normalized;
  })().finally(()=>{pendingDirectory=undefined;});
  return pendingDirectory;
}
export async function fetchPlayerHome(id) {
  if(!idPattern.test(id))throw new HomeLookupError("Choose a valid player.",400);
  const signal=AbortSignal.timeout(8000),checkedAt=Date.now();
  try {
    const profile=await read("character-by-id",{characterId:id},signal);
    if(!profile||profile.id!==id||!Array.isArray(profile.communityIdAllegiances))throw new HomeLookupError();
    const candidates=[...new Set(profile.communityIdAllegiances.filter(value=>typeof value==="string"&&idPattern.test(value)))];
    const selected=candidates.slice(0,24),verified=[];let next=0,failed=0;
    async function worker(){while(next<selected.length){const communityId=selected[next++];try{
      const ranks=await read("user-ranks",{communityId,userId:id},signal);
      if(ranks==null)continue;
      if(typeof ranks!=="object"||Array.isArray(ranks))throw new HomeLookupError();
      if(ranks.all!=null){if(!Number.isSafeInteger(ranks.all)||ranks.all<1)throw new HomeLookupError();verified.push({id:communityId,overallRank:ranks.all});}
    }catch{failed++;}}}
    await Promise.all(Array.from({length:Math.min(3,selected.length)},worker));
    if(!verified.length&&failed)throw new HomeLookupError();
    if(verified.length!==1)return {checkedAt,source:"Microscape",playerId:id,status:verified.length?"ambiguous":"not-returned",community:null,limited:candidates.length>selected.length};
    const proof=verified[0];let community;
    try{community=(await communityDirectory()).find(c=>c.id===proof.id);}catch{}
    return {checkedAt,source:"Microscape",playerId:id,status:"verified",community:{...proof,...(community||{name:null})}};
  }catch(error){if(error instanceof HomeLookupError)throw error;throw new HomeLookupError();}
}
