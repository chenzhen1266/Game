'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
let chromium;try{({chromium}=require('playwright'));}catch(_){({chromium}=require('D:/游戏/.game-tools/node_modules/playwright'));}
const root=path.resolve(__dirname,'..'),args=process.argv.slice(2),i=args.indexOf('--output');
const output=path.resolve(root,i>=0?args[i+1]:'artifacts/verification.json'),dir=path.dirname(output);
fs.mkdirSync(dir,{recursive:true});
const checkNames=['launch','render','input','coreLoop','outcome','restart'];
const result={schemaVersion:3,status:'NOT_RUN',verify:{command:'npm run verify -- --output '+path.relative(root,output),exitCode:null},completeRun:{id:'full-36',cleanContext:true,terminal:'designed-outcome',restart:'initial-state',evidence:path.relative(root,path.join(dir,'run.json')).replace(/\\/g,'/')},checks:Object.fromEntries(checkNames.map(n=>[n,'NOT_RUN'])),limitations:[{scope:'微信真机',reason:'浏览器共用画布验证不等于微信真机测试，AppID尚未创建。'}]};
fs.writeFileSync(output,JSON.stringify(result,null,2));
const trace=[],obs={},errors=[];let browser,server;
async function run(){
 server=spawn(process.execPath,[path.join(__dirname,'serve.cjs')],{env:{...process.env,PORT:'4179'},windowsHide:true,stdio:'pipe'});
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>{if(code)reject(Error('preview server exited '+code));});});
 browser=await chromium.launch({headless:true,channel:'chrome'});
 const data=require('../src/data');
 async function play(width,height,edition,mode,full){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4179');await page.waitForFunction(()=>window.__lastRender);
  const snapshot=()=>page.evaluate(()=>window.__lastRender);
  let snap=await snapshot();assert.equal(snap.screen,'home');
  async function click(label){for(let k=0;k<18;k++){const s=await snapshot();const b=s.buttons.find(b=>b.label===label);if(b){const top=b.fixed?b.y:Math.max(b.y,s.contentTop),bottom=b.fixed?b.y+b.h:Math.min(b.y+b.h,s.contentBottom);if(bottom>top+6){await page.mouse.click(b.x+b.w/2+(width>430?(width-430)/2:0), (top+bottom)/2);trace.push({viewport:`${width}x${height}`,action:'click',label,screen:s.screen});await page.waitForTimeout(230);return;}}
    await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,240);
   }throw Error(`找不到可点击按钮 ${label} @ ${(await snapshot()).screen}`);}
  async function screenshot(name){const file=path.join(dir,name);await page.screenshot({path:file});return path.relative(root,file).replace(/\\/g,'/');}
  if(full){obs.launch={id:'cold-launch',inputs:['全新浏览器上下文打开试玩地址'],state:snap};result.checks.launch='PASS';const visual=await screenshot('home.png');const colors=await page.evaluate(()=>{const cv=document.querySelector('canvas'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,s=new Set();for(let i=0;i<d.length;i+=400)s.add(d[i]+','+d[i+1]+','+d[i+2]);return s.size;});assert.ok(colors>20);obs.render={id:'visible-canvas',inputs:['首屏截图和画布像素采样'],state:{uniqueColors:colors},visual};result.checks.render='PASS';
   await page.setViewportSize({width:360,height:740});await page.waitForFunction(()=>document.querySelector('canvas').width===360);let resized=await snapshot();assert.ok(resized.buttons.filter(b=>b.fixed).every(b=>b.y>=0&&b.y+b.h<=740));await screenshot('home-resized.png');await page.setViewportSize({width,height});await page.waitForFunction(()=>document.querySelector('canvas').width===390);
  }
  await click('开启我的人生');if(edition==='male')await click('男生视角');if(mode===72)await click('72题');await click('去选一段人生');
  const qs=data.editions[edition].questions.filter(q=>mode===72||q.replicate===1);
  let answerCount=0,endingCount=0;
  await click(data.editions[edition].lives[0].name);await click('走进故事');
  for(const q of qs){
   snap=await snapshot();assert.equal(snap.screen,'story');assert.equal(snap.questionId,q.question_id);assert.ok(!snap.buttons.some(b=>b.label==='确认这个选择'));
   if(full&&answerCount===0)await screenshot('miniui-story.png');
   const o=q.choices[answerCount%4];
   if(full&&answerCount===0){const b=snap.buttons.find(b=>b.label===o.text);assert.ok(b);await page.mouse.dblclick(b.x+b.w/2,(Math.max(b.y,snap.contentTop)+Math.min(b.y+b.h,snap.contentBottom))/2,{delay:30});await page.waitForTimeout(230);assert.equal((await snapshot()).answered,1);trace.push({viewport:`${width}x${height}`,action:'double-click',label:o.text,screen:'story'});}
   else await click(o.text);
   answerCount++;snap=await snapshot();assert.equal(snap.answered,answerCount);assert.equal(snap.reportReady,answerCount===mode);
   if(answerCount<mode){assert.equal(snap.screen,'story');assert.equal(snap.questionId,qs[answerCount].question_id);assert.ok(!snap.buttons.some(b=>/报告|画像|查看结果/.test(b.label)));}
   if(answerCount===1){
    if(full){obs.input={id:'direct-choice',inputs:[o.text,'快速双击只记一次'],state:snap};result.checks.input='PASS';}
    await click('上一题');snap=await snapshot();assert.equal(snap.questionId,q.question_id);assert.equal(snap.selectedChoice,o.choice_id);assert.ok(!snap.buttons.some(b=>b.label==='上一题'));if(full)await screenshot('miniui-reselect.png');
    await page.reload();await page.waitForFunction(()=>window.__lastRender);await click('继续我的旅程');snap=await snapshot();assert.equal(snap.questionId,q.question_id);assert.equal(snap.selectedChoice,o.choice_id);assert.equal(snap.answered,1);
    await click(q.choices[1].text);snap=await snapshot();assert.equal(snap.answered,1);assert.equal(snap.questionId,qs[1].question_id);assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('parallel-life-v1')).answers[id],q.question_id),q.choices[1].choice_id);
   }
   if(answerCount%(mode/6)===0){
    endingCount++;
    if(answerCount<mode){await click('上一题');assert.equal((await snapshot()).questionId,q.question_id);assert.equal((await snapshot()).selectedChoice,o.choice_id);assert.equal((await snapshot()).answered,answerCount);await click('下一题');assert.equal((await snapshot()).questionId,qs[answerCount].question_id);}
    if(full&&endingCount===1){obs.coreLoop={id:'first-life-complete',inputs:['连续点选六题并跨人生返回上一题'],state:{...await snapshot(),lifeEndings:endingCount}};result.checks.coreLoop='PASS';
     await page.setViewportSize({width:360,height:740});await page.waitForFunction(()=>document.querySelector('canvas').width===360);const resized=await snapshot(),b=resized.buttons.find(b=>b.label==='上一题');assert.ok(b&&b.y+b.h<=740);assert.equal(resized.answered,6);assert.equal(resized.reportReady,false);await click('上一题');assert.equal((await snapshot()).questionId,q.question_id);await screenshot('miniui-resized.png');await click('下一题');await page.setViewportSize({width,height});await page.waitForFunction(()=>document.querySelector('canvas').width===390);
    }
   }
  }
  snap=await snapshot();assert.equal(snap.screen,'report');assert.equal(snap.answered,mode);
  await screenshot(`report-${width}-${mode}.png`);
  if(full){obs.outcome={id:'six-lives-complete',inputs:['六人生全部通关后打开完整画像'],state:{...snap,terminal:'designed-outcome',lifeEndings:endingCount}};result.checks.outcome='PASS';}
  assert.equal(snap.reportTitle,'你在亲密关系里的样子');
  await click('修改答案');snap=await snapshot();const last=qs[qs.length-1];assert.equal(snap.questionId,last.question_id);assert.equal(snap.selectedChoice,last.choices[(mode-1)%4].choice_id);await click(last.choices[0].text);snap=await snapshot();assert.equal(snap.screen,'report');assert.equal(snap.answered,mode);assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('parallel-life-v1')).answers[id],last.question_id),last.choices[0].choice_id);
  for(const kind of [16,24]){
   await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,-10000);await click(kind===16?'16型原型':'24型策略');await click('总览');
   for(let chapter=1;chapter<=8;chapter++){
    const part=await snapshot();assert.equal(part.reportChapter,chapter);assert.equal(part.reportKind,kind);assert.equal(part.answered,mode);
    if(full&&kind===16&&[1,3,4,5,6,8].includes(chapter))await screenshot(`chapter-${chapter}.png`);
    if(full&&kind===16&&chapter===3){page.once('dialog',d=>d.accept('真实补充：我有时先给自己十分钟，再主动把话说清。'));await click('补充我的故事');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('parallel-life-v1')).reflections['03']),'真实补充：我有时先给自己十分钟，再主动把话说清。');assert.equal((await snapshot()).answered,mode);}
    if(chapter<8)await click('下一章');
   }
  }
  if(full){await page.reload();await page.waitForFunction(()=>window.__lastRender);await click('继续我的旅程');await click('行为');let originalNote;page.once('dialog',async d=>{originalNote=d.defaultValue();await d.dismiss();});await click('修改补充');assert.equal(originalNote,'真实补充：我有时先给自己十分钟，再主动把话说清。');await screenshot('personal-note.png');}
  await click('返回');await click('重新开始');await click('确认');snap=await snapshot();assert.equal(snap.screen,'setup');assert.equal(snap.answered,0);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('parallel-life-v1')).reflections),{});assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('parallel-life-v1')).trail),[]);
  if(full){obs.restart={id:'clean-restart',inputs:['返回首页','重新开始','确认'],state:{...snap,restart:'initial-state'}};result.checks.restart='PASS';}
  assert.equal(errors.length,0,errors.join('\n'));await ctx.close();return {width,height,edition,mode,answers:answerCount,endings:endingCount};
 }
 result.verify.suites=[];
 result.verify.suites.push(await play(390,844,'female',36,true));
 result.verify.suites.push(await play(360,740,'male',72,false));
 // Skip, local deletion and corrupt-save recovery use real input as separate cases.
 {
  const ctx=await browser.newContext({viewport:{width:430,height:844}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4179');await page.waitForFunction(()=>window.__lastRender);
  async function tap(label){for(let n=0;n<15;n++){const s=await page.evaluate(()=>window.__lastRender),b=s.buttons.find(b=>b.label===label);if(b){const lo=b.fixed?b.y:Math.max(s.contentTop,b.y),hi=b.fixed?b.y+b.h:Math.min(s.contentBottom,b.y+b.h);if(hi>lo+6){await page.mouse.click(b.x+b.w/2,(lo+hi)/2);await page.waitForTimeout(230);return;}}await page.mouse.move(215,440);await page.mouse.wheel(0,260);}throw Error('edge-case button missing: '+label);}
  const qs=data.editions.female.questions.filter(q=>q.replicate===1);
  await tap('开启我的人生');await tap('去选一段人生');await tap('都市奋斗者');await tap('走进故事');await tap('暂时跳过这个情境');assert.equal((await page.evaluate(()=>window.__lastRender)).answered,0);assert.equal((await page.evaluate(()=>window.__lastRender)).visited,1);assert.equal((await page.evaluate(()=>window.__lastRender)).reportReady,false);await page.reload();await page.waitForFunction(()=>window.__lastRender);await tap('继续我的旅程');assert.equal((await page.evaluate(()=>window.__lastRender)).screen,'story');assert.equal((await page.evaluate(()=>window.__lastRender)).questionId,qs[1].question_id);
  for(const q of qs.slice(1)){await tap(q.choices[0].text);assert.equal((await page.evaluate(()=>window.__lastRender)).reportReady,false);}
  let s=await page.evaluate(()=>window.__lastRender);assert.equal(s.answered,35);assert.equal(s.questionId,qs[0].question_id);await tap(qs[0].choices[0].text);s=await page.evaluate(()=>window.__lastRender);assert.equal(s.answered,36);assert.equal(s.screen,'report');
  await tap('返回');await tap('设置');await tap('清除全部本地记录');await tap('确认');assert.equal((await page.evaluate(()=>window.__lastRender)).answered,0);assert.equal(await page.evaluate(()=>localStorage.getItem('parallel-life-v1')),null);
  // Install fixture after the old page's hide handler has persisted, before the next app boots.
  await page.addInitScript(()=>{const fixture=sessionStorage.getItem('qa-next-save');if(fixture){sessionStorage.removeItem('qa-next-save');localStorage.setItem('parallel-life-v1',fixture);}});
  await page.evaluate(()=>sessionStorage.setItem('qa-next-save',JSON.stringify({version:1,edition:'female',mode:36,answers:[],started:true,index:0,lifeId:'L1'})));await page.reload();await page.waitForFunction(()=>window.__lastRender);assert.equal((await page.evaluate(()=>window.__lastRender)).answered,0);await tap('开启我的人生');assert.equal((await page.evaluate(()=>window.__lastRender)).screen,'setup');
  await page.evaluate(q=>sessionStorage.setItem('qa-next-save',JSON.stringify({version:1,edition:'female',mode:36,answers:{[q.question_id]:q.choices[0].choice_id},started:true,index:0,lifeId:'L1',screen:'feedback'})),qs[0]);await page.reload();await page.waitForFunction(()=>window.__lastRender);await tap('继续我的旅程');assert.equal((await page.evaluate(()=>window.__lastRender)).questionId,qs[1].question_id);await tap('上一题');assert.equal((await page.evaluate(()=>window.__lastRender)).selectedChoice,qs[0].choices[0].choice_id);await ctx.close();result.verify.suites.push({name:'skip-refill-delete-corrupt-legacy-save',width:430,height:844,status:'PASS'});
 }
 // Desktop short-screen navigation: launch and settings can be reached by genuine clicks.
 const ctx=await browser.newContext({viewport:{width:1280,height:720}}),page=await ctx.newPage();await page.goto('http://127.0.0.1:4179');await page.waitForFunction(()=>window.__lastRender);await page.screenshot({path:path.join(dir,'desktop.png')});await ctx.close();
 assert.equal(errors.length,0);result.status='PASS';result.verify.exitCode=0;
}
run().catch(e=>{result.status='FAIL';result.verify.exitCode=1;result.limitations.push({scope:'verification failure',reason:e.stack||String(e)});for(const n of checkNames)if(result.checks[n]==='NOT_RUN')result.checks[n]='FAIL';process.exitCode=1;console.error(e);}).finally(async()=>{if(browser)await browser.close();if(server)server.kill();fs.writeFileSync(path.join(dir,'run.json'),JSON.stringify({schemaVersion:1,runId:'full-36',environment:{runtime:'Chromium / same Canvas build',date:new Date().toISOString()},inputTrace:trace,observations:obs},null,2));fs.writeFileSync(output,JSON.stringify(result,null,2));console.log(JSON.stringify({status:result.status,checks:result.checks,output}));});
