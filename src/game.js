'use strict';
const createPlatform = require('./platform');
const {round, scene, doors, setImageFactory, setOnAssetsReady} = require('./art');
const data = require('./data');
const {buildReport} = require('./engine/report');

const P=createPlatform(), c=P.ctx;
let W=P.width,H=P.height;
const COL={paper:'#f7f8fa',ink:'#25362e',muted:'#89938d',coral:'#07a956',line:'#e6eae7',wash:'#edf6ef',white:'#ffffff'};
const PAD=20;
let CW=W-PAD*2,TOP=P.navBottom,BOTTOM=H-P.bottom-76;
let state={version:1,edition:'female',mode:36,answers:{},reflections:{},trail:[],lifeId:'L1',index:0,screen:'home',started:false,reducedMotion:false};
let screen='home',scroll=0,maxScroll=0,selected=null,hits=[],focusIndex=-1,toast='',confirmAction=null,reportKind=16,reportPage=0,reportScores=false,libraryKind=16,libraryPage=0;
let restored=false,storageIssue=false,choiceLockedUntil=0;
function bank(){return data.editions[state.edition].questions.filter(q=>state.mode===72||q.replicate===1);}
function lives(){return data.editions[state.edition].lives;}
function life(){return lives().find(l=>l.id===state.lifeId)||lives()[0];}
function questions(){return bank().filter(q=>q.life_id===state.lifeId);}
function question(){return questions()[state.index];}
function answered(q){return Object.prototype.hasOwnProperty.call(state.answers,q.question_id);}
function validAnswer(q){return q.choices.some(o=>o.choice_id===state.answers[q.question_id]);}
function completed(l){return bank().filter(q=>q.life_id===l.id).every(validAnswer);}
function count(){return bank().filter(validAnswer).length;}
function reportReady(){return bank().every(validAnswer);}
function persist(){state.screen=screen;storageIssue=!P.save(state);}
const saved=P.load();
if(saved){
 const valid=saved.version===1&&['male','female'].includes(saved.edition)&&[36,72].includes(saved.mode)&&saved.answers&&typeof saved.answers==='object'&&!Array.isArray(saved.answers)&&typeof saved.started==='boolean'&&Number.isInteger(saved.index)&&saved.index>=0&&saved.index<(saved.mode===72?12:6)&&/^L[1-6]$/.test(saved.lifeId);
 if(valid){state={...state,...saved};const known=bank();const entries=Object.entries(state.answers);if(entries.every(([id,v])=>known.some(q=>q.question_id===id&&(v===null||q.choices.some(o=>o.choice_id===v))))){restored=!!state.started;}else{state.answers={};state.started=false;toast='旧记录无法读取，可以重新开始。';}}
 else toast='记录版本不兼容，可以清除后重新开始。';
}
state.reflections=Object.fromEntries(Object.entries(state.reflections&&typeof state.reflections==='object'&&!Array.isArray(state.reflections)?state.reflections:{}).filter(([k,v])=>/^0[3-8]$/.test(k)&&typeof v==='string').map(([k,v])=>[k,v.slice(0,600)]));
state.trail=[...new Set([...(Array.isArray(state.trail)?state.trail:[]),...Object.keys(state.answers)].filter(id=>bank().some(q=>q.question_id===id)))];
function go(next,keep=false){if(next==='report'&&screen!=='report'){reportPage=0;reportScores=false;}screen=next==='report'&&!reportReady()?'lives':next;scroll=0;selected=screen==='story'&&question()?state.answers[question().question_id]||null:null;if(screen==='story'&&question()&&!state.trail.includes(question().question_id))state.trail.push(question().question_id);focusIndex=-1;if(!keep)persist();P.announce('screen',{screen,answered:count()});render();}
function txt(text,x,y,size=16,color=COL.ink,weight='normal',family='sans-serif'){c.font=`${weight} ${size}px ${family}`;c.fillStyle=color;c.textAlign='left';c.textBaseline='top';c.fillText(String(text),x,y);}
function lines(text,width,size=16,weight='normal'){c.font=`${weight} ${size}px sans-serif`;const result=[];for(const para of String(text||'').split('\n')){let line='';for(const ch of para){if(c.measureText(line+ch).width>width&&line){result.push(line);line=ch;}else line+=ch;}result.push(line);}return result;}
function wrap(text,x,y,width,size=16,color=COL.ink,lh=26,weight='normal'){const ls=lines(text,width,size,weight);ls.forEach((t,i)=>txt(t,x,y+i*lh,size,color,weight));return y+ls.length*lh;}
function box(x,y,w,h,fill=COL.white,stroke=COL.line,r=16){round(c,x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}}
function hit(x,y,w,h,label,fn,fixed=false){const ry=y-(fixed?0:scroll);if(fixed||(ry+h>TOP&&ry<BOTTOM))hits.push({x,y:ry,w,h,label,fn,fixed});}
function button(label,x,y,w,h,fn,style='secondary',fixed=false){const primary=style==='primary',disabled=style==='disabled',active=style==='active';box(x,y,w,h,primary?COL.coral:active?'#eaf8ef':disabled?'#f4f5f5':COL.white,primary?null:active?COL.coral:COL.line,10);const size=15;const ls=lines(label,w-24,size,'600');ls.forEach((l,i)=>{c.font=`600 ${size}px sans-serif`;txt(l,x+(w-c.measureText(l).width)/2,y+(h-ls.length*21)/2+i*21,size,primary?'#ffffff':disabled?'#bdc5c0':active?COL.coral:COL.ink,'600');});if(!disabled)hit(x,y,w,h,label,fn,fixed);}
function heading(kicker,title,subtitle){let y=TOP+12;txt(kicker,PAD,y,11,COL.coral,'600');y+=28;y=wrap(title,PAD,y,CW,29,COL.ink,38,'600');if(subtitle){y+=12;y=wrap(subtitle,PAD,y,CW,14,COL.muted,23);}return y+24;}
function foot(label,fn,enabled=true,secondary){c.fillStyle=COL.white;c.fillRect(0,BOTTOM+1,W,H-BOTTOM);c.strokeStyle=COL.line;c.beginPath();c.moveTo(0,BOTTOM+1);c.lineTo(W,BOTTOM+1);c.stroke();const y=BOTTOM+13;if(secondary){const sw=screen==='story'?(CW-12)/2:100;button(secondary.label,PAD,y,sw,48,secondary.fn,secondary.enabled===false?'disabled':'secondary',true);button(label,PAD+sw+12,y,CW-sw-12,48,fn,enabled?'primary':'disabled',true);}else button(label,PAD,y,CW,48,fn,enabled?'primary':'disabled',true);}
function header(){
 c.fillStyle=COL.white;c.fillRect(0,0,W,TOP);const y=P.navTop+(TOP-P.navTop-18)/2;c.font='600 17px sans-serif';txt('平行人生',(W-c.measureText('平行人生').width)/2,y,17,COL.ink,'600');
 if(screen!=='home'){c.strokeStyle=COL.ink;c.lineWidth=2;c.beginPath();c.moveTo(PAD+8,y+2);c.lineTo(PAD+1,y+9);c.lineTo(PAD+8,y+16);c.stroke();c.lineWidth=1;txt('返回',PAD+18,y+2,14,COL.ink);hit(8,P.navTop,76,TOP-P.navTop,'返回',back,true);}else{txt('设置',PAD,y+2,14,COL.ink);hit(8,P.navTop,64,TOP-P.navTop,'设置',()=>go('settings'),true);}
}
function back(){if(confirmAction){confirmAction=null;render();return;}if(['story','prologue'].includes(screen))go('lives');else go('home',true);}
function restart(){confirmAction={title:'重新开始一段旅程？',text:'这会清除当前答案与报告补充。',run:()=>{state={version:1,edition:state.edition,mode:state.mode,answers:{},reflections:{},trail:[],lifeId:'L1',index:0,screen:'setup',started:false,reducedMotion:state.reducedMotion};restored=false;go('setup');}};render();}
function start(){state.started=true;persist();go('lives');}
function enterLife(id){state.lifeId=id;const qs=questions(),i=qs.findIndex(q=>!validAnswer(q));state.index=Math.max(0,i);go(i===0&&!state.trail.includes(qs[0].question_id)?'prologue':'story');}
function visitQuestion(q){if(!q)return;state.lifeId=q.life_id;state.index=questions().findIndex(item=>item.question_id===q.question_id);go('story');}
function previousQuestion(){const i=state.trail.indexOf(question().question_id);if(i>0)visitQuestion(bank().find(q=>q.question_id===state.trail[i-1]));}
function editAnswers(){visitQuestion(bank().find(q=>q.question_id===state.trail[state.trail.length-1])||bank()[bank().length-1]);}
function submit(choiceId,questionId){const q=question();if(screen!=='story'||!q||q.question_id!==questionId||Date.now()<choiceLockedUntil||(choiceId!==null&&!q.choices.some(o=>o.choice_id===choiceId)))return;choiceLockedUntil=Date.now()+220;const wasComplete=reportReady();state.answers[q.question_id]=choiceId;P.announce('answer',{id:q.question_id,choice:choiceId});if(!wasComplete&&reportReady())go('report');else advance();}
function advance(){
 const all=bank(),q=question(),i=state.trail.indexOf(q.question_id),nextId=state.trail[i+1];
 if(nextId){visitQuestion(all.find(item=>item.question_id===nextId));return;}
 if(reportReady()){go('report');return;}
 const j=all.findIndex(item=>item.question_id===q.question_id),ordered=[...all.slice(j+1),...all.slice(0,j)];
 const next=ordered.find(item=>!answered(item))||ordered.find(item=>!validAnswer(item));
 if(next)visitQuestion(next);else go('lives');
}
function resume(){const q=question();if(state.started&&q&&['feedback','stage','ending'].includes(state.screen)){if(!state.trail.includes(q.question_id))state.trail.push(q.question_id);if(state.screen==='stage')go('story');else advance();}else if(state.started&&q&&state.screen==='story')go('story');else if(reportReady())go('report');else if(state.started&&q)go('story');else go('lives');}
function home(){let y=TOP+18;txt('一场关于选择与靠近的旅程',PAD,y,12,COL.muted);y+=32;txt('如果人生重来，',PAD,y,30,COL.ink,'600','sans-serif');y+=42;txt('你会怎样去爱？',PAD,y,30,COL.ink,'600','sans-serif');y+=58;
 doors(c,PAD,y,CW,Math.min(242,H*.28));y+=Math.min(242,H*.28)+24;
 y=wrap('六种人生，六段关系。\n在每一次心动与犹豫里，读懂自己的选择。',PAD,y,CW,15,COL.ink,25);
 y+=22;if(reportReady()){button('人格图鉴',PAD,y,(CW-12)/2,42,()=>go('library'));button('我的报告',PAD+(CW+12)/2,y,(CW-12)/2,42,()=>go('report'));}else button('人格图鉴',PAD,y,CW,42,()=>go('library'));y+=62;
 y=wrap('娱乐体验 · 非心理诊断',PAD,y,CW,12,COL.muted,20);
 foot(state.started?'继续我的旅程':'开启我的人生',()=>state.started?resume():go('setup'),true,state.started?{label:'重新开始',fn:restart}:null);return y+24;
}
function setup(){let y=heading('','选择你的视角');
 button('女生视角',PAD,y,(CW-12)/2,62,()=>{state.edition='female';render();},state.edition==='female'?'active':'secondary');button('男生视角',PAD+(CW+12)/2,y,(CW-12)/2,62,()=>{state.edition='male';render();},state.edition==='male'?'active':'secondary');y+=92;
 txt('想走多远？',PAD,y,22,COL.ink,'600','sans-serif');y+=42;
 for(const m of [36,72]){box(PAD,y,CW,94,state.mode===m?'#eaf8ef':COL.white,state.mode===m?COL.ink:COL.line);txt(m===36?'轻旅程 · 36个选择':'深旅程 · 72个选择',PAD+18,y+17,19,COL.ink,'600');txt(m===36?'走过六段人生，适合第一次探索':'每个阶段多一次抉择，看看细微差异',PAD+18,y+52,12,COL.muted);hit(PAD,y,CW,94,`${m}题`,()=>{state.mode=m;render();});y+=108;}
 foot('去选一段人生',start);return y+24;
}
const lifeTags=['时间与陪伴','平等与家族','故乡与远方','自由与回应','理想与风险','责任与自我'];
function lifeList(){let y=heading('','选择一段人生',`${lives().filter(completed).length}/6 人生 · ${count()}/${state.mode}`);
 lives().forEach((l,i)=>{const n=bank().filter(q=>q.life_id===l.id&&validAnswer(q)).length,total=state.mode/6;box(PAD,y,CW,108);scene(c,PAD+10,y+10,83,88,i);txt(l.name,PAD+108,y+17,19,COL.ink,'600','sans-serif');txt(lifeTags[i],PAD+108,y+47,12,COL.muted);txt(n===total?'已完成':n?`继续 ${n}/${total} →`:'进入 →',PAD+108,y+76,12,COL.coral);hit(PAD,y,CW,108,l.name,()=>enterLife(l.id));y+=122;});foot(reportReady()?'查看结果':'继续',()=>reportReady()?go('report'):enterLife(lives().find(l=>!completed(l)).id));return y;
}
function prologue(){const l=life();let y=heading(`人生 ${l.id.slice(1)} / 6`,l.name,lifeTags[Number(l.id.slice(1))-1]);scene(c,PAD,y,CW,204,Number(l.id.slice(1))-1);y+=224;y=wrap(l.background,PAD,y,CW,16,COL.ink,27);y+=26;txt(`这一次，你遇见 ${l.partner_name}`,PAD,y,20,COL.ink,'600','sans-serif');y+=38;y=wrap(l.partner_profile,PAD,y,CW,15,COL.muted,25);foot('走进故事',()=>go('story'));return y+30;}
function storyScreen(){const q=question();if(!q)return heading('故事暂时无法打开','请返回人生列表','当前记录未找到对应情境。');let y=TOP+14;
 txt(`${life().name} · ${q.stage_name}`,PAD,y,12,COL.muted);txt(`${count()} / ${state.mode}`,W-PAD-52,y,12,COL.coral);y+=27;
 box(PAD,y,CW,3,COL.line,null,1);if(count()>0)box(PAD,y,CW*(count()/state.mode),3,COL.coral,null,1);y+=17;
 scene(c,PAD,y,CW,Math.min(158,H*.19),Number(state.lifeId.slice(1))-1);y+=Math.min(158,H*.19)+19;
 y=wrap(q.title,PAD,y,CW,24,COL.ink,33,'600');y+=14;y=wrap(q.story,PAD,y,CW,16,COL.ink,27);y+=16;txt(q.prompt,PAD,y,15,COL.coral,'600');y+=32;
 q.choices.forEach(o=>{const chosen=selected===o.choice_id,ls=lines(o.text,CW-76,15),bh=Math.max(64,ls.length*24+24);box(PAD,y,CW,bh,chosen?'#eaf8ef':COL.white,chosen?COL.coral:COL.line,12);box(PAD+13,y+17,27,27,chosen?COL.coral:'#f2f5f3',null,14);txt(chosen?'✓':o.choice_id,PAD+20,y+22,14,chosen?COL.white:COL.muted,'600');wrap(o.text,PAD+51,y+13,CW-76,15,COL.ink,24);hit(PAD,y,CW,bh,o.text,()=>submit(o.choice_id,q.question_id));y+=bh+10;});
 if(!validAnswer(q)){txt('暂时跳过这个情境',PAD+(CW-128)/2,y+15,14,COL.muted);hit(PAD,y,CW,44,'暂时跳过这个情境',()=>submit(null,q.question_id));y+=54;}
 foot('下一题',advance,validAnswer(q),{label:'上一题',fn:previousQuestion,enabled:state.trail.indexOf(q.question_id)>0});return y+12;
}
function radar(result,x,y,w){const cx=x+w/2,cy=y+132,r=Math.min(91,w*.27),ds=data.model.dimensions;
 for(let t=1;t<=4;t++){c.beginPath();ds.forEach((d,i)=>{const a=i*Math.PI*2/9-Math.PI/2,xx=cx+Math.cos(a)*r*t/4,yy=cy+Math.sin(a)*r*t/4;i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.closePath();c.strokeStyle=COL.line;c.stroke();}
 ds.forEach((d,i)=>{const a=i*Math.PI*2/9-Math.PI/2;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);c.strokeStyle=COL.line;c.stroke();const label=d.name.replace('关系确认需求','确认').replace('情感表达偏好','表达').replace('自主与边界','边界');c.font='11px sans-serif';const xx=cx+Math.cos(a)*(r+25);txt(label,xx-c.measureText(label).width/2,cy+Math.sin(a)*(r+25)-5,11,COL.muted);});
 c.beginPath();ds.forEach((d,i)=>{const a=i*Math.PI*2/9-Math.PI/2,v=(result.scores[d.id]||0)/100,xx=cx+Math.cos(a)*r*v,yy=cy+Math.sin(a)*r*v;i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.closePath();c.fillStyle='rgba(7,169,86,.15)';c.fill();c.strokeStyle=COL.coral;c.lineWidth=2;c.stroke();c.lineWidth=1;
}
function section(title,y){txt(title,PAD,y,20,COL.ink,'600','sans-serif');return y+37;}
function turnReport(page){reportPage=page;scroll=0;focusIndex=-1;reportScores=false;render();}
function report(){
 const reportData=buildReport(bank(),state.answers,reportKind,state.reflections);
 if(!reportData)return lifeList();
 const part=reportData.sections[reportPage];let y=TOP+14;
 y=wrap(reportData.title,PAD,y,CW,25,COL.ink,34,'600');y+=18;
 button('16型原型',PAD,y,(CW-12)/2,38,()=>{reportKind=16;scroll=0;render();},reportKind===16?'active':'secondary');
 button('24型策略',PAD+(CW+12)/2,y,(CW-12)/2,38,()=>{reportKind=24;scroll=0;render();},reportKind===24?'active':'secondary');y+=50;
 const labels=['总览','偏好','行为','思维','需要','冲突','优势','成长'],bw=(CW-24)/4;
 labels.forEach((label,i)=>button(label,PAD+(i%4)*(bw+8),y+Math.floor(i/4)*38,bw,30,()=>turnReport(i),reportPage===i?'active':'secondary'));
 y+=92;txt(part.id+' · '+part.label,PAD,y,12,COL.coral,'600');y+=27;
 y=wrap(part.title,PAD,y,CW,22,COL.ink,32,'600');y+=22;
 if(reportPage===0){y=wrap(reportData.archetype.name,PAD,y,CW,28,COL.coral,38,'600');y+=10;if(reportData.archetype.mixed){txt('混合倾向',PAD,y,12,COL.muted);y+=28;}}
 for(const paragraph of part.paragraphs){y=wrap(paragraph,PAD,y,CW,16,COL.ink,28);y+=18;}
 const closing=reportPage===7?part.items[part.items.length-1]:null;
 for(const item of closing?part.items.slice(0,-1):part.items){y=wrap(item.label,PAD,y,CW,15,COL.coral,24,'600');y+=8;y=wrap(item.text,PAD,y,CW,16,COL.ink,27);y+=22;}
 if(reportPage===1){button(reportScores?'收起九维':'查看九维',PAD,y,CW,40,()=>{reportScores=!reportScores;render();});y+=56;if(reportScores){radar({scores:reportData.scores},PAD,y,CW);y+=278;for(const d of data.model.dimensions){const v=reportData.scores[d.id];txt(d.name,PAD,y,14,COL.ink);txt(v===null?'—':String(Math.round(v)),W-PAD-30,y,14,COL.coral);y+=25;box(PAD,y,CW,4,COL.line,null,2);if(v>0)box(PAD,y,CW*v/100,4,COL.coral,null,2);y+=22;}}}
 if([2,3,4,7].includes(reportPage)){
  txt('你在游戏中选择了',PAD,y,12,COL.muted);y+=26;
  for(const ev of part.evidence){const sourceLife=lives().find(l=>l.id===ev.lifeId),caption=(sourceLife?sourceLife.name+' · ':'')+ev.title;
   const capHeight=lines(caption,CW-28,12).length*20,bodyHeight=lines(ev.choiceText,CW-28,15).length*25,bh=capHeight+bodyHeight+34;
   box(PAD,y,CW,bh,'#edf5f0',null,14);wrap(caption,PAD+14,y+12,CW-28,12,COL.muted,20);wrap(ev.choiceText,PAD+14,y+20+capHeight,CW-28,15,COL.ink,25);y+=bh+14;
  }
 }
 if(reportPage>=2){
  if(part.note){y+=10;txt('你的补充',PAD,y,13,COL.coral,'600');y+=28;y=wrap(part.note,PAD,y,CW,16,COL.ink,27);y+=20;}
  button(part.note?'修改补充':'补充我的故事',PAD,y,CW,42,()=>P.editText(part.note,value=>{if(value===null)return;state.reflections[part.id]=value.slice(0,600);persist();render();}));y+=62;
 }
 if(closing){y=wrap(closing.text,PAD,y,CW,17,COL.ink,29);y+=24;txt('娱乐性自我探索 · 非心理诊断',PAD,y,12,COL.muted);y+=30;}
 foot(reportPage===7?'回到首页':'下一章',()=>reportPage===7?go('home',true):turnReport(reportPage+1),true,{label:reportPage===0?'修改答案':'上一章',fn:()=>reportPage===0?editAnswers():turnReport(reportPage-1)});
 return y+16;
}
function library(){let y=heading('','人格图鉴');button('16型原型',PAD,y,(CW-12)/2,42,()=>{libraryKind=16;libraryPage=0;go('library');},libraryKind===16?'active':'secondary');button('24型策略',PAD+(CW+12)/2,y,(CW-12)/2,42,()=>{libraryKind=24;libraryPage=0;go('library');},libraryKind===24?'active':'secondary');y+=65;
 const arr=libraryKind===16?data.types16:data.types24;
 for(const t of arr.slice(libraryPage*8,libraryPage*8+8)){let bh=89+lines(t.description,CW-32,14).length*23;box(PAD,y,CW,bh);txt(t.type_id,PAD+16,y+14,11,COL.coral,'600');wrap(t.name,PAD+16,y+37,CW-32,19,COL.ink,27,'600');wrap(t.description,PAD+16,y+76,CW-32,14,COL.muted,23);y+=bh+14;}
 foot(`第 ${libraryPage+1}/${Math.ceil(arr.length/8)} 页 · 翻页`,()=>{libraryPage=(libraryPage+1)%Math.ceil(arr.length/8);go('library');});return y+12;
}
function settings(){let y=heading('留白与边界','设置与隐私');y=section('你的答案，由你保管',y);y=wrap('答案、所选视角与进度仅保存在当前设备。不会上传服务器，不用于模型训练；保留至你主动清除或微信清理本地数据。',PAD,y,CW,16,COL.ink,27);y+=22;y=wrap('游戏无自动音频。所有剧情可在静音状态完整体验。',PAD,y,CW,15,COL.muted,25);y+=24;button(state.reducedMotion?'减少动态：已开启':'减少动态：已关闭',PAD,y,CW,48,()=>{state.reducedMotion=!state.reducedMotion;persist();render();});y+=68;
 button('清除全部本地记录',PAD,y,CW,48,()=>{confirmAction={title:'清除所有本地记录？',text:'当前答案与进度会被删除，清除后无法恢复。',run:()=>{if(!P.clear()){toast='清除失败，请检查存储权限后重试。';render();return;}state.answers={};state.reflections={};state.trail=[];state.started=false;state.index=0;state.lifeId='L1';restored=false;toast='本地记录已清除。';go('home',true);}};render();});y+=75;y=wrap('平行人生 0.1.0 · 内测版\n娱乐性自我探索，不是心理诊断。',PAD,y,CW,13,COL.muted,23);foot('返回故事',()=>go('home',true));return y+24;
}
function render(){if(screen==='report'&&!reportReady())screen='lives';hits=[];c.clearRect(0,0,W,H);c.fillStyle=COL.paper;c.fillRect(0,0,W,H);c.save();c.beginPath();c.rect(0,TOP,W,BOTTOM-TOP);c.clip();c.translate(0,-scroll);
 // Footer is drawn outside the scroll transform after content.
 const end=({home,setup,lives:lifeList,prologue,story:storyScreen,report,library,settings}[screen]||home)();
 c.restore();maxScroll=Math.max(0,end-BOTTOM+12);header();
 if(pendingFooter){const args=pendingFooter;pendingFooter=null;drawFoot(...args);}
 if(scroll>maxScroll){scroll=maxScroll;render();return;}
 if(maxScroll>0){const h=(BOTTOM-TOP)*Math.min(1,(BOTTOM-TOP)/(end-TOP));c.fillStyle='#bdc7b8';round(c,W-6,TOP+scroll/maxScroll*(BOTTOM-TOP-h),3,h,1);c.fill();}
 if(toast||storageIssue){box(PAD,TOP+6,CW,48,'#fff1d8','#d6b888',10);wrap(storageIssue?'本机存储不可用，退出可能丢失进度。':toast,PAD+12,TOP+17,CW-24,12,COL.ink,17);}
 if(confirmAction){c.fillStyle='rgba(22,41,37,.5)';c.fillRect(0,0,W,H);hits=[];const y=H/2-130;box(PAD,y,CW,258,COL.paper,null,22);wrap(confirmAction.title,PAD+20,y+24,CW-40,21,COL.ink,29,'600');wrap(confirmAction.text,PAD+20,y+82,CW-40,15,COL.muted,25);button('返回',PAD+18,y+188,(CW-46)/2,48,()=>{confirmAction=null;render();},'secondary',true);button('确认',PAD+28+(CW-46)/2,y+188,(CW-46)/2,48,()=>{const run=confirmAction.run;confirmAction=null;run();},'primary',true);}
 if(focusIndex>=0&&hits[focusIndex]){const b=hits[focusIndex];round(c,b.x+2,b.y+2,b.w-4,b.h-4,12);c.strokeStyle=COL.coral;c.lineWidth=3;c.stroke();c.lineWidth=1;}
 P.announce('render',{screen,scroll,maxScroll,answered:count(),visited:bank().filter(answered).length,reportReady:reportReady(),reportTitle:screen==='report'?'你在亲密关系里的样子':null,reportChapter:screen==='report'?reportPage+1:null,reportKind:screen==='report'?reportKind:null,questionId:screen==='story'?question().question_id:null,selectedChoice:screen==='story'?selected:null,lifeId:state.lifeId,questionIndex:state.index,contentTop:TOP,contentBottom:BOTTOM,buttons:hits.map(b=>({label:b.label,x:b.x,y:b.y,w:b.w,h:b.h,fixed:b.fixed}))});
}
// Defer fixed footer until the clipped scrolling content has been painted.
const drawFoot=foot;let pendingFooter=null;foot=(...args)=>{pendingFooter=args;};
let touch=null;
P.touch(e=>{const t=e.touches[0];if(t)touch={x:t.clientX,y:t.clientY,last:t.clientY,moved:false};},e=>{if(!touch)return;const t=e.touches[0];if(!t)return;if(Math.abs(t.clientY-touch.y)>7)touch.moved=true;if(!confirmAction&&touch.moved){scroll=Math.max(0,Math.min(maxScroll,scroll+touch.last-t.clientY));focusIndex=-1;render();}touch.last=t.clientY;},e=>{if(!touch)return;const t=e.changedTouches&&e.changedTouches[0]||{clientX:touch.x,clientY:touch.last};if(!touch.moved){const b=[...hits].reverse().find(b=>t.clientX>=b.x&&t.clientX<=b.x+b.w&&t.clientY>=b.y&&t.clientY<=b.y+b.h&&(b.fixed||(t.clientY>=TOP&&t.clientY<=BOTTOM)));if(b){toast='';b.fn();}}touch=null;});
if(P.api.__onWheel)P.api.__onWheel(d=>{if(confirmAction)return;scroll=Math.max(0,Math.min(maxScroll,scroll+d));render();});
if(P.api.__onKey)P.api.__onKey(key=>{if(key==='Tab'){focusIndex=(focusIndex+1)%hits.length;const b=hits[focusIndex];if(b&&!b.fixed&&(b.y<TOP||b.y+b.h>BOTTOM)){scroll=Math.max(0,Math.min(maxScroll,scroll+(b.y<TOP?b.y-TOP:b.y+b.h-BOTTOM)));}render();}else if(key==='Enter'||key===' '){const b=hits[focusIndex];if(b)b.fn();}else if(key==='ArrowDown'||key==='PageDown'){scroll=Math.min(maxScroll,scroll+(key==='PageDown'?320:80));render();}else if(key==='ArrowUp'||key==='PageUp'){scroll=Math.max(0,scroll-(key==='PageUp'?320:80));render();}else if(key==='Escape')back();});
P.resize(()=>{W=P.width;H=P.height;CW=W-PAD*2;TOP=P.navBottom;BOTTOM=H-P.bottom-76;scroll=0;touch=null;focusIndex=-1;render();});
setImageFactory(()=>P.canvas.createImage());setOnAssetsReady(render);P.hide(persist);P.show(render);P.shareMenu();P.announce('launch',{version:'0.1.0',restored});render();
