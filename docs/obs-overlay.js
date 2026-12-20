import {overlaySkills,skillName,overlayConfiguration,overlayUrl} from "./obs-overlay-model.js?v=overlay-colors-20261219";
import {readOverlayPlayers,readOverlayCommunities,matchingOverlayCommunities} from "./obs-overlay-data.js?v=overlay-colors-20261219";
import {overlayAccents} from './overlay-themes.js?v=overlay-colors-20261219';
export function renderObsOverlay({main,element:e,crumbs,footer,initialParams=""}){
  const page=e("article",{class:"obs-overlay-page"}),form=e("form",{class:"obs-setup-form"});
  const field=(label,node,help)=>e("label",{},label,node,...(help?[e("small",{},help)]:[]));
  const player=e("input",{name:"player",id:"obs-player",type:"text",required:"",maxlength:25,pattern:"[A-Za-z0-9_]+",placeholder:"e.g. User12345",autocomplete:"off",spellcheck:"false","aria-controls":"obs-player-matches","aria-autocomplete":"list","aria-expanded":"false"});
  const playerMatches=e("div",{id:"obs-player-matches",class:"obs-player-matches",hidden:""});
  const playerField=e("div",{class:"obs-field"},e("label",{for:"obs-player"},"Game username"),player,playerMatches,e("small",{},"Type at least two characters and select a matching player, or enter a full username."));
  const channel=e("input",{name:"channel",id:"obs-channel",type:"text",role:"combobox",maxlength:80,placeholder:"Search communities or enter a channel",autocomplete:"off",spellcheck:"false","aria-controls":"obs-community-matches","aria-autocomplete":"list","aria-expanded":"false","aria-describedby":"obs-community-status"});
  const communityMatches=e("div",{id:"obs-community-matches",class:"obs-player-matches",role:"listbox","aria-label":"Matching Twitch communities",hidden:""});
  const communityStatus=e("small",{id:"obs-community-status",class:"obs-community-status",role:"status"},"Loading the community directory…");
  const communityField=e("div",{class:"obs-field"},e("label",{for:"obs-channel"},"Twitch community (optional)"),channel,communityMatches,communityStatus,
    e("small",{},"Select a community, enter a channel username, or leave blank to use your game username."));
  const skill=e("select",{name:"skill",id:"obs-skill"},e("option",{value:"auto"},"Auto · follow XP gains"),...overlaySkills.map(id=>e("option",{value:id},skillName(id))));
  const skillHelp=e("small",{});
  const accent=e("select",{name:"accent",id:"obs-accent"},...overlayAccents.map(row=>e("option",{value:row.id},row.name)),e('option',{value:'custom'},'Custom color…'));
  const accentColor=e('input',{type:'color',id:'obs-accent-color',value:'#62d9bc','aria-label':'Custom overlay accent'});
  const accentColorField=field('Custom accent',accentColor,'Choose your stream color. Text stays readable on the dark card.');accentColorField.hidden=true;
  const layout=e("select",{name:"layout",id:"obs-layout"},...[['card','Character card · full details'],['details','Compact full details · stats + equipment'],['compact','Readable compact card · character + XP'],['ribbon','XP ribbon · slim progress strip'],['sprites','Sprites only · transparent character + pet'],['sidebar','Vertical sidebar · narrow character card'],['popup','Level-up popup · appears after a level gain'],['frame','Gameplay frame']].map(([value,label])=>e("option",{value},label)));
  const nameplate=e("select",{name:"nameplate",id:"obs-nameplate"},e("option",{value:"show"},"Show player and pet names"),e("option",{value:"hide"},"Hide nameplate · sprites only"));
  const nameplateField=field("Sprite nameplate",nameplate,"Choose whether the transparent sprites include a nameplate and channel avatar.");nameplateField.hidden=true;
  const size=e("select",{name:"size",id:"obs-size"},e("option",{value:"standard"},"Standard · 100%"),e("option",{value:"small"},"Small · 80%"),e("option",{value:"large"},"Large · 125%"));
  const position=e("select",{name:"position",id:"obs-position"},...[['bottom-left','Bottom left'],['bottom-right','Bottom right'],['top-left','Top left'],['top-right','Top right']].map(([value,label])=>e("option",{value},label)));
  const frameWidth=e("input",{id:"obs-frame-width",type:"number",min:240,max:7680,step:1,value:1920,required:""});
  const frameHeight=e("input",{id:"obs-frame-height",type:"number",min:240,max:7680,step:1,value:1080,required:""});
  const frameFields=e("div",{class:"obs-frame-size-fields",hidden:""},field("OBS canvas width",frameWidth),field("OBS canvas height",frameHeight),e("p",{},"Match OBS Settings → Video → Base (Canvas) Resolution. The frame follows the whole canvas and scales its text, sprites and panels together."));
  const frameObsHelp=e("p",{class:"obs-frame-obs-help",hidden:""});
  const previewCaption=e("p",{class:"obs-preview-caption"},"1920 × 1080 scene preview · background is transparent in OBS");
  const layoutHelp=e("small",{id:"obs-format-help"});
  form.append(playerField,communityField,e("label",{},"Skill to showcase",skill,skillHelp),field("Accent",accent),accentColorField,e("label",{},"Overlay format",layout,layoutHelp),field("Overlay size",size,"Standard is 100%; Small is 80% and Large is 125%. Gameplay frame scales automatically to the OBS canvas."),field("Overlay position",position,"Corners are relative to the OBS Browser Source. Size the source to match your scene for the placement shown below."),nameplateField,frameFields,e("button",{type:"submit",class:"button obs-create"},"Create overlay link"));
  const status=e("p",{class:"obs-setup-status",role:"status"},"Enter a username to preview your character and create an OBS link.");
  const placeholder=e("div",{class:"obs-preview-placeholder"},e("span",{"aria-hidden":"true"},"◈"),e("p",{},"Your overlay preview will appear here."));
  const stage=e("div",{class:"obs-preview-stage"},placeholder);
  const output=e("input",{id:"obs-source-url",readonly:"","aria-label":"OBS browser-source URL",placeholder:"Create your overlay above"});
  const copy=e("button",{type:"button",disabled:"",class:"button"},"Copy OBS link"),open=e("button",{type:"button",disabled:"",class:"button"},"Open overlay ↗");
  const demo=e("button",{type:"button",disabled:"",class:"button obs-preview-demo"},"Preview level-up");
  const popupHelp=e("div",{class:"obs-popup-preview-help",hidden:""},e("span",{},"This format stays hidden until a level is gained. Preview a simulated 8-second alert here; the copied OBS link shows actual level gains only."),demo);
  page.append(crumbs(null,"OBS Overlay"),e("div",{class:"obs-title"},e("h1",{},"OBS Overlay"),e("span",{class:"obs-beta"},"BETA")),
    e("p",{class:"intro"},"Show your Microscape character, levels and skill progress on stream. Enter your username, preview the overlay, then copy its link into an OBS Browser Source."),
    form,status,frameObsHelp,previewCaption,popupHelp,stage,e("div",{class:"obs-link-row"},output,copy,open),
    e("section",{class:"obs-instructions"},e("h2",{},"Add it to OBS"),e("ol",{},
      e("li",{},"Enter your Microscape username and choose a skill, layout, card size and corner. Click Create overlay link."),
      e("li",{},"Check the preview, then click Copy OBS link."),
      e("li",{},"In OBS, choose Sources → + → Browser. Paste the link into the URL field."),
      e("li",{},"Set the Browser Source dimensions to match your OBS canvas, such as Width 1920 and Height 1080 for a 1080p scene. Keep the source aligned to the scene's top-left corner so the chosen card position lines up. Place it above your game capture.")),
      e("p",{},"The overlay background is transparent. For a cleaner game window, use Microscape’s Settings → Streamer Tools → Popup Mode and capture that window beneath the overlay.")),
    e("section",{class:"obs-data-note"},e("h2",{},"What the beta shows"),
      e("p",{},"Your character and equipped pet animate automatically side by side using their in-game motion data. These are display animations, not a live view of your character’s actions."),
      e("p",{},"Channel avatars and display names use the wiki's existing Twitch and community feeds. Active favor and dungeon-key events appear in Character card, Compact card and Gameplay frame; the no-active-drops message is omitted."),
      e("p",{},"Gameplay frame scales as one complete frame to the Browser Source canvas. Set its width and height to your OBS Base (Canvas) Resolution, then use Transform → Fit to Screen and keep it above the game capture. If you place the game in a smaller part of the scene, give the capture and frame the same dimensions and group them in OBS before resizing or moving them."),
      e("p",{},"Compact full details keeps every Character card field in a narrower 400 px layout. Sprites and XP use less padding, bonus rows sit closer together, and HP and max-hit values share compact inline rows. Bonuses and Equipped Gear tabs stay available; equipped-item names wrap beside their icons."),
      e("p",{},"Readable compact card is a 320 px character-and-XP display with a solid backdrop, larger community and XP text, and a compact session-XP badge. It removes the routine update footer for streams focused on another game. It keeps the animated character and pet, combat and total levels, skill progress and community status. Equipment panels stay on Character card and Compact full details. Standard size is selected by default; Small and Large scale the selected card to 80% or 125%."),
      e("p",{},"XP ribbon (420 × 70 px) puts your channel avatar, animated character and pet, and selected skill progress in one slim line. Sprites only (200 × 144 px) has a fully transparent background and an optional nameplate. Vertical sidebar (220 × 310 px) keeps character, pet, combat and total levels, and skill XP in a narrow card. These are Standard-size dimensions."),
      e("p",{},"Level-up popup (380 × 132 px) is normally invisible. After the first profile check establishes a baseline, a newer public profile that shows a higher skill level triggers an 8-second alert. It watches all skills; multiple skill gains appear one after another. Alerts follow the 30-second profile checks and may lag the game. The setup's Preview level-up button is clearly labelled DEMO and is excluded from copied OBS links."),
      e("p",{},"Switch between Bonuses and Equipped Gear above the equipment panel. Choose a tab in the preview before copying your link to use it as the starting view. In OBS, right-click the Browser Source and choose Interact to click the tabs."),
      e("p",{},"Equipment bonuses and base max-hit values use the same formulas as the Equipment panel. Max HP is the greater of 10 or combat level; it is not your current remaining health. Active potion and prayer bonuses are not public and are excluded."),
      e("p",{},"Combat level, total level, skill levels, XP progress and XP gained refresh automatically every 30 seconds. No manual overlay reload is needed during a session; cached public data can lag slightly."),
      e("p",{},"Auto waits for an XP increase, then follows the skill with the largest XP gain between profile checks. If no more XP is reported, it keeps the last observed skill on screen and shows how long ago that gain was detected. Choose a specific skill to keep its progress bar fixed."),
      e("p",{},"XP changes are an estimate of recent training, not a verified live activity. Exact activity, location, current health and loot alerts are not connected. Community live status refers to the game’s Streams list. XP gained resets when the overlay reloads."),
      e("p",{},"No sign-in, download or local script is needed. This community overlay reads public data and does not control your character.")));
  main.append(page,footer());
  let iframe,disposed=false,current,communities=[],communityController,suggestionController,suggestionTimer,suggestionVersion=0,unapplied=false,preferredTab="bonuses",previewWidth=1920,previewHeight=1080;
  const resizePreview=()=>{if(iframe)iframe.style.transform="scale("+stage.clientWidth/previewWidth+")";};
  const previewObserver=typeof ResizeObserver!=="undefined"&&!globalThis.__WIKI_PRERENDER__?new ResizeObserver(resizePreview):null;previewObserver?.observe(stage);
  function layoutControls(){
    size.disabled=position.disabled=layout.value==="frame";nameplateField.hidden=layout.value!=="sprites";nameplate.disabled=layout.value!=="sprites";
    frameFields.hidden=frameWidth.disabled=frameHeight.disabled=layout.value!=="frame";if(layout.value!=="frame")frameObsHelp.hidden=true;
    skill.disabled=layout.value==="sprites";skillHelp.textContent=layout.value==="sprites"?"This format shows your character and pet without a skill bar.":layout.value==="popup"?"Actual alerts watch all skills. This selection chooses the skill used by Preview level-up.":"Auto follows observed XP gains. Choose a specific skill to keep its bar on screen.";
    layoutHelp.textContent={card:"Full details, equipment bonuses and equipped gear · 480 px wide.",details:"All character-card information in a tighter 400 px layout, with both equipment tabs.",compact:"Larger community and XP text, animated character and pet · 320 px wide.",ribbon:"A slim skill-progress strip with your character and pet · 420 × 70 px.",sprites:"Transparent animated character and pet with an optional nameplate · 200 × 144 px.",sidebar:"A narrow card for beside a webcam or game window · 220 × 310 px.",popup:"Hidden until a skill level increases · 8-second alert · 380 × 132 px.",frame:"A full-canvas frame that scales proportionally with your game scene. Match its source dimensions below to OBS."}[layout.value];
  }
  layoutControls();
  function dirty(){if(iframe){unapplied=true;copy.disabled=true;open.disabled=true;demo.disabled=true;status.dataset.state="loading";status.textContent="Click Create overlay link to apply your changes.";}}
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
  function hideCommunities(){communityMatches.hidden=true;communityMatches.replaceChildren();channel.setAttribute("aria-expanded","false");}
  function fillCommunities(){
    const matches=matchingOverlayCommunities(communities,channel.value),shown=matches.slice(0,20);
    const buttons=shown.map(row=>{const b=e("button",{type:"button",class:"obs-player-option",role:"option","aria-selected":"false"},row.name);b.addEventListener("click",()=>{channel.value=row.name;hideCommunities();communityStatus.textContent="Selected community: "+row.name;dirty();channel.focus();hideCommunities();});return b;});
    buttons.forEach((b,index)=>b.addEventListener("keydown",event=>{if(["ArrowDown","ArrowUp"].includes(event.key)){event.preventDefault();buttons[(index+(event.key==="ArrowDown"?1:buttons.length-1))%buttons.length].focus();}else if(event.key==="Escape"){channel.focus();hideCommunities();}}));
    communityMatches.replaceChildren(...buttons);communityMatches.hidden=!buttons.length;channel.setAttribute("aria-expanded",String(buttons.length>0));
    communityStatus.textContent=matches.length?matches.length+" matching communities"+(matches.length>20?" · showing the first 20; type to narrow the list":""):communities.length?"No matching community. You can enter a Twitch channel username directly.":"You can enter a Twitch channel username directly while the directory loads.";
  }
  async function loadCommunities(){
    communityController=new AbortController();
    try{communities=await readOverlayCommunities({signal:communityController.signal});if(disposed)return;
      const initial=communities.find(row=>row.channel===channel.value.toLowerCase());if(initial)channel.value=initial.name;
      if(document.activeElement===channel)fillCommunities();else communityStatus.textContent=communities.length+" communities available · type to search";
    }catch(error){if(!disposed)communityStatus.textContent="Community list unavailable. You can still enter a Twitch channel username directly.";}
  }
  function create(){
    const value=channel.value.trim(),match=communities.find(row=>row.channel===value.toLowerCase()||row.name.toLocaleLowerCase()===value.toLocaleLowerCase());
    try{current=overlayConfiguration(new URLSearchParams({player:player.value.trim(),channel:match?.channel||value,skill:skill.value,accent:accent.value,...(accent.value==='custom'?{color:accentColor.value}:{}),layout:layout.value,tab:preferredTab,size:size.value,position:position.value,nameplate:nameplate.value,...(layout.value==="frame"?{frameWidth:frameWidth.value,frameHeight:frameHeight.value}:{})}));}
    catch(error){status.textContent=error.message;status.dataset.state="error";return;}
    const url=overlayUrl(current,window.location.origin);unapplied=false;copy.disabled=true;open.disabled=true;demo.disabled=true;output.value=url;clearSuggestions();hideCommunities();popupHelp.hidden=current.layout!=="popup";
    status.textContent="Loading your public profile…";status.dataset.state="loading";iframe?.remove();placeholder.hidden=true;
    const previewUrl=new URL(url);if(current.layout==="popup")previewUrl.searchParams.set("preview","1");
    previewWidth=current.layout==="frame"?current.frameWidth||1920:1920;previewHeight=current.layout==="frame"?current.frameHeight||1080:1080;
    stage.style.aspectRatio=previewWidth+" / "+previewHeight;previewCaption.textContent=previewWidth+" × "+previewHeight+" scene preview · background is transparent in OBS";
    frameObsHelp.hidden=current.layout!=="frame";frameObsHelp.replaceChildren(e("strong",{},"OBS Browser Source: Width "+previewWidth+" · Height "+previewHeight+". "),"Set these in the source’s Properties. Then right-click the source → Transform → Fit to Screen. Keep it above your full-screen game capture; matching the canvas prevents stretching or empty borders.");
    iframe=e("iframe",{src:previewUrl.href,title:"Your Microscape OBS overlay preview",class:"obs-preview-frame",referrerpolicy:"no-referrer",style:"width:"+previewWidth+"px;height:"+previewHeight+"px"});stage.append(iframe);resizePreview();
  }
  const onSubmit=event=>{event.preventDefault();create();};form.addEventListener("submit",onSubmit);
  player.addEventListener("input",()=>{clearSuggestions();dirty();const query=player.value.trim();if(/^[a-zA-Z0-9_]{2,25}$/.test(query)){const version=suggestionVersion;suggestionTimer=setTimeout(()=>suggest(query,version),350);}});
  player.addEventListener("keydown",event=>{if(event.key==="Escape")clearSuggestions();if(event.key==="ArrowDown"&&playerMatches.querySelector("button")){event.preventDefault();playerMatches.querySelector("button").focus();}});
  channel.addEventListener("input",()=>{dirty();fillCommunities();});
  channel.addEventListener("focus",fillCommunities);
  channel.addEventListener("keydown",event=>{const buttons=communityMatches.querySelectorAll("button");if(event.key==="Escape")hideCommunities();else if(["ArrowDown","ArrowUp"].includes(event.key)&&buttons.length){event.preventDefault();buttons[event.key==="ArrowDown"?0:buttons.length-1].focus();}else if(event.key==="Enter"&&!communityMatches.hidden&&buttons.length===1){event.preventDefault();buttons[0].click();}});
  communityField.addEventListener("focusout",event=>{if(!communityField.contains(event.relatedTarget))hideCommunities();});
  for(const control of [skill,accent,accentColor,layout,size,position,nameplate,frameWidth,frameHeight])control.addEventListener("change",dirty);
  accent.addEventListener('change',()=>{accentColorField.hidden=accent.value!=='custom';});
  layout.addEventListener("change",layoutControls);
  const onMessage=event=>{
    if(disposed||!iframe||event.origin!==window.location.origin||event.source!==iframe.contentWindow)return;
    if(event.data?.player!==current?.player.toLowerCase())return;
    if(event.data?.type==="microscape-obs-tab"&&["bonuses","gear"].includes(event.data.tab)){
      preferredTab=event.data.tab;
      if(!unapplied){current.tab=preferredTab;output.value=overlayUrl(current,window.location.origin);status.textContent=(preferredTab==="gear"?"Equipped Gear":"Bonuses")+" selected. Copy the link to use this starting view.";}
      return;
    }
    if(unapplied||event.data?.type!=="microscape-obs-status")return;
    const ok=event.data.ok===true;copy.disabled=!ok;open.disabled=!ok;demo.disabled=!ok;status.dataset.state=ok?"success":"error";
    status.textContent=ok?current.layout==="popup"?"Overlay ready. Use Preview level-up to test it, then copy the link for real level gains.":"Overlay ready. Copy the link below and paste it into OBS.":"Could not refresh the public profile. Check the username or try again shortly.";
  };
  window.addEventListener("message",onMessage);
  demo.addEventListener("click",()=>{if(iframe&&!unapplied&&current.layout==="popup")iframe.contentWindow.postMessage({type:"microscape-obs-preview-level",player:current.player.toLowerCase()},window.location.origin);});
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(output.value);if(!disposed)status.textContent="OBS link copied. Paste it into an OBS Browser Source.";}catch{output.focus();output.select();status.textContent="Select and copy the link above.";}});
  open.addEventListener("click",()=>{if(output.value)window.open(output.value,"_blank","noopener");});
  if(!globalThis.__WIKI_PRERENDER__&&initialParams){
    try{const initial=overlayConfiguration(initialParams);player.value=initial.player;channel.value=initial.channel;skill.value=initial.skill;accent.value=initial.accent;accentColor.value=initial.color||'#62d9bc';accentColorField.hidden=initial.accent!=='custom';layout.value=initial.layout;size.value=initial.size;position.value=initial.position;nameplate.value=initial.nameplate;frameWidth.value=initial.frameWidth||1920;frameHeight.value=initial.frameHeight||1080;preferredTab=initial.tab;layoutControls();create();}catch{}
  }
  if(!globalThis.__WIKI_PRERENDER__)loadCommunities();
  return ()=>{disposed=true;clearSuggestions();communityController?.abort();previewObserver?.disconnect();window.removeEventListener("message",onMessage);iframe?.remove();};
}
