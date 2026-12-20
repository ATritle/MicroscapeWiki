// Only public names from leaderboards and verified profiles are retained.
// No profile contents, login credentials or game state are stored.
const validName = value => typeof value === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(value);
const validId = value => typeof value === 'string' && /^[1-9][0-9]{0,24}$/.test(value);
const boardPrefix = 'board:';
const knownPrefix = 'known:';
const batchSize = 24;
const retention = 7 * 24 * 60 * 60_000;
const knownRetention = 30 * 24 * 60 * 60_000;
export const directoryVersion = 2;
const skills = ['attack','strength','defense','evilMagic','ranged','piety',
  'woodcutting','firemaking','fishing','cooking','mining','smithing','crafting',
  'goodMagic','fletching','herblaw'];

async function read(procedure,input) {
  const url = new URL(procedure,'https://microscape.cc/server/tapi/');
  if(input)url.searchParams.set('input',JSON.stringify(input));
  const response = await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6_000)});
  if(!response.ok)throw Error('Public player directory source unavailable.');
  const body = await response.json();
  if(!body?.result || !('data' in body.result))throw Error('Unreadable public player directory source.');
  return body.result.data;
}
export async function refreshDirectory(storage,now=Date.now()) {
  const communities = await read('communities-with-highscores');
  if(!Array.isArray(communities) || communities.length>2_000)throw Error('Unreadable community directory.');
  // Start with the global board and this wiki's community on a cold start.
  const ids = ['all',...new Set(communities.map(row=>row?.twitchId).filter(validId))];
  const featured = ids.indexOf('195104909');
  if(featured>1)ids.splice(1,0,...ids.splice(featured,1));
  const targets = [
    ...['all',...skills].map(skillId=>({key:boardPrefix+'all'+(skillId==='all'?'':':'+skillId),communityId:'all',skillId})),
    ...ids.slice(1).map(communityId=>({key:boardPrefix+communityId,communityId,skillId:'all'}))
  ];
  const previous = await storage.get('meta');
  const sameVersion = previous?.version===directoryVersion;
  const cursor = sameVersion && Number.isSafeInteger(previous?.cursor) && previous.cursor<targets.length ? previous.cursor : 0;
  const selected = targets.slice(cursor,cursor+batchSize);
  const successful = [];
  let next = 0;
  await Promise.all(Array.from({length:Math.min(4,selected.length)},async()=>{
    while(next<selected.length) {
      const target=selected[next++];
      try {
        const board=await read('leaderboard',{communityId:target.communityId,skillId:target.skillId,userId:'0'});
        if(!Array.isArray(board?.ranking) || board.ranking.length>1_000)throw Error('Unreadable public leaderboard.');
        const names=[...new Map(board.ranking.map(row=>row?.displayName).filter(validName).map(name=>[name.toLowerCase(),name])).values()];
        await storage.put(target.key,{checkedAt:now,names});successful.push(target.key);
      } catch { /* Keep the previous successful board during upstream outages. */ }
    }
  }));
  if(!successful.length)throw Error('Public leaderboards are temporarily unavailable.');
  const boards=await storage.list({prefix:boardPrefix});
  const currentKeys=new Set(targets.map(target=>target.key));
  for(const [key,row]of boards)if(!currentKeys.has(key) || row.checkedAt<now-retention)await storage.delete(key);
  for(const [key,row]of await storage.list({prefix:knownPrefix}))if(row.checkedAt<now-knownRetention)await storage.delete(key);
  const cursorAfter=cursor+selected.length>=targets.length?0:cursor+selected.length;
  const complete=(sameVersion&&previous?.complete===true) || cursorAfter===0;
  const meta={version:directoryVersion,checkedAt:now,cursor:cursorAfter,complete};
  await storage.put('meta',meta);
  return meta;
}
export async function readDirectory(storage,now=Date.now()) {
  const [meta,boards,known]=await Promise.all([storage.get('meta'),storage.list({prefix:boardPrefix}),storage.list({prefix:knownPrefix})]);
  const names=new Map();
  for(const row of boards.values())if(row.checkedAt>=now-retention)for(const name of row.names||[])if(validName(name)&&!names.has(name.toLowerCase()))names.set(name.toLowerCase(),name);
  for(const row of known.values())if(row.checkedAt>=now-knownRetention&&validName(row.name))names.set(row.name.toLowerCase(),row.name);
  if(!names.size)throw Error('Public player directory is warming up.');
  return {checkedAt:meta?.checkedAt||now,names:[...names.values()]};
}
export async function rememberPublicName(storage,player,now=Date.now()) {
  if(!validId(player?.id)||!validName(player?.name))throw Error('Invalid public player name.');
  const key=knownPrefix+player.id,previous=await storage.get(key);
  // Polling a profile must not cause a storage write every minute.
  if(previous?.name!==player.name||previous.checkedAt<now-6*60*60_000)await storage.put(key,{name:player.name,checkedAt:now});
}
export function matchingNames(names,query,distance) {
  const unique=[...new Map(names.filter(validName).map(name=>[name.toLowerCase(),name])).values()];
  let matches=unique.filter(name=>name.toLowerCase().includes(query));
  if(!matches.length&&query.length>=4) {
    const allowed=Math.min(4,Math.max(1,Math.floor(query.length/3)));
    const fragments=[query.slice(0,3),query.slice(Math.floor((query.length-3)/2),Math.floor((query.length-3)/2)+3)];
    matches=unique.filter(name=>Math.abs(name.length-query.length)<=allowed && fragments.some(fragment=>name.toLowerCase().includes(fragment)) && distance(name,query)<=allowed);
  }
  const score=name=>name.toLowerCase()===query?-3:name.toLowerCase().startsWith(query)?-2:name.toLowerCase().includes(query)?-1:distance(name,query);
  return matches.sort((a,b)=>score(a)-score(b)||a.localeCompare(b)).slice(0,8);
}
