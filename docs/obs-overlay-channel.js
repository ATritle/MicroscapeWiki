const safeName=name=>typeof name==="string"&&name.trim()&&name.length<=80&&!/[\x00-\x1f\x7f]/.test(name);
const safeAvatar=url=>typeof url==="string"&&/^https:\/\/static-cdn\.jtvnw\.net\/jtv_user_pictures\/[a-zA-Z0-9._-]+$/.test(url);
export function overlayChannelIdentity(channel,profile,community){
  const sources=[profile,community].filter(row=>row?.channel===channel);
  return {channel,name:sources.find(row=>safeName(row.name))?.name||channel,avatar:sources.find(row=>safeAvatar(row.avatar))?.avatar||null};
}
export function renderOverlayChannel(identity,e,{showGame=true}={}){
  const fallback=()=>e("span",{class:"obs-channel-placeholder","aria-hidden":"true"},"◈");
  const image=identity.avatar?e("img",{src:identity.avatar,alt:identity.name+" Twitch avatar",class:"obs-avatar",width:20,height:20,referrerpolicy:"no-referrer"}):fallback();
  if(identity.avatar)image.addEventListener("error",()=>image.replaceWith(fallback()),{once:true});
  return e("span",{class:"obs-channel-identity"},e("span",{class:"obs-channel-avatar"},image,e("span",{class:"obs-live-dot","data-obs-dot":"","aria-hidden":"true"})),e("span",{class:"obs-channel-name"},identity.name),...(showGame?[e("span",{class:"obs-channel-game"},"· Microscape")]:[]));
}
