import {overlaySkills,skillName,overlayConfiguration,overlayUrl} from "./obs-overlay-model.js?v=obs-beta-20261218";
export function renderObsOverlay({main,element:e,crumbs,footer,initialParams=""}){
  const page=e("article",{class:"obs-overlay-page"}),form=e("form",{class:"obs-setup-form"});
  const field=(label,node,help)=>e("label",{},label,node,...(help?[e("small",{},help)]:[]));
  const player=e("input",{name:"player",id:"obs-player",type:"text",required:"",maxlength:25,pattern:"[A-Za-z0-9_]+",placeholder:"e.g. User12345",autocomplete:"off",spellcheck:"false"});
  const channel=e("input",{name:"channel",id:"obs-channel",type:"text",maxlength:25,pattern:"[A-Za-z0-9_]+",placeholder:"Same as username",autocomplete:"off",spellcheck:"false"});
  const skill=e("select",{name:"skill",id:"obs-skill"},...overlaySkills.map(id=>e("option",{value:id},skillName(id))));
  const accent=e("select",{name:"accent",id:"obs-accent"},...[['teal','Community teal'],['gold','Lantern gold'],['violet','Twitch violet']].map(([value,label])=>e("option",{value},label)));
  const layout=e("select",{name:"layout",id:"obs-layout"},e("option",{value:"card"},"Character card"),e("option",{value:"frame"},"Gameplay frame"));
  form.append(field("Game username",player),field("Twitch community (optional)",channel,"Use a different channel name here if needed."),field("Skill to showcase",skill,"Choose the progress bar to display."),field("Accent",accent),field("Layout",layout),e("button",{type:"submit",class:"button obs-create"},"Create overlay link"));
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
      e("p",{},"Equipped character appearance, combat level, total level, the selected skill’s level and XP progress, and XP gained since the overlay opened. Public profiles and Microscape community events refresh every 60 seconds; cached data can lag slightly."),
      e("p",{},"The skill is your display choice, not a detected activity. Current activity, location, HP and loot alerts are not connected. Community live status refers to the game’s Streams list. XP gained resets when the overlay reloads."),
      e("p",{},"No sign-in, download or local script is needed. This community overlay reads public data and does not control your character.")));
  main.append(page,footer());
  let iframe,disposed=false,current;
  function create(){
    try{current=overlayConfiguration(new URLSearchParams({player:player.value.trim(),channel:channel.value.trim(),skill:skill.value,accent:accent.value,layout:layout.value}));}
    catch(error){status.textContent=error.message;status.dataset.state="error";return;}
    const url=overlayUrl(current,window.location.origin);copy.disabled=true;open.disabled=true;output.value=url;
    status.textContent="Loading your public profile…";status.dataset.state="loading";iframe?.remove();placeholder.hidden=true;
    iframe=e("iframe",{src:url,title:"Your Microscape OBS overlay preview",class:"obs-preview-frame",referrerpolicy:"no-referrer"});stage.append(iframe);
  }
  const onSubmit=event=>{event.preventDefault();create();};form.addEventListener("submit",onSubmit);
  const onMessage=event=>{
    if(disposed||!iframe||event.origin!==window.location.origin||event.source!==iframe.contentWindow||event.data?.type!=="microscape-obs-status")return;
    if(event.data.player!==current?.player.toLowerCase())return;
    const ok=event.data.ok===true;copy.disabled=!ok;open.disabled=!ok;status.dataset.state=ok?"success":"error";
    status.textContent=ok?"Overlay ready. Copy the link below and paste it into OBS.":"Could not refresh the public profile. Check the username or try again shortly.";
  };
  window.addEventListener("message",onMessage);
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(output.value);if(!disposed)status.textContent="OBS link copied. Paste it into an OBS Browser Source.";}catch{output.focus();output.select();status.textContent="Select and copy the link above.";}});
  open.addEventListener("click",()=>{if(output.value)window.open(output.value,"_blank","noopener");});
  if(!globalThis.__WIKI_PRERENDER__&&initialParams){
    try{const initial=overlayConfiguration(initialParams);player.value=initial.player;channel.value=initial.channel;skill.value=initial.skill;accent.value=initial.accent;layout.value=initial.layout;create();}catch{}
  }
  return ()=>{disposed=true;window.removeEventListener("message",onMessage);iframe?.remove();};
}
