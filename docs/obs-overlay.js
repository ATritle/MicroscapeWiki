import {overlaySkills,skillName,overlayConfiguration,overlayUrl} from "./obs-overlay-model.js?v=obs-auto-20261218";
import {readOverlayPlayers,readOverlayCommunities,matchingOverlayCommunities} from "./obs-overlay-data.js?v=obs-auto-20261218";
export function renderObsOverlay({main,element:e,crumbs,footer,initialParams=""}){
  const page=e("article",{class:"obs-overlay-page"}),form=e("form",{class:"obs-setup-form"});
  const field=(label,node,help)=>e("label",{},label,node,...(help?[e("small",{},help)]:[]));
  const player=e("input",{name:"player",id:"obs-player",type:"text",required:"",maxlength:25,pattern:"[A-Za-z0-9_]+",placeholder:"e.g. User12345",autocomplete:"off",spellcheck:"false","aria-controls":"obs-player-matches","aria-autocomplete":"list","aria-expanded":"false"});
  const playerMatches=e("div",{id:"obs-player-matches",class:"obs-player-matches",hidden:""});
  const playerField=e("div",{class:"obs-field"},e("label",{for:"obs-player"},"Game username"),player,playerMatches,e("small",{},"Type at least two characters and select a matching player, or enter a full username."));
  const communitySearch=e("input",{type:"search",id:"obs-community-search",placeholder:"Search ranked communities…","aria-label":"Find a Twitch community"});
  const channel=e("select",{name:"channel",id:"obs-channel","aria-label":"Twitch community"},e("option",{value:""},"Same as game username"));
  const communityStatus=e("small",{class:"obs-community-status",role:"status"},"Loading the community directory…");
  const customChannel=e("input",{id:"obs-custom-channel",type:"text",maxlength:25,pattern:"[A-Za-z0-9_]+",placeholder:"Channel username",autocomplete:"off",spellcheck:"false"});
  const communityField=e("div",{class:"obs-field"},e("label",{for:"obs-community-search"},"Find a Twitch community"),communitySearch,e("label",{for:"obs-channel"},"Twitch community (optional)"),channel,communityStatus,
    e("details",{class:"obs-custom-community"},e("summary",{},"Channel not listed?"),e("label",{for:"obs-custom-channel"},"Enter a Twitch channel username"),customChannel));
  const skill=e("select",{name:"skill",id:"obs-skill"},e("option",{value:"auto"},"Auto · follow XP gains"),...overlaySkills.map(id=>e("option",{value:id},skillName(id))));
  const accent=e("select",{name:"accent",id:"obs-accent"},...[['teal','Community teal'],['gold','Lantern gold'],['violet','Twitch violet']].map(([value,label])=>e("option",{value},label)));
  const layout=e("select",{name:"layout",id:"obs-layout"},e("option",{value:"card"},"Character card"),e("option",{value:"frame"},"Gameplay frame"));
  form.append(playerField,communityField,field("Skill to showcase",skill,"Auto follows observed XP gains. Choose a specific skill to keep its bar on screen."),field("Accent",accent),field("Layout",layout),e("button",{type:"submit",class:"button obs-create"},"Create overlay link"));
  const status=e("p",{class:"obs-setup-status",role:"status"},"Enter a username to preview your character and create an OBS link.");
  const placeholder=e("div",{class:"obs-preview-placeholder"},e("span",{"aria-hidden":"true"},"◈"),e("p",{},"Your overlay preview will appear here."));
  const stage=e("div",{class:"obs-preview-stage"},e("span",{class:"obs-preview-label"},"PREVIEW BACKGROUND · TRANSPARENT IN OBS"),placeholder);
  const output=e("input",{id:"obs-source-url",readonly:"","aria-label":"OBS browser-source URL",placeholder:"Create your overlay above"});
  const copy=e("button",{type:"button",disabled:"",class:"button"},"Copy OBS link"),open=e("button",{type:"button",disabled:"",class:"button"},"Open overlay ↗");
  page.append(crumbs(null,"OBS Overlay"),e("div",{class:"obs-title"},e("h1",{},"OBS Overlay"),e("span",{class:"obs-beta"},"BETA")),
    e("p",{class:"intro"},"Show your Microscape character, levels and skill progress on stream. Enter your username, preview the overlay, then copy its link into an OBS Browser Source."),
    form,status,stage,e("div",{class:"obs-link-row"},output,copy,open),
    e("section",{class:"obs-instructions"},e("h2",{},"Add it to OBS"),e("ol",{},
      e("li",{},"Enter your Microscape username, choose a skill and click Create overlay link."),
      e("li",{},"Check the preview, then click Copy OBS link."),
      e("li",{},"In OBS, choose Sources → + → Browser. Paste the link into the URL field."),
      e("li",{},"Set Width to 1280 and Height to 720. Place the browser source above your game capture, then move or resize it to suit your scene.")),
      e("p",{},"The overlay background is transparent. For a cleaner game window, use Microscape’s Settings → Streamer Tools → Popup Mode and capture that window beneath the overlay.")),
    e("section",{class:"obs-data-note"},e("h2",{},"What the beta shows"),
      e("p",{},"Your character animates automatically using the same weapon, shield and breathing movements as Player Lookup. These are display animations, not a live view of your character’s actions."),
      e("p",{},"Combat level, total level, skill levels, XP progress and XP gained refresh automatically every 30 seconds. No manual overlay reload is needed during a session; cached public data can lag slightly."),
      e("p",{},"Auto waits for an XP increase, then follows the skill with the largest XP gain between profile checks. If no more XP is reported, it keeps the last observed skill on screen and shows how long ago that gain was detected. Choose a specific skill to keep its progress bar fixed."),
      e("p",{},"XP changes are an estimate of recent training, not a verified live activity. Exact activity, location, HP and loot alerts are not connected. Community live status refers to the game’s Streams list. XP gained resets when the overlay reloads."),
      e("p",{},"No sign-in, download or local script is needed. This community overlay reads public data and does not control your character.")));
  main.append(page,footer());
  let iframe,disposed=false,current,communities=[],communityController,suggestionController,suggestionTimer,suggestionVersion=0,unapplied=false;
  function dirty(){if(iframe){unapplied=true;copy.disabled=true;open.disabled=true;status.dataset.state="loading";status.textContent="Click Create overlay link to apply your changes.";}}
  function clearSuggestions(){clearTimeout(suggestionTimer);suggestionController?.abort();suggestionVersion++;playerMatches.hidden=true;playerMatches.replaceChildren();player.setAttribute("aria-expanded","false");}
  async function suggest(query,version){
    if(disposed||version!==suggestionVersion)return;
    suggestionController=new AbortController();playerMatches.hidden=false;player.setAttribute("aria-expanded","true");playerMatches.replaceChildren(e("p",{role:"status"},"Finding matching players…"));
    try{
      const names=await readOverlayPlayers(query,{signal:suggestionController.signal});if(disposed||version!==suggestionVersion)return;
      const buttons=names.map(name=>{const b=e("button",{type:"button",class:"obs-player-option"},name);b.addEventListener("click",()=>{player.value=name;clearSuggestions();dirty();player.focus();});return b;});
      buttons.forEach((b,index)=>b.addEventListener("keydown",event=>{if(["ArrowDown","ArrowUp"].includes(event.key)){event.preventDefault();buttons[(index+(event.key==="ArrowDown"?1:buttons.length-1))%buttons.length].focus();}else if(event.key==="Escape"){clearSuggestions();player.focus();}}));
      playerMatches.replaceChildren(e("p",{role:"status"},names.length?"Matching players · select a name":"No matching names found. You can still enter a full username."),...buttons);
    }catch(error){if(disposed||version!==suggestionVersion)return;playerMatches.replaceChildren(e("p",{role:"status"},"Player suggestions are unavailable. You can still enter a full username."));}
  }
  function fillCommunities(){
    const matches=matchingOverlayCommunities(communities,communitySearch.value),selected=communities.find(row=>row.channel===channel.value);
    const options=selected&&!matches.includes(selected)?[selected,...matches]:matches,value=channel.value;
    channel.replaceChildren(e("option",{value:""},"Same as game username"),...options.map(row=>e("option",{value:row.channel},row.name)));
    channel.value=options.some(row=>row.channel===value)?value:"";
    communityStatus.textContent=matches.length+" matching ranked communities · "+communities.length+" communities available";
  }
  async function loadCommunities(){
    communityController=new AbortController();
    try{communities=await readOverlayCommunities({signal:communityController.signal});if(disposed)return;
      const initial=communities.find(row=>row.channel===customChannel.value.toLowerCase());
      fillCommunities();if(initial){communitySearch.value="";fillCommunities();channel.value=initial.channel;customChannel.value="";}
    }catch(error){if(!disposed)communityStatus.textContent="Community list unavailable. Use Channel not listed? to enter a channel manually.";}
  }
  function create(){
    try{current=overlayConfiguration(new URLSearchParams({player:player.value.trim(),channel:customChannel.value.trim()||channel.value,skill:skill.value,accent:accent.value,layout:layout.value}));}
    catch(error){status.textContent=error.message;status.dataset.state="error";return;}
    const url=overlayUrl(current,window.location.origin);unapplied=false;copy.disabled=true;open.disabled=true;output.value=url;clearSuggestions();
    status.textContent="Loading your public profile…";status.dataset.state="loading";iframe?.remove();placeholder.hidden=true;
    iframe=e("iframe",{src:url,title:"Your Microscape OBS overlay preview",class:"obs-preview-frame",referrerpolicy:"no-referrer"});stage.append(iframe);
  }
  const onSubmit=event=>{event.preventDefault();create();};form.addEventListener("submit",onSubmit);
  player.addEventListener("input",()=>{clearSuggestions();dirty();const query=player.value.trim();if(/^[a-zA-Z0-9_]{2,25}$/.test(query)){const version=suggestionVersion;suggestionTimer=setTimeout(()=>suggest(query,version),350);}});
  player.addEventListener("keydown",event=>{if(event.key==="Escape")clearSuggestions();if(event.key==="ArrowDown"&&playerMatches.querySelector("button")){event.preventDefault();playerMatches.querySelector("button").focus();}});
  communitySearch.addEventListener("input",fillCommunities);
  channel.addEventListener("change",()=>{customChannel.value="";dirty();});
  customChannel.addEventListener("input",()=>{if(customChannel.value.trim())channel.value="";dirty();});
  for(const control of [skill,accent,layout])control.addEventListener("change",dirty);
  const onMessage=event=>{
    if(disposed||unapplied||!iframe||event.origin!==window.location.origin||event.source!==iframe.contentWindow||event.data?.type!=="microscape-obs-status")return;
    if(event.data.player!==current?.player.toLowerCase())return;
    const ok=event.data.ok===true;copy.disabled=!ok;open.disabled=!ok;status.dataset.state=ok?"success":"error";
    status.textContent=ok?"Overlay ready. Copy the link below and paste it into OBS.":"Could not refresh the public profile. Check the username or try again shortly.";
  };
  window.addEventListener("message",onMessage);
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(output.value);if(!disposed)status.textContent="OBS link copied. Paste it into an OBS Browser Source.";}catch{output.focus();output.select();status.textContent="Select and copy the link above.";}});
  open.addEventListener("click",()=>{if(output.value)window.open(output.value,"_blank","noopener");});
  if(!globalThis.__WIKI_PRERENDER__&&initialParams){
    try{const initial=overlayConfiguration(initialParams);player.value=initial.player;customChannel.value=initial.channel;skill.value=initial.skill;accent.value=initial.accent;layout.value=initial.layout;create();}catch{}
  }
  if(!globalThis.__WIKI_PRERENDER__)loadCommunities();
  return ()=>{disposed=true;clearSuggestions();communityController?.abort();window.removeEventListener("message",onMessage);iframe?.remove();};
}
