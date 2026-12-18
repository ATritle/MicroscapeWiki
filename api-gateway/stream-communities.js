// One cached public snapshot serves every broadcaster; no session or Twitch tokens.
export class StreamFeedError extends Error {
  constructor(message,status=503){super(message);this.status=status;}
}
export function streamCommunities(rows,checkedAt=Date.now()){
  if(!Array.isArray(rows)||rows.length>10000||rows.some(row=>typeof row?.live!=="boolean"))throw new StreamFeedError("The community feed is temporarily unavailable.");
  const streams=[],seen=new Set();
  for(const row of rows){
    const channel=/^https:\/\/(?:www\.)?twitch\.tv\/([a-zA-Z0-9_]{1,25})\/?$/i.exec(row.streamUrl||"")?.[1].toLowerCase();
    if(!channel||seen.has(channel))continue;
    seen.add(channel);
    const events=[];
    if(row.live)for(const [type,flag,time]of [["favor","hasFestival","festivalRemainingMinutes"],["key","hasDungeonEvent","dungeonEventRemainingMinutes"]]){
      if(row[flag]!==true||row[time]===0)continue;
      events.push({type,endsAt:Number.isFinite(row[time])&&row[time]>0?checkedAt+row[time]*60000:null});
    }
    streams.push({channel,name:typeof row.displayName==="string"?row.displayName.slice(0,80):channel,live:row.live,
      avatar:typeof row.imgUrl==="string"&&/^https:\/\/static-cdn\.jtvnw\.net\//.test(row.imgUrl)?row.imgUrl:null,
      energy:!row.live||row.lr?null:row.isMemberChannel===true?1.3:1.2,events});
  }
  return {checkedAt,streams};
}
export async function streamCommunitiesResponse(url,context){
  if([...url.searchParams].length)throw new StreamFeedError("This feed does not accept filters.",400);
  const key=new Request(new URL("/.cache/stream-communities-v1",url.origin)),cache=globalThis.caches?.default;
  const cached=await cache?.match(key);if(cached)return cached;
  let upstream;
  try{upstream=await fetch("https://microscape.cc/server/tapi/live-communities",{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(12000)});}
  catch{throw new StreamFeedError("The community feed is temporarily unavailable.");}
  if(!upstream.ok)throw new StreamFeedError("The community feed is temporarily unavailable.");
  let body;try{body=await upstream.json();}catch{throw new StreamFeedError("The community feed is temporarily unavailable.");}
  const response=Response.json(streamCommunities(body?.result?.data),{headers:{"Cache-Control":"public, max-age=30","X-Content-Type-Options":"nosniff"}});
  if(cache&&context?.waitUntil)context.waitUntil(cache.put(key,response.clone()));
  return response;
}
