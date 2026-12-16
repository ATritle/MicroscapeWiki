import {tomeAchievementIcons} from "./tome-icons.js?v=tome-book-20261216";
const asset=name=>"./assets/tome/"+name;
const game=name=>"https://microscape.cc/play/assets/"+name;
const categoryDefinitions=[
  ["general","General","stats-C6-_OzOQ.png"],
  ["skills-apprentice","Novice Level Skills","fishing-CBsONSG6.png"],
  ["skills-expert","Expert Level Skills","smithing-DH9FzU-6.png"],
  ["ability-magic","Spell & Prayer Mastery","fireStrike-Dk9YYCBu.png"],
  ["monster-mastery","Monster Mastery","goblin-Duj8-o3f.png"],
  ["boss-mastery","Boss Mastery","skull-CHGY2o7g.png"],
  ["drop-collection","Drop Collection","black2hSword-BPjND95S.png"],
  ["pet-collection","Pet Collection","petBog-ByUg3vom.png"],
  ["ability-other-1","Abilities Mastery I",null,"baker"],
  ["ability-other-2","Abilities Mastery II",null,"telegrab-loot"],
  ["ability-other-3","Abilities Mastery III",null,"protector-of-progryn"]
];
const normalize=value=>value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"");

export function renderAchievementsBook({main,element:e,crumbs,footer,byId,entryLink,renderTable,initialParams=""}) {
  const entries=[...byId.values()].filter(entry=>entry.category==="achievements"),params=new URLSearchParams(initialParams);
  let selected=byId.get(params.get("achievement"));if(selected?.category!=="achievements")selected=null;
  let expanded=selected?.achievement.groupId||params.get("category")||"";
  const search=e("input",{type:"search",placeholder:"Search achievements, enemies, skills…",value:params.get("q")||"","aria-label":"Search the Tome"});
  const contents=e("button",{type:"button",class:"button"},"All categories");
  const status=e("p",{class:"tome-search-status",role:"status","aria-live":"polite"});
  const detail=e("section",{class:"tome-page tome-left","aria-label":"Achievement details",tabindex:"0"});
  const categories=e("section",{class:"tome-page tome-right","aria-label":"Achievement categories",tabindex:"0"});
  const book=e("div",{class:"achievement-tome","aria-label":"Open Tome of Knowledge"},e("div",{class:"tome-paper"},detail,categories));
  const tabs=e("nav",{class:"tome-bookmarks","aria-label":"Tome bookmarks"},
    ...[["/","Overview","green","tome-home-B9eH0WmW.png"],["/achievements/","Achievements","red","star-CWhVSjqx.png"],["/foes/","Foes","blue","goblin-Duj8-o3f.png"],["/abilities/","Abilities","tan","abilityBook-DHXupQD2.png"]].map(([href,label,color,icon],i)=>e("a",{href,class:"tome-bookmark"+(i===1?" is-current":""),"aria-label":label,...(i===1?{"aria-current":"page"}:{}),style:"--bookmark-top:"+(14+i*52)+"px"},e("img",{src:asset("label-"+color+"-"+({green:"DidADJfJ",red:"DEHBKAN_",blue:"BKzssUoJ",tan:"CKyFZWfG"}[color])+".png"),alt:""}),e("img",{src:asset(icon),alt:"",class:"tome-bookmark-icon"}))));
  book.prepend(tabs);
  main.append(crumbs(null,"Achievements"),e("h1",{},"Achievements"),e("p",{class:"intro"},"Explore the Tome of Knowledge. Open a category, then choose an achievement to see how to earn it."),
    e("div",{class:"tome-toolbar"},e("label",{},"Find in the Tome",search),contents),status,
    e("div",{class:"tome-viewport",tabindex:"0","aria-label":"Tome of Knowledge book; scroll horizontally on smaller screens"},e("div",{class:"tome-stage"},book)),
    e("p",{class:"tome-catalog-note"},"184 achievements · 12 feats. This is a reference catalog; your personal completion is shown in the game. ",e("a",{href:"https://microscape.cc/credits/",target:"_blank",rel:"noopener noreferrer"},"Original Microscape artwork and fonts ↗")),footer());

  function icon(src){return e("img",{src,alt:"",class:"tome-icon",loading:"lazy",referrerpolicy:"no-referrer"});}
  function divider(){return e("div",{class:"tome-divider","aria-hidden":"true"});}
  function updateUrl(){
    if(globalThis.__WIKI_PRERENDER__)return;
    const q=new URLSearchParams();if(expanded)q.set("category",expanded);if(selected)q.set("achievement",selected.id);if(search.value.trim())q.set("q",search.value.trim());
    window.history.replaceState(null,"","/achievements/"+(q.size?"?"+q:""));
  }
  function reset(){selected=null;expanded="";search.value="";drawDetails();drawCategories();updateUrl();}
  contents.addEventListener("click",reset);
  search.addEventListener("input",()=>{drawCategories();updateUrl();});
  function drawDetails(){
    detail.scrollTop=0;
    if(!selected){
      detail.replaceChildren(e("h2",{class:"tome-title"},"Achievements"),e("p",{class:"tome-flavor"},"The realm judges not by words, but by action. This tome bears witness."),divider(),
        e("p",{},"A record of accomplishments across all disciplines."),e("div",{class:"tome-cover-count"},e("span",{},"184"),e("span",{},"Achievements"),e("small",{},"+ 12 feats to discover")),
        e("p",{class:"tome-cover-help"},"Open a category on the facing page. Select an achievement to read its requirements, rewards and how to get it."));return;
    }
    const entry=selected,facts=new Map(entry.facts||[]);
    const title=e("h2",{class:"tome-title",tabindex:"-1"},entry.title);
    detail.replaceChildren(title,e("p",{class:"tome-detail-group"},entry.group+(entry.achievement.isFeat?" · Feat":"")),divider(),
      e("div",{class:"tome-achievement-heading"},icon(tomeAchievementIcons[entry.id]||entry.artwork),e("p",{},facts.get("Requirement"))),
      ...entry.sections.map(([heading,text])=>e("section",{},e("h3",{},heading),e("p",{},text))),
      ...entry.tables.map(table=>e("section",{},e("h3",{},table.title),renderTable(table,entry.related,new Map(),table.showItemIcons===true))),
      e("section",{},e("h3",{},"Achievement details"),e("dl",{class:"tome-facts"},...entry.facts.flatMap(([key,value])=>[e("dt",{},key),e("dd",{},value)]))),
      e("section",{},e("h3",{},"Explore related entries"),e("div",{class:"tome-related"},...entry.related.map(id=>entryLink(id)))),
      e("p",{class:"tome-full-link"},entryLink(entry.id,"Open this achievement’s wiki page ↗")),
      e("details",{class:"tome-sources"},e("summary",{},"Sources"),e("ul",{},...entry.sources.map(([label,href])=>e("li",{},e("a",{href},label))))));
  }
  function drawCategories(){
    const tokens=normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    const matches=entries.filter(entry=>tokens.every(token=>normalize([entry.title,entry.group,entry.summary,...entry.sections.flatMap(s=>[s[0],s[1]]),...entry.facts.flat()].join(" ")).includes(token)));
    status.textContent=search.value.trim()?matches.length+" matching "+(matches.length===1?"achievement":"achievements"):"";
    categories.replaceChildren(e("h2",{class:"tome-category-heading"},"Categories"));
    for(const [id,name,file,abilityId] of categoryDefinitions){
      const group=matches.filter(entry=>entry.achievement.groupId===id);if(!group.length)continue;
      const regular=group.filter(entry=>!entry.achievement.isFeat).length,feats=group.length-regular;
      const groupIcon=file?game(file):byId.get(abilityId)?.artwork||asset("star-CWhVSjqx.png");
      const label=e("summary",{},icon(groupIcon),e("span",{class:"tome-category-label"},e("span",{},name),e("small",{},regular+" achievements"+(feats?" · "+feats+" feats":""))),e("span",{class:"tome-chevron","aria-hidden":"true"},"›"));
      const list=e("div",{class:"tome-achievement-list",role:"list"});
      const disclosure=e("details",{class:"tome-category","data-tome-category":id,...(expanded===id||tokens.length?{open:""}:{})},label,list);
      for(const entry of group){
        const button=e("button",{type:"button",class:"tome-achievement-row","data-achievement":entry.id,...(selected?.id===entry.id?{"aria-current":"true"}:{})},icon(tomeAchievementIcons[entry.id]||entry.artwork),e("span",{},e("span",{},entry.title),e("small",{},entry.achievement.isFeat?"Feat":entry.achievement.rewards?"View rewards":entry.summary)),e("span",{class:"tome-chevron","aria-hidden":"true"},"›"));
        button.addEventListener("click",()=>{selected=entry;expanded=id;drawDetails();for(const row of categories.querySelectorAll("[data-achievement]")){if(row===button)row.setAttribute("aria-current","true");else row.removeAttribute("aria-current");}updateUrl();detail.querySelector("h2").focus({preventScroll:true});});
        list.append(e("div",{role:"listitem"},button));
      }
      disclosure.addEventListener("toggle",()=>{if(!categories.contains(disclosure)||tokens.length)return;if(disclosure.open){expanded=id;for(const other of categories.querySelectorAll("details[open]"))if(other!==disclosure)other.open=false;}else if(expanded===id)expanded="";updateUrl();});
      categories.append(disclosure);
    }
    if(!matches.length)categories.append(e("p",{class:"tome-empty"},"No achievements found. Try another name or requirement."));
  }
  drawDetails();drawCategories();
}
