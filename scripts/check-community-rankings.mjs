import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {summarizeCommunities,collectCommunityBoards} from "../docs/community-rankings.js";
import {renderLeaderboards} from "../docs/leaderboards.js";

const communities=[{id:"701",name:"Alpha"},{id:"702",name:"Beta"},{id:"703",name:"Gamma"}];
const board=(communityId,ranking,skillId="all")=>({communityId,skillId,checkedAt:100,ranking});
const player=(id,rank,level)=>({id,rank,level,name:"Player "+id});
const boards=[board("701",[player("10",1,50),player("20",2,40),player("90",999,99999)]),board("702",[player("30",1,90)]),board("703",[player("40",1,60)])];
const summary=summarizeCommunities(communities,boards,"all");
assert.deepEqual(summary.rows.map(r=>[r.name,r.totalLevel,r.rank]),[["Alpha",90,1],["Beta",90,1],["Gamma",60,3]]);
assert.equal(summary.rows[0].averageLevel,45);assert.equal(summary.rows[0].players,2);
assert.deepEqual(summary.homes.get("10"),["701"]);assert(!summary.homes.has("90"),"Selected-player rows beyond rank 100 do not inflate totals");
assert(summary.complete);assert(!summarizeCommunities(communities,boards.slice(0,2),"all").complete);
assert.throws(()=>summarizeCommunities(communities,[boards[0],boards[0]],"all"),/unreadable/);
assert.throws(()=>summarizeCommunities(communities,[board("701",[],"attack")],"all"),/unreadable/);
assert.equal(summarizeCommunities([{id:"1",name:"Full"}],[board("1",Array.from({length:100},(_,i)=>player(String(i+1),i+1,2)))],"all").rows[0].atLimit,true);
const conflict=summarizeCommunities(communities,[boards[0],board("702",[player("10",1,50)])],"all");
assert.deepEqual(conflict.homes.get("10"),["701","702"],"Conflicting lists must remain visible as unresolved, not arbitrarily choose a home");

let reads=0,active=0,maxActive=0,clock=1000;
const many=Array.from({length:9},(_,i)=>({id:String(800+i),name:"Community "+i}));
const readBoard=async(id,skill,signal)=>{reads++;active++;maxActive=Math.max(maxActive,active);await new Promise(resolve=>setTimeout(resolve,2));active--;signal?.throwIfAborted();if(id==="808")throw Error("Temporary failure");return board(id,[player(id,1,2)],skill);};
const options={communities:many,skillId:"all",readBoard,now:()=>clock};
const partial=await collectCommunityBoards(options);assert.equal(partial.completed,8);assert.deepEqual(partial.failed,["808"]);assert(!partial.complete);assert.equal(maxActive,4);
await collectCommunityBoards(options);assert.equal(reads,10,"Fresh successes reuse cache; failed communities retry");
clock+=300001;await collectCommunityBoards(options);assert.equal(reads,19,"Expired lists refresh");
await collectCommunityBoards({...options,force:true});assert.equal(reads,28,"Manual refresh bypasses the visit cache");
const abort=new AbortController();abort.abort();await assert.rejects(collectCommunityBoards({...options,signal:abort.signal}),{name:"AbortError"});

const old={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval};
const {window,document}=parseHTML("<html><body><main></main></body></html>");
window.location=new URL("https://microscapewiki.com/leaderboards/");window.history={replaceState(_state,_title,url){window.location=new URL(url,window.location);}};
globalThis.window=window;globalThis.document=document;globalThis.setInterval=()=>0;globalThis.clearInterval=()=>{};
globalThis.fetch=async(input)=>{const u=new URL(input);if(u.pathname.endsWith("communities.json"))return Response.json({checkedAt:100,communities});if(u.pathname.endsWith("player-home-community.json")){const id=u.searchParams.get("id");return Response.json({checkedAt:100,playerId:id,status:id==="99"?"verified":"not-returned",community:id==="99"?{id:"799",name:"Small Home",channel:"small_home",overallRank:1}:null});}const id=u.searchParams.get("community");return Response.json(id==="all"?board("all",[player("10",1,50),player("99",2,45),player("98",3,44)]):boards.find(b=>b.communityId===id));};
const e=(tag,attrs={},...children)=>{const node=document.createElement(tag);for(const [key,value]of Object.entries(attrs))node.setAttribute(key,value);node.append(...children);return node;};
const main=document.querySelector("main");let dispose;
try {
 dispose=renderLeaderboards({main,element:e,crumbs:()=>e("nav"),footer:()=>e("footer")});
 await new Promise(resolve=>setTimeout(resolve,40));
 assert.deepEqual([...document.querySelectorAll('[aria-label="Player rankings"] th')].map(n=>n.textContent),["Rank","Player","Community","Total level"]);
 assert.equal(document.querySelector('[data-community-player="10"] a').textContent,"Alpha");
 assert(document.querySelector('[data-community-player="10"] a').getAttribute("href").includes("community=701"));
 assert.equal(document.querySelector('[data-community-player="99"] a').getAttribute("href"),"https://www.twitch.tv/small_home","Targeted homes without public boards link to their channel");
 assert.equal(document.querySelector('[data-community-player="98"]').textContent,"Not returned","Unconfirmed candidates must not become a guessed home");
 assert.match(document.querySelector('.leaderboard-community-coverage').textContent,/2 \/ 3/);
 const tab=[...document.querySelectorAll("button")].find(b=>b.textContent==="Community rankings");tab.click();
 assert.equal(tab.getAttribute("aria-pressed"),"true");assert(window.location.search.includes("view=communities"));
 assert.equal(document.querySelectorAll('[aria-label="Community rankings"] tbody tr').length,3);
 const search=document.querySelector('input[type="search"]');search.value="gamma";search.dispatchEvent(new window.Event("input"));
 const row=document.querySelector('[aria-label="Community rankings"] tbody tr');assert(row.textContent.includes("#3"));assert(row.textContent.includes("Gamma"));
 assert.equal(document.querySelectorAll('[aria-label="Community rankings"] tbody tr').length,1,"Search keeps original ranks rather than renumbering results");
} finally {dispose?.();Object.assign(globalThis,old);}
console.log("Passed: community totals, ties, averages, top-100 limits, selected-row exclusion, ambiguous homes, partial failures, bounded requests, cache expiry, manual refresh, cancellation, linked home-community column, view switching and ranked search.");
