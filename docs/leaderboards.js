import {communityApiBase} from "./api-config.js?v=community-api-20261119";
import {collectCommunityBoards} from "./community-rankings.js?v=requested-communities-20270101";
import {collectPlayerHomes} from "./player-home.js?v=home-achievements-20261216";
export const leaderboardSkills = [["all","Overall · Total levels"],["attack","Attack"],["strength","Strength"],["defense","Defense"],["evilMagic","Evil Magic"],["ranged","Ranged"],["piety","Piety"],["woodcutting","Woodcutting"],["firemaking","Firemaking"],["fishing","Fishing"],["cooking","Cooking"],["mining","Mining"],["smithing","Smithing"],["crafting","Crafting"],["goodMagic","Good Magic"],["fletching","Fletching"],["herblaw","Herblaw"]];
const numericId=/^[1-9][0-9]{0,24}$/;
const number=new Intl.NumberFormat("en");
function base() { return ["localhost","127.0.0.1"].includes(window.location.hostname)?new URL("/api/",window.location.origin):new URL(communityApiBase); }
async function read(endpoint,params,signal) {
  const url=new URL(endpoint,base());url.search=new URLSearchParams(params);
  const response=await fetch(url,{credentials:"omit",cache:"no-store",signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15_000)]):AbortSignal.timeout(15_000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||"Rankings are temporarily unavailable.");
  if(!Number.isFinite(data.checkedAt))throw Error("Rankings returned an unreadable response.");return data;
}
export async function readPlayerRanks(id,signal) {
  if(!numericId.test(id))throw Error("Player rank is unavailable.");
  const data=await read("player-ranks.json",{id},signal);
  if(data.playerId!==id||data.communityId!=="all"||!data.ranks||typeof data.ranks!=="object"||Array.isArray(data.ranks))throw Error("Player rank returned an unreadable response.");
  if(data.ranks.all!=null&&(!Number.isSafeInteger(data.ranks.all)||data.ranks.all<1))throw Error("Player rank returned an unreadable response.");return data;
}
export function renderLeaderboards({main,element:e,crumbs,footer,initialParams=""}) {
  const params=new URLSearchParams(initialParams),skills=new Map(leaderboardSkills);
  let currentCommunity=params.get("community")||"all",currentSkill=params.get("skill")||"all";
  let currentView=params.get("view")==="communities"?"communities":"players";
  const sortKeys=new Set(["average","players","total","name","rank"]);
  let communitySort=sortKeys.has(params.get("sort"))?params.get("sort"):"average";
  let communityOrder=["asc","desc"].includes(params.get("order"))?params.get("order"):(["name","rank"].includes(communitySort)?"asc":"desc");
  const player=numericId.test(params.get("player")||"")?params.get("player"):"0";
  if(currentCommunity!=="all"&&!numericId.test(currentCommunity))currentCommunity="all";
  if(!skills.has(currentSkill))currentSkill="all";
  let communities=[],disposed=false,controller,communityController,lastSnapshot;
  let standings,standingsController,standingsStarted=0,standingsProgress="",forceStandings=false;
  let homesController,forceHomes=false;
  const targetedHomes=new Map();
  let revealSelection=player!=="0",revealFrame;
  const communitySearch=e("input",{type:"search",placeholder:"Search communities…","aria-label":"Find a Twitch community"});
  const communitySelect=e("select",{"aria-label":"Twitch community"},e("option",{value:"all"},"All communities · Global"));
  const communityStatus=e("p",{class:"leaderboard-help",role:"status"},"Loading the community directory…");
  const skillSelect=e("select",{"aria-label":"Rank by skill"},...leaderboardSkills.map(([id,name])=>e("option",{value:id,...(id===currentSkill?{selected:""}:{})},name)));
  const refresh=e("button",{class:"button",type:"button"},"Refresh rankings");
  const status=e("p",{class:"leaderboard-status",role:"status","aria-live":"polite"},"Loading official rankings…");
  const results=e("div",{class:"leaderboard-results","aria-busy":"true"});
  const standingsStatus=e("p",{class:"leaderboard-help",role:"status","aria-live":"polite"});
  const playersTab=e("button",{class:"button filter",type:"button","aria-pressed":String(currentView==="players")},"Player rankings");
  const communitiesTab=e("button",{class:"button filter",type:"button","aria-pressed":String(currentView==="communities")},"Community rankings");
  const communityLabel=e("label",{},"Twitch community",communitySelect);
  communityLabel.hidden=currentView==="communities";
  main.append(e("article",{class:"leaderboards-page"},crumbs(null,"Leaderboards"),e("h1",{},"Leaderboards"),
    e("p",{class:"intro"},"Compare players by total levels or any skill, and communities by their ranked players’ average level. Open a community to see its player rankings."),
    e("div",{class:"actions","aria-label":"Leaderboard views"},playersTab,communitiesTab),
    e("div",{class:"leaderboard-controls"},e("label",{},"Find a community",communitySearch),communityLabel,e("label",{},"Rank by",skillSelect),refresh),
    communityStatus,status,standingsStatus,results,
    e("p",{class:"leaderboard-help"},"Ranks and levels come directly from the game for the selected community and skill. Overall means total skill levels. Since December 17, global lists return up to 500 players; community lists return up to 100. A selected player’s row may also appear. Skill rankings include only players with some XP in that skill; a level-1 player can still qualify. The included-player count and average for a selected skill use that returned skill list. Missing ranks are not treated as zero. This is not a complete player directory."),
    e("p",{class:"leaderboard-help"},"Community rank uses average level: combined total levels divided by ranked players included, or average skill level when a skill is selected. Higher averages rank first; equal averages share a rank. Averages use up to 100 players returned for each community, not every member. Ranks use unrounded averages; the table displays two decimal places. This is a wiki comparison of official lists. Failed checks are excluded and make ranks provisional. Requested communities remain selectable when the game returns no public board; their player count, levels and comparison rank are shown as unavailable."),
    e("p",{class:"leaderboard-help"},"The Community column first matches the game’s community highscores, then checks targeted player ranks for missing homes. A listed allegiance is only a candidate, never proof of a home. Smaller communities link to Twitch because their full rankings are not public. “Not returned” means the public checks could not identify a home; it does not mean the player has none."),
    e("p",{class:"leaderboard-help"},"Player ranks update every minute while this page is visible. Community totals and home-community matches refresh every five minutes. ",e("a",{href:"https://microscape.cc/play/",target:"_blank",rel:"noopener noreferrer"},"Open Microscape ↗"))),footer());
  function fillCommunities() {
    const q=communitySearch.value.trim().toLocaleLowerCase();
    const matches=communities.filter(c=>!q||c.name.toLocaleLowerCase().includes(q)||c.channel?.includes(q));
    const selected=communities.find(c=>c.id===currentCommunity);
    const options=selected&&!matches.some(c=>c.id===selected.id)?[selected,...matches]:matches;
    communitySelect.replaceChildren(e("option",{value:"all"},"All communities · Global"),...options.map(c=>e("option",{value:c.id,...(c.id===currentCommunity?{selected:""}:{})},c.name)));
    if(currentCommunity!=="all"&&!selected)communitySelect.append(e("option",{value:currentCommunity,selected:""},"Community "+currentCommunity));
    communityStatus.textContent=number.format(matches.length)+" matching communities · "+number.format(communities.length)+" listed communities"+(communities.some(c=>c.displayWhenUnranked)?" · Requested communities remain selectable without a public board":"");
  }
  function syncUrl() {
    const q=new URLSearchParams();if(currentView==="communities")q.set("view","communities");if(currentCommunity!=="all"&&currentView==="players")q.set("community",currentCommunity);if(currentSkill!=="all")q.set("skill",currentSkill);if(player!=="0"&&currentView==="players")q.set("player",player);
    if(currentView==="communities"&&(communitySort!=="average"||communityOrder!=="desc")){q.set("sort",communitySort);q.set("order",communityOrder);}
    window.history.replaceState(null,"","/leaderboards/"+(q.size?"?"+q:""));
  }
  function draw(snapshot) {
    if(currentView==="communities"){drawStandings();return;}
    const community=communities.find(c=>c.id===snapshot.communityId)?.name || (snapshot.communityId==="all"?"All communities":"Selected community");
    const heading=e("h2",{},community+" · "+skills.get(snapshot.skillId));
    const caption=e("p",{class:"leaderboard-help"},number.format(snapshot.ranking.length)+" ranked players returned · Select a name to open Player Lookup.");
    caption.append(e("span",{class:"leaderboard-community-coverage"}));
    const selected=snapshot.ranking.find(row=>row.id===player);
    if(selected)caption.append(e("span",{class:"leaderboard-selected-label"},"Selected: "+selected.name+" · #"+number.format(selected.rank)));
    if(!snapshot.ranking.length){results.replaceChildren(heading,e("p",{},communities.find(c=>c.id===snapshot.communityId)?.displayWhenUnranked?"Microscape returned no public player list for this community and skill. This does not establish that the community has no players.":"No rankings were returned for this community and skill."));return;}
    const table=e("table",{},e("thead",{},e("tr",{},...["Rank","Player","Community",snapshot.skillId==="all"?"Total level":"Skill level"].map(label=>e("th",{scope:"col"},label)))),
      e("tbody",{},...snapshot.ranking.map(row=>e("tr",{...(row.id===player?{class:"leaderboard-selected",tabindex:"-1"}:{})},e("td",{},"#"+number.format(row.rank)),
        e("td",{},e("a",{href:"/player-lookup/?"+new URLSearchParams({name:row.name})},row.name),...(row.id===player?[e("span",{class:"leaderboard-selected-label"},"Selected player")]:[])),communityCell(row,snapshot),e("td",{},number.format(row.level))))));
    results.replaceChildren(heading,caption,e("div",{class:"table-wrap",tabindex:"0",role:"region","aria-label":"Player rankings"},table));
    updateCommunityCells();
    loadHomes();
    if(revealSelection&&selected&&!globalThis.__WIKI_PRERENDER__) {
      cancelAnimationFrame(revealFrame);
      revealFrame=requestAnimationFrame(()=>{
        revealFrame=null;
        const row=results.querySelector(".leaderboard-selected");
        if(disposed||!row?.isConnected)return;
        row.focus({preventScroll:true});
        row.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
        revealSelection=false;
      });
    }
  }
  function communityCell(row,snapshot) {
    const cell=e("td",{"data-community-player":row.id});
    const ids=snapshot.communityId!=="all"?[snapshot.communityId]:standings?.skillId===snapshot.skillId?standings.homes.get(row.id)||[]:[];
    if(ids.length===1) {
      const community=communities.find(c=>c.id===ids[0]);
      cell.append(e("a",{href:"/leaderboards/?"+new URLSearchParams({community:ids[0],...(snapshot.skillId!=="all"?{skill:snapshot.skillId}:{})})},community?.name||"Selected community"));
      cell.setAttribute("data-home-verified","");
    } else {
      const fallback=targetedHomes.get(row.id);
      if(fallback?.status==="verified") {
        const home=fallback.community,label=home.name||"Community "+home.id;
        if(typeof home.channel==="string"&&/^[a-z0-9_]{1,25}$/.test(home.channel))cell.append(e("a",{href:"https://www.twitch.tv/"+home.channel,target:"_blank",rel:"noopener noreferrer"},label+" ↗"));
        else cell.append(e("span",{},label));
        cell.setAttribute("data-home-verified","");
      }else cell.textContent=standingsController||homesController&&!fallback?"Checking…":fallback?.status==="not-returned"?"Not returned":fallback?.status==="ambiguous"||ids.length>1?"Multiple matches; refresh to verify":"Unavailable";
    }
    return cell;
  }
  function updateCommunityCells() {
    if(currentView!=="players"||!lastSnapshot)return;
    for(const cell of results.querySelectorAll("[data-community-player]")) {
      const row=lastSnapshot.ranking.find(row=>row.id===cell.getAttribute("data-community-player"));
      if(row){const replacement=communityCell(row,lastSnapshot);cell.replaceChildren(...replacement.childNodes);cell.toggleAttribute("data-home-verified",replacement.hasAttribute("data-home-verified"));}
    }
    const coverage=results.querySelector(".leaderboard-community-coverage");
    if(coverage)coverage.textContent=" Home communities matched: "+results.querySelectorAll("[data-home-verified]").length+" / "+lastSnapshot.ranking.length+(standingsController?" · Checking community lists…":homesController?" · Checking additional homes…":".");
  }
  async function loadHomes() {
    if(disposed||homesController||standingsController||currentView!=="players"||!lastSnapshot||lastSnapshot.communityId!=="all"||standings?.skillId!==lastSnapshot.skillId)return;
    const ids=lastSnapshot.ranking.filter(row=>(standings.homes.get(row.id)||[]).length!==1).map(row=>row.id);
    if(!ids.length)return;
    const request=new AbortController();homesController=request;const force=forceHomes;forceHomes=false;updateCommunityCells();
    try{await collectPlayerHomes({ids,signal:request.signal,force,readHome:(id,signal)=>read("player-home-community.json",{id},signal),onProgress:({id,data,error})=>{if(disposed||homesController!==request)return;targetedHomes.set(id,error?{status:"unavailable"}:data);updateCommunityCells();}});}
    catch{}finally{if(homesController===request){homesController=null;updateCommunityCells();}}
  }
  function drawStandings(focusKey=document.activeElement?.getAttribute("data-community-sort")) {
    status.textContent="Community comparison from official player rankings";
    const heading=e("h2",{},"Community rankings · "+skills.get(currentSkill));
    if(!standings||standings.skillId!==currentSkill){results.replaceChildren(heading,e("p",{},standingsProgress||"Loading community rankings…"));return;}
    const q=communitySearch.value.trim().toLocaleLowerCase();
    const fields={average:"averageLevel",players:"players",total:"totalLevel",name:"name",rank:"rank"};
    const matches=standings.rows.filter(c=>!q||c.name.toLocaleLowerCase().includes(q)||c.channel?.includes(q)).sort((a,b)=>{
      const field=fields[communitySort],comparison=field==="name"?a.name.localeCompare(b.name):a[field]-b[field];
      if(field!=="name"&&(a[field]===null||b[field]===null))return Number(a[field]===null)-Number(b[field]===null)||a.name.localeCompare(b.name);
      return (communityOrder==="asc"?comparison:-comparison)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
    });
    const columns=[["rank","Rank"],["name","Community"],["average",currentSkill==="all"?"Average total level":"Average skill level"],["players","Ranked players included"],["total",currentSkill==="all"?"Combined total levels":"Combined skill levels"]];
    const summary=e("p",{class:"leaderboard-help",role:"status","aria-live":"polite"},(standings.complete?"":"Provisional ranks · ")+number.format(standings.completed)+" of "+number.format(standings.total)+" communities checked successfully. Community rank is based on highest "+(currentSkill==="all"?"average total level":"average skill level")+" per included player. Display sorted by "+columns.find(([key])=>key===communitySort)[1].toLowerCase()+" ("+(communitySort==="name"?(communityOrder==="asc"?"A–Z":"Z–A"):(communityOrder==="asc"?"lowest first":"highest first"))+"). Click a column heading to sort; click again to reverse.");
    const table=e("table",{},e("thead",{},e("tr",{},...columns.map(([key,label])=>{
      const active=communitySort===key,th=e("th",{scope:"col",...(active?{"aria-sort":communityOrder==="asc"?"ascending":"descending"}:{})});
      const button=e("button",{type:"button",class:"market-header-button","data-community-sort":key,"data-active-sort":String(active),"aria-label":"Sort by "+label},label,e("span",{"aria-hidden":"true"},active?(communityOrder==="asc"?"▲":"▼"):"↕"));
      button.addEventListener("click",()=>{communityOrder=active?(communityOrder==="asc"?"desc":"asc"):["name","rank"].includes(key)?"asc":"desc";communitySort=key;syncUrl();drawStandings(key);});
      th.append(button);return th;
    }))),
      e("tbody",{},...matches.map(c=>e("tr",{},e("td",{},c.rank===null?'—':"#"+number.format(c.rank)),e("td",{},e("a",{href:"/leaderboards/?"+new URLSearchParams({community:c.id,...(currentSkill!=="all"?{skill:currentSkill}:{})})},c.name),...(c.players===null?[e('small',{class:'leaderboard-help'},' · Public rankings not returned')]:[])),e("td",{},c.averageLevel===null?'—':c.averageLevel.toLocaleString("en",{minimumFractionDigits:2,maximumFractionDigits:2})),e("td",{},c.players===null?'Not returned':number.format(c.players)+(c.atLimit?" (100-player limit)":"")),e("td",{},c.totalLevel===null?'—':number.format(c.totalLevel))))));
    results.replaceChildren(heading,summary,...(matches.length?[e("div",{class:"table-wrap",tabindex:"0",role:"region","aria-label":"Community rankings"},table)]:[e("p",{},"No communities match this search.")]));
    if(sortKeys.has(focusKey))results.querySelector('[data-community-sort="'+focusKey+'"]')?.focus({preventScroll:true});
  }
  async function loadStandings() {
    if(!communities.length||disposed||standingsController)return;
    if(!forceStandings&&standings?.skillId===currentSkill&&Date.now()-standingsStarted<5*60_000){updateCommunityCells();if(currentView==="communities")drawStandings();return;}
    const request=new AbortController(),skill=currentSkill;standingsController=request;standingsStarted=Date.now();
    const force=forceStandings;forceStandings=false;
    standingsProgress="Checking community lists…";standingsStatus.textContent=standingsProgress;updateCommunityCells();
    try {
      const data=await collectCommunityBoards({communities,skillId:skill,signal:request.signal,force,
        readBoard:(community,skill,signal)=>read("leaderboard.json",{community,skill},signal),
        onProgress:({completed,total})=>{if(disposed||standingsController!==request)return;standingsProgress="Checking communities: "+completed+" / "+total;standingsStatus.textContent=standingsProgress;if(currentView==="communities"&&!standings)drawStandings();}});
      if(disposed||standingsController!==request)return;
      standings=data;standingsProgress="";
      standingsStatus.textContent="Community lists checked "+(data.checkedAt?new Date(data.checkedAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):"just now")+" · "+data.completed+" / "+data.total+" available"+(data.complete?"":" · Some communities could not be checked; ranks are provisional. Refresh to retry.");
    } catch(error) {if(!disposed&&standingsController===request&&error.name!=="AbortError")standingsStatus.textContent="Community rankings are temporarily unavailable. Refresh to retry.";}
    finally {if(standingsController===request){standingsController=null;updateCommunityCells();if(currentView==="communities")drawStandings();else loadHomes();}}
  }
  function changeView(view) {
    currentView=view;playersTab.setAttribute("aria-pressed",String(view==="players"));communitiesTab.setAttribute("aria-pressed",String(view==="communities"));communityLabel.hidden=view==="communities";syncUrl();
    if(view==="communities"){drawStandings();loadStandings();}else if(lastSnapshot)draw(lastSnapshot);else load();
  }
  async function loadCommunities() {
    communityController=new AbortController();
    try {
      const data=await read("communities.json",{},communityController.signal);if(disposed)return;if(!Array.isArray(data.communities))throw Error("The community directory could not be read.");
      communities=data.communities;
      if(currentCommunity!=="all"&&!communities.some(c=>c.id===currentCommunity)) {
        currentCommunity="all";lastSnapshot=null;syncUrl();fillCommunities();load();
      } else {fillCommunities();if(lastSnapshot)draw(lastSnapshot);}
      loadStandings();
    }
    catch(error) { if(disposed||error.name==="AbortError")return;communityStatus.textContent="Community directory unavailable. Global rankings and the current selection still work. Refresh to retry.";if(currentView==="communities"){standingsProgress="The community directory is unavailable. Refresh to retry.";drawStandings();} }
    finally {communityController=null;}
  }
  async function load() {
    controller?.abort();const request=new AbortController();controller=request;refresh.disabled=true;results.setAttribute("aria-busy","true");
    const community=currentCommunity,skill=currentSkill;status.textContent="Loading official rankings…";
    if(lastSnapshot&&(lastSnapshot.communityId!==community||lastSnapshot.skillId!==skill)){lastSnapshot=null;results.replaceChildren();}
    try {
      const snapshot=await read("leaderboard.json",{community,skill,...(player!=="0"?{player}:{})},request.signal);
      if(disposed||controller!==request)return;
      if(!Array.isArray(snapshot.ranking)||snapshot.communityId!==community||snapshot.skillId!==skill)throw Error("The leaderboard returned an unreadable response.");
      lastSnapshot=snapshot;draw(snapshot);if(currentView==="players")status.textContent="Official game rankings · Checked "+new Date(snapshot.checkedAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+" · "+(community==="all"?"Global ranks":"Community ranks");loadStandings();
    } catch(error) {
      if(disposed||controller!==request||error.name==="AbortError")return;
      status.textContent=(error.name==="TimeoutError"?"The ranking check timed out.":error.message)+(lastSnapshot?" Showing the last successful check; rankings may have changed.":" Try Refresh shortly.");
    } finally {if(controller===request){controller=null;if(!disposed){refresh.disabled=false;results.setAttribute("aria-busy","false");}}}
  }
  communitySearch.addEventListener("input",()=>{fillCommunities();if(currentView==="communities")drawStandings();});
  communitySelect.addEventListener("change",()=>{currentCommunity=communitySelect.value;syncUrl();load();});
  skillSelect.addEventListener("change",()=>{homesController?.abort();homesController=null;standingsController?.abort();standingsController=null;standings=null;currentSkill=skillSelect.value;syncUrl();load();loadStandings();});
  playersTab.addEventListener("click",()=>changeView("players"));communitiesTab.addEventListener("click",()=>changeView("communities"));
  refresh.addEventListener("click",()=>{forceHomes=true;homesController?.abort();homesController=null;forceStandings=true;standingsStarted=0;standingsController?.abort();standingsController=null;if(!communityController)loadCommunities();load();loadStandings();});
  const resume=()=>{if(!document.hidden)load();};
  let timer;if(!globalThis.__WIKI_PRERENDER__){if(currentCommunity!=="all")fillCommunities();loadCommunities();load();timer=setInterval(resume,60_000);document.addEventListener("visibilitychange",resume);}
  return ()=>{disposed=true;controller?.abort();communityController?.abort();standingsController?.abort();homesController?.abort();if(revealFrame!=null)cancelAnimationFrame(revealFrame);clearInterval(timer);document.removeEventListener("visibilitychange",resume);};
}
