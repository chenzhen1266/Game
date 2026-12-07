'use strict';
const photoFiles = [
  'life-city.jpg', 'life-family.jpg', 'life-village.jpg',
  'life-freelance.jpg', 'life-startup.jpg', 'life-hardship.jpg'
];
// Vertical crop focus per photo: the family portrait is top-weighted (faces sit
// high in the frame), the rest read best centred.
const photoFocus = [0.5, 0.22, 0.5, 0.5, 0.5, 0.5];
const palettes = [
  ['#182d42','#536f7b','#ecb98d'], ['#665448','#b8a58c','#f0d6b2'],
  ['#345b54','#8aa99a','#edcf9e'], ['#3b3a36','#8b8172','#e3b98a'],
  ['#2a3a5c','#687a98','#f2b78e'], ['#65775d','#abb69a','#f5d7ab']
];
const images = new Map();
let imageFactory = null, onReady = () => {};
function setImageFactory(factory){imageFactory=factory;}
function setOnAssetsReady(callback){onReady=callback||(()=>{});}
// WebViews drop image requests on flaky mobile networks, and a silently failed
// image would leave a flat gradient on screen forever. Retry twice with a
// cache-busting suffix, repainting whenever an image finally lands.
const RETRY_LIMIT=2;
function loadImage(image,name,attempt=0){
 image.onload=()=>onReady();
 image.onerror=()=>{
  if(attempt<RETRY_LIMIT)setTimeout(()=>loadImage(image,name,attempt+1),700*(attempt+1));
 };
 image.src=attempt?`assets/${name}?r=${attempt}`:`assets/${name}`;
}
function imageFor(index){
 const name=photoFiles[((index%photoFiles.length)+photoFiles.length)%photoFiles.length];
 if(images.has(name))return images.get(name);
 if(!imageFactory)return null;
 try {
  const image=imageFactory();images.set(name,image);
  loadImage(image,name);
  return image;
 } catch(_){return null;}
}
function round(ctx,x,y,w,h,r=16){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function drawCover(ctx,image,x,y,w,h,focus=.5){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
 if(!iw||!ih)return false;
 const scale=Math.max(w/iw,h/ih),sw=w/scale,sh=h/scale,sx=(iw-sw)/2,sy=(ih-sh)*Math.max(0,Math.min(1,focus));
 ctx.drawImage(image,sx,sy,sw,sh,x,y,w,h);return true;
}
function scene(ctx,x,y,w,h,index=0,people=true){
 ctx.save();round(ctx,x,y,w,h,Math.min(22,w*.12));ctx.clip();
 const image=imageFor(index);
 if(!image||!drawCover(ctx,image,x,y,w,h,photoFocus[index%6])){
  const p=palettes[index%6],g=ctx.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,p[0]);g.addColorStop(.62,p[1]);g.addColorStop(1,p[2]);ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 }
 // Consistent editorial grading ties six photographs into the game's quiet palette.
 const shade=ctx.createLinearGradient(0,y,0,y+h);
 shade.addColorStop(0,'rgba(18,31,39,.06)');shade.addColorStop(.55,'rgba(18,31,39,0)');shade.addColorStop(1,'rgba(18,31,39,.42)');
 ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);
 ctx.restore();
}
function doors(ctx,x,y,w,h){let gap=w*.026,dw=(w-gap*2)/3,dh=(h-gap)/2;for(let i=0;i<6;i++)scene(ctx,x+(i%3)*(dw+gap),y+Math.floor(i/3)*(dh+gap),dw,dh,i,true);}
module.exports={round,scene,doors,palettes,setImageFactory,setOnAssetsReady};
