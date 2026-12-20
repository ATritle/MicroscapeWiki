// Shared presentation settings for the public and private OBS overlays.
export const overlayAccents = [
  {id:'teal',name:'Community teal',color:'#62d9bc'},
  {id:'gold',name:'Lantern gold',color:'#e6be75'},
  {id:'violet',name:'Twitch violet',color:'#c2a6ff'},
  {id:'cyan',name:'Ice cyan',color:'#67e8f9'},
  {id:'blue',name:'Sky blue',color:'#86baff'},
  {id:'indigo',name:'Moonlight indigo',color:'#b0b7ff'},
  {id:'pink',name:'Orchid pink',color:'#f4a9dc'},
  {id:'rose',name:'Rose',color:'#fda4af'},
  {id:'red',name:'Ruby red',color:'#ff8e8e'},
  {id:'orange',name:'Ember orange',color:'#ffb37a'},
  {id:'lime',name:'Lime',color:'#bef264'},
  {id:'green',name:'Forest green',color:'#86efac'},
  {id:'silver',name:'Silver',color:'#cbd5e1'},
  {id:'white',name:'White',color:'#f1f5f9'},
];
export const normalizeOverlayAccent = value => value === 'custom' || overlayAccents.some(row=>row.id===value) ? value : 'teal';
export const normalizeOverlayColor = value => /^#[a-f0-9]{6}$/i.test(value||'') ? value.toLowerCase() : '#62d9bc';
const rgb = color => [1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
const hex = channels => '#'+channels.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
const luminance = color => rgb(color).reduce((sum,value,index)=>{
  const channel=value/255;
  return sum+[.2126,.7152,.0722][index]*(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
},0);
export function overlayAccentColors(accent, color) {
  accent=normalizeOverlayAccent(accent);
  const selected=accent==='custom'?normalizeOverlayColor(color):overlayAccents.find(row=>row.id===accent).color;
  // Keep an exact brand color for decoration and readable text on the dark card.
  const channels=rgb(selected),background=luminance('#293e42');
  let text=selected;
  for(let step=1;(luminance(text)+.05)/(background+.05)<4.5&&step<=100;step++)text=hex(channels.map(value=>value+(255-value)*step/100));
  return {accent:selected,text,border:selected+'88',wash:selected+'14'};
}
export function applyOverlayAccent(target, accent, color) {
  const colors=overlayAccentColors(accent,color);
  for(const [name,value]of Object.entries(colors))target.style.setProperty('--obs-accent'+(name==='accent'?'':'-'+name),value);
  return colors;
}
