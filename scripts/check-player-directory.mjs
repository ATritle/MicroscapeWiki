import assert from 'node:assert/strict';
import {refreshDirectory,readDirectory,matchingNames} from '../workers/player-directory.mjs';
import {nameDistance} from '../workers/live-drops.mjs';

const data=new Map(),calls=[];
const storage={get:async key=>data.get(key),put:async(key,value)=>data.set(key,value),delete:async key=>data.delete(key),list:async({prefix})=>new Map([...data].filter(([key])=>key.startsWith(prefix)))};
const actual=globalThis.fetch;
let down=false,badBoard=null,revision=0;
globalThis.fetch=async(input,init)=>{
  const url=new URL(input);assert.equal(url.hostname,'microscape.cc');assert.equal(init.credentials,'omit');calls.push(url.href);
  if(down)return Response.json({error:'down'},{status:503});
  if(url.pathname.endsWith('communities-with-highscores'))return Response.json({result:{data:[...Array.from({length:30},(_,i)=>({twitchId:String(i+1)})),{twitchId:'195104909'},{twitchId:'../invalid'}]}});
  assert.equal(url.pathname,'/server/tapi/leaderboard');
  const inputData=JSON.parse(url.searchParams.get('input'));assert.equal(inputData.skillId,'all');assert.equal(inputData.userId,'0');
  if(inputData.communityId===badBoard)return Response.json({error:'down'},{status:503});
  return Response.json({result:{data:{ranking:[{displayName:'User'+inputData.communityId+'v'+revision},{displayName:'SameUser'},{displayName:'<script>'}]}}});
};
try{
  const now=Date.now();
  const first=await refreshDirectory(storage,now);
  assert.equal(first.cursor,24);assert.equal(first.complete,false);
  assert.equal(calls.length,25,'One directory and at most 24 boards per refresh.');
  assert(data.has('board:all')&&data.has('board:195104909'),'Cold start includes global and featured community boards.');
  let snapshot=await readDirectory(storage,now);
  assert(snapshot.names.includes('User195104909v0'));assert.equal(snapshot.names.filter(name=>name==='SameUser').length,1);assert(!snapshot.names.includes('<script>'));
  const second=await refreshDirectory(storage,now+60_000);
  assert.equal(second.cursor,0);assert.equal(second.complete,true);assert.equal(data.size,33);
  revision=1;badBoard='1';
  await refreshDirectory(storage,now+120_000);
  assert(data.get('board:all').names.includes('Userallv1'));
  assert(data.get('board:1').names.includes('User1v0'),'Retain the last successful board during a partial outage.');
  down=true;const previous=data.get('meta');await assert.rejects(refreshDirectory(storage,now+180_000),/unavailable/);
  assert.equal(data.get('meta'),previous);assert((await readDirectory(storage,now+180_000)).names.length>0);
  await assert.rejects(readDirectory(storage,now+8*24*60*60_000),/warming up/,'Do not return names from expired boards indefinitely.');
  const names=['Alpha','xMrTwister23x','Guardian_Down87','MzDunk','MZDUNK','Other','../bad'];
  assert.deepEqual(matchingNames(names,'xmrt',nameDistance),['xMrTwister23x']);
  assert.deepEqual(matchingNames(names,'twister',nameDistance),['xMrTwister23x']);
  assert.equal(matchingNames(names,'mzdnuk',nameDistance)[0].toLowerCase(),'mzdunk');
  assert.deepEqual(matchingNames(names,'no_such_name',nameDistance),[]);
  assert(matchingNames(Array.from({length:20},(_,i)=>'User'+i),'user',nameDistance).length===8);
  console.log('Passed: official-only directory, bounded rotating refresh, cold-start coverage, safe unique names, stale-board retention/expiry, partial and complete outages, partial spelling and result limits.');
}finally{globalThis.fetch=actual;}
