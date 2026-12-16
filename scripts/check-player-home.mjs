import assert from "node:assert/strict";
import {fetchPlayerHome} from "../api-gateway/player-home.js";
import {collectPlayerHomes} from "../docs/player-home.js";
import gateway from "../api-gateway/_worker.js";
const oldFetch=globalThis.fetch,oldCaches=globalThis.caches,calls=[];
let mode="verified",active=0,maxActive=0;
globalThis.caches=undefined;
globalThis.fetch=async(input,options)=>{
  const url=new URL(input),q=JSON.parse(url.searchParams.get("input")||"null");calls.push(url);
  assert.equal(url.origin,"https://microscape.cc");assert.equal(options.credentials,"omit");assert.equal(options.method,undefined);assert(options.signal);
  let data;
  if(url.pathname.endsWith("/character-by-id"))data={id:q.characterId,communityIdAllegiances:mode==="cap"?Array.from({length:30},(_,i)=>String(i+100)):["21","22","21","bad/id",{},"23"],equipment:{secret:"exclude"},activity:{secret:"exclude"}};
  else if(url.pathname.endsWith("/communities"))data=[{twitchId:"22",displayName:"Small Community",streamUrl:"https://www.twitch.tv/small_community",secret:"exclude"}];
  else {
    assert(url.pathname.endsWith("/user-ranks"));assert(q.userId);active++;maxActive=Math.max(maxActive,active);await new Promise(r=>setTimeout(r,1));active--;
    if(mode==="failure")return Response.json({error:"sensitive upstream detail"},{status:503});
    data=mode==="verified"&&q.communityId==="22"?{all:2,secret:"exclude"}:mode==="ambiguous"?{all:1}:mode==="unknown"&&q.communityId==="23"?{all:1}:mode==="malformed"?{all:0}:null;
  }
  return Response.json({result:{data}});
};
try {
  const home=await fetchPlayerHome("1001");assert.equal(home.status,"verified");assert.deepEqual(home.community,{id:"22",overallRank:2,name:"Small Community",channel:"small_community"});assert(!JSON.stringify(home).includes("exclude"));assert(!JSON.stringify(home).includes("Allegiances"));assert.equal(maxActive,3);
  assert.equal(calls.filter(c=>c.pathname.endsWith("/user-ranks")).length,3,"Only unique safe profile candidates are queried");
  mode="none";assert.equal((await fetchPlayerHome("1002")).status,"not-returned","Allegiances alone never count as a home");
  mode="ambiguous";assert.equal((await fetchPlayerHome("1003")).status,"ambiguous");
  mode="unknown";assert.deepEqual((await fetchPlayerHome("1004")).community,{id:"23",overallRank:1,name:null});
  assert.equal(calls.filter(c=>c.pathname.endsWith("/communities")).length,1,"Reuse the public directory for five minutes");
  mode="failure";await assert.rejects(fetchPlayerHome("1005"),/temporarily unavailable/);
  mode="malformed";await assert.rejects(fetchPlayerHome("1006"),/temporarily unavailable/);
  mode="cap";const before=calls.length,limited=await fetchPlayerHome("1007");assert.equal(limited.limited,true);assert.equal(calls.length-before,25,"At most one profile plus 24 targeted queries");
  const request=s=>new Request("https://microscape-wiki-api.pages.dev/player-home-community.json"+s,{headers:{Origin:"https://microscapewiki.com"}});
  const badBefore=calls.length;
  for(const q of ["","?id=0","?id=bad","?id=1001&id=1002","?id=1001&community=22"])assert.equal((await gateway.fetch(request(q),{})).status,400);
  assert.equal(calls.length,badBefore);
  mode="verified";const response=await gateway.fetch(request("?id=1008"),{});assert.equal(response.status,200);assert.equal(response.headers.get("Cache-Control"),"public, max-age=300");assert.equal(response.headers.get("Access-Control-Allow-Origin"),"https://microscapewiki.com");
  mode="failure";const failed=await gateway.fetch(request("?id=1009"),{});assert.equal(failed.status,503);assert.equal(failed.headers.get("Cache-Control"),"no-store");assert(!JSON.stringify(await failed.json()).includes("sensitive"));
}finally{globalThis.fetch=oldFetch;globalThis.caches=oldCaches;}

let reads=0,frontActive=0,maxFront=0;const progress=[];
const readHome=async(id,signal)=>{reads++;frontActive++;maxFront=Math.max(maxFront,frontActive);await new Promise(r=>setTimeout(r,2));frontActive--;signal?.throwIfAborted();return {playerId:id,checkedAt:Date.now(),status:"not-returned",community:null};};
const options={ids:["2011","2012","2013","2014"],readHome,onProgress:x=>progress.push(x)};
await collectPlayerHomes(options);assert.equal(maxFront,2);assert.equal(progress.length,4);
await collectPlayerHomes(options);assert.equal(reads,4,"Fresh verified and negative responses reuse visit cache");
await collectPlayerHomes({...options,force:true});assert.equal(reads,8);
const controller=new AbortController();controller.abort();await assert.rejects(collectPlayerHomes({...options,signal:controller.signal}),{name:"AbortError"});
let invalid;await collectPlayerHomes({ids:["9999"],readHome:async()=>({playerId:"different",checkedAt:1,status:"verified"}),onProgress:x=>invalid=x});assert.equal(invalid.error,true);
console.log("Passed: targeted home proof, safe candidate deduplication, ambiguous/missing homes, unknown names, bounded requests, field omission, route validation, CORS, caching, uncached failures and cancellation.");
