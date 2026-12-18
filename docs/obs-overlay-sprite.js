const images=new Map();
function image(src){
  if(!src)return Promise.reject(Error("Artwork unavailable"));
  if(!images.has(src))images.set(src,new Promise((resolve,reject)=>{
    const img=new Image();img.referrerPolicy="no-referrer";img.onload=()=>resolve(img);img.onerror=()=>{images.delete(src);reject(Error("Artwork unavailable"));};img.src=new URL(src,import.meta.url).href;
  }));return images.get(src);
}
export function overlayCharacter(player,art,e){
  const canvas=e("canvas",{width:128,height:128,role:"img","aria-label":player.name+" equipped appearance"}),tile=e("div",{class:"obs-character-tile"},canvas);
  const order={skin:0,feet:1,hands:1,body:2,cape:3,hair:3,head:4,shield:5,weapon:6};
  const layers=Object.entries(player.equipment).filter(([slot])=>slot in order&&!(slot==="hair"&&player.equipment.head)).sort(([a],[b])=>order[a]-order[b]);
  Promise.all(layers.map(async([slot,id])=>{try{return {slot,id,img:await image(art.equipment[id])};}catch{return {slot,id};}})).then(loaded=>{
    const boxes=loaded.filter(layer=>layer.img).map(layer=>art.artworkBounds?.[layer.id]).filter(Boolean);
    if(!loaded.some(layer=>layer.img)){tile.replaceChildren(e("span",{class:"obs-art-error"},"Sprite unavailable"));return;}
    const left=boxes.length?Math.min(...boxes.map(b=>b[0])):0,top=boxes.length?Math.min(...boxes.map(b=>b[1])):0;
    const right=boxes.length?Math.max(...boxes.map(b=>b[2])):128,bottom=boxes.length?Math.max(...boxes.map(b=>b[3])):128;
    const scale=Math.max(1,Math.min(3,Math.floor(96/Math.max(1,right-left,bottom-top)))),ctx=canvas.getContext("2d");
    ctx.imageSmoothingEnabled=false;ctx.translate(64,64);ctx.scale(scale,scale);ctx.translate(-Math.round((left+right)/2),-Math.round((top+bottom)/2));
    let hand;for(const layer of loaded)if(!["weapon","shield"].includes(layer.slot)&&art.handSamples?.[layer.id])hand=art.handSamples[layer.id];
    for(const layer of loaded){if(!layer.img)continue;if(layer.slot==="weapon"&&hand){ctx.fillStyle="rgba("+hand.slice(0,3).join(",")+","+hand[3]/255+")";ctx.fillRect(68,68,4,4);}ctx.drawImage(layer.img,0,0,128,128);}
  });return tile;
}
