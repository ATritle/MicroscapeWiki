import {previewMotion,sampleMotion,weaponMotionType} from "./sprite-animation.js?v=equipment-20261124";
const images=new Map();
function image(src){
  if(!src)return Promise.reject(Error("Artwork unavailable"));
  if(!images.has(src))images.set(src,new Promise((resolve,reject)=>{
    const img=new Image();img.referrerPolicy="no-referrer";img.onload=()=>resolve(img);img.onerror=()=>{images.delete(src);reject(Error("Artwork unavailable"));};img.src=new URL(src,import.meta.url).href;
  }));return images.get(src);
}
export function overlayCharacter(player,art,e){
  const canvas=e("canvas",{width:192,height:192,role:"img","aria-label":player.name+" equipped appearance (automatic animation)"}),tile=e("div",{class:"obs-character-tile"},canvas);
  let disposed=false,raf;
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const dispose=()=>{disposed=true;cancelAnimationFrame(raf);reduced?.removeEventListener?.("change",onMotionChange);};
  let draw;
  function onMotionChange(){cancelAnimationFrame(raf);if(disposed||!draw)return;if(reduced?.matches){draw();canvas.dataset.animation="reduced";}else animate();}
  function animate(){
    const started=performance.now();canvas.dataset.animation="running";
    const tick=now=>{if(disposed)return;if(!canvas.isConnected){dispose();return;}draw(Math.max(0,now-started));raf=requestAnimationFrame(tick);};
    raf=requestAnimationFrame(tick);
  }
  const order={skin:0,feet:1,hands:1,body:2,cape:3,hair:3,head:4,shield:5,weapon:6};
  const layers=Object.entries(player.equipment).filter(([slot])=>slot in order&&!(slot==="hair"&&player.equipment.head)).sort(([a],[b])=>order[a]-order[b]);
  Promise.all(layers.map(async([slot,id])=>{try{return {slot,id,img:await image(art.equipment[id])};}catch{return {slot,id};}})).then(loaded=>{
    if(disposed)return;
    const boxes=loaded.filter(layer=>layer.img).map(layer=>art.artworkBounds?.[layer.id]).filter(Boolean);
    if(!loaded.some(layer=>layer.img)){tile.replaceChildren(e("span",{class:"obs-art-error"},"Sprite unavailable"));return;}
    const left=boxes.length?Math.min(...boxes.map(b=>b[0])):0,top=boxes.length?Math.min(...boxes.map(b=>b[1])):0;
    const right=boxes.length?Math.max(...boxes.map(b=>b[2])):128,bottom=boxes.length?Math.max(...boxes.map(b=>b[3])):128;
    const scale=Math.max(1,Math.min(3,Math.floor(96/Math.max(1,right-left,bottom-top)))),ctx=canvas.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    let hand;for(const layer of loaded)if(!["weapon","shield"].includes(layer.slot)&&art.handSamples?.[layer.id])hand=art.handSamples[layer.id];
    const pivot=(x,y,angle=0,sx=1,sy=1)=>{ctx.translate(x,y);ctx.rotate(angle*Math.PI/180);ctx.scale(sx,sy);ctx.translate(-x,-y);};
    draw=elapsed=>{
      ctx.clearRect(0,0,192,192);ctx.save();ctx.translate(96,96);ctx.scale(scale,scale);ctx.translate(-Math.round((left+right)/2),-Math.round((top+bottom)/2));
      const active=elapsed!==undefined,local=active?elapsed%2800-600:-1;
      const motion=previewMotion({kind:"humanoid",weaponType:weaponMotionType(player.equipment.weapon)},active?Math.floor(elapsed/2800):0);
      const attacking=local>=0&&local<motion.duration,body=sampleMotion(attacking?motion.body:null,local/motion.duration);
      ctx.translate(body.x*4,body.y*4);pivot(60,92,body.angle,1+body.squash,1-body.squash);
      const breathe=active?(1-Math.cos(2*Math.PI*elapsed/600))/2:0;pivot(60,92,0,1-.04*breathe,1+.04*breathe);
      for(const layer of loaded){
        if(!layer.img)continue;ctx.save();
        if(layer.slot==="weapon"){const p=sampleMotion(attacking?motion.weapon:null,local/motion.duration);ctx.translate(p.x*4,p.y*4);pivot(74,74,p.angle+(attacking?0:3*breathe));}
        if(layer.slot==="shield"){const p=sampleMotion(attacking?motion.shield:null,local/motion.duration);ctx.translate(p.x*4,(p.y+(attacking?0:.1*breathe))*4);pivot(54,76,-1+p.angle-(attacking?0:2*breathe));}
        if(layer.slot==="weapon"&&hand&&!(attacking&&motion.hidesHeldHand)){ctx.fillStyle="rgba("+hand.slice(0,3).join(",")+","+hand[3]/255+")";ctx.fillRect(68,68,4,4);}
        ctx.drawImage(layer.img,0,0,128,128);ctx.restore();
      }ctx.restore();
    };
    draw();reduced?.addEventListener?.("change",onMotionChange);onMotionChange();
  });return {node:tile,dispose};
}
