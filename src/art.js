'use strict';
const palettes = [
  ['#243f51','#819d9c','#efbb92'],['#8c7764','#dbc8a8','#f5dfb5'],
  ['#557976','#b5cfb0','#f5d5a4'],['#589f9d','#a8d6c9','#ffd3a6'],
  ['#475475','#959fbd','#f5bb91'],['#956c58','#d7b797','#f6d6a3']
];
function round(ctx,x,y,w,h,r=16){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function scene(ctx,x,y,w,h,index=0,people=true){
 const p=palettes[index%6];ctx.save();round(ctx,x,y,w,h,Math.min(22,w*.12));ctx.clip();ctx.translate(x,y);
 const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,p[0]);g.addColorStop(.64,p[1]);g.addColorStop(1,p[2]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 ctx.fillStyle=p[2];ctx.globalAlpha=.85;ctx.beginPath();ctx.arc(w*.73,h*.26,h*.15,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 if(index===0||index===4){
  for(let i=0;i<9;i++){let bh=h*(.18+(i*17%7)/32),bx=i*w/8-8;ctx.fillStyle=i%2?'#344552':'#506574';ctx.fillRect(bx,h*.76-bh,w*.15,bh+h*.24);ctx.fillStyle='#f1ce9e';for(let j=0;j<4;j++)for(let k=0;k<3;k++)if((i+j+k)%3)ctx.fillRect(bx+8+j*w*.027,h*.79-bh+k*13,w*.012,5);}
  ctx.fillStyle='#233a42';ctx.fillRect(w*.06,0,w*.018,h);ctx.fillRect(w*.9,0,w*.018,h);ctx.fillRect(0,h*.72,w,h*.025);
 }else if(index===1){
  ctx.strokeStyle='#eee0c8';ctx.lineWidth=w*.055;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(w*(.14+i*.36),h);ctx.lineTo(w*(.14+i*.36),h*.42);ctx.bezierCurveTo(w*(.14+i*.36),h*.13,w*(.42+i*.36),h*.13,w*(.42+i*.36),h*.42);ctx.lineTo(w*(.42+i*.36),h);ctx.stroke();}
  ctx.fillStyle='#d4bfa1';ctx.fillRect(0,h*.8,w,h*.2);
 }else if(index===2){
  ctx.fillStyle='#638b78';ctx.beginPath();ctx.moveTo(0,h*.54);ctx.quadraticCurveTo(w*.3,h*.16,w*.6,h*.55);ctx.quadraticCurveTo(w*.82,h*.23,w,h*.48);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
  ctx.fillStyle='#c7d8c4';ctx.beginPath();ctx.moveTo(w*.55,h*.64);ctx.bezierCurveTo(w*.3,h*.8,w*.75,h*.8,w*.8,h);ctx.lineTo(w*.1,h);ctx.quadraticCurveTo(w*.45,h*.8,w*.48,h*.64);ctx.fill();
  for(let i=0;i<3;i++){ctx.fillStyle='#e6d3b5';ctx.fillRect(i*w*.16,h*.59,w*.14,h*.18);ctx.fillStyle='#445c51';ctx.beginPath();ctx.moveTo(i*w*.16-4,h*.59);ctx.lineTo(i*w*.16+w*.07,h*.48);ctx.lineTo(i*w*.16+w*.15,h*.59);ctx.fill();}
 }else if(index===3){
  ctx.fillStyle='#498c91';ctx.fillRect(0,h*.55,w,h*.45);ctx.strokeStyle='#c4dfd1';ctx.lineWidth=2;for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo((i%2)*16,h*.61+i*h*.05);ctx.bezierCurveTo(w*.3,h*.58+i*h*.05,w*.6,h*.66+i*h*.05,w,h*.61+i*h*.05);ctx.stroke();}ctx.fillStyle='#dfc6a2';ctx.beginPath();ctx.moveTo(0,h*.83);ctx.quadraticCurveTo(w*.4,h*.66,w,h*.95);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
 }else{
  ctx.fillStyle='#eee0c8';ctx.fillRect(w*.08,h*.12,w*.5,h*.56);ctx.fillStyle='#718c88';ctx.fillRect(w*.105,h*.145,w*.45,h*.51);ctx.fillStyle='#ead4b2';ctx.fillRect(w*.32,h*.12,w*.018,h*.56);ctx.fillRect(w*.08,h*.4,w*.5,h*.018);
  ctx.fillStyle='#587661';for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(w*.83+(i%2?10:-10),h*(.52+i*.04),w*.05,h*.04,i*.7,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#bd8261';ctx.fillRect(w*.78,h*.72,w*.13,h*.16);
 }
 ctx.fillStyle='rgba(27,51,49,.28)';ctx.fillRect(0,h*.9,w,h*.1);
 if(people){for(let i=0;i<2;i++){const px=w*(.45+i*.15),py=h*.65;ctx.fillStyle=i?'#415a55':'#f0d1ae';ctx.beginPath();ctx.ellipse(px,py+h*.08,w*.046,h*.16,i?.12:-.12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d6ad8f';ctx.beginPath();ctx.arc(px,py-h*.11,h*.047,0,Math.PI*2);ctx.fill();ctx.fillStyle='#394846';ctx.beginPath();ctx.arc(px,py-h*.125,h*.044,Math.PI,2*Math.PI);ctx.fill();}}
 ctx.restore();
}
function doors(ctx,x,y,w,h){let gap=w*.026,dw=(w-gap*2)/3,dh=(h-gap)/2;for(let i=0;i<6;i++)scene(ctx,x+(i%3)*(dw+gap),y+Math.floor(i/3)*(dh+gap),dw,dh,i,true);}
module.exports={round,scene,doors,palettes};
