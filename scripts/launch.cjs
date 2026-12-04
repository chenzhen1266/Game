'use strict';
const {spawn,execFile}=require('node:child_process'),path=require('node:path');
const url='http://127.0.0.1:4178';
async function available(){try{const r=await fetch(url,{signal:AbortSignal.timeout(1500)});const text=await r.text();if(!text.includes('平行人生 · 内测试玩'))throw Error('PORT_BUSY');return true;}catch(e){if(e.message==='PORT_BUSY')throw Error('试玩端口已被其他程序使用，请关闭占用4178端口的程序后重试。');return false;}}
(async()=>{
 if(!await available()){
  const child=spawn(process.execPath,[path.join(__dirname,'serve.cjs')],{cwd:path.resolve(__dirname,'..'),detached:true,windowsHide:true,stdio:'ignore'});child.unref();
  let ready=false;for(let i=0;i<20;i++){if(await available()){ready=true;break;}await new Promise(r=>setTimeout(r,200));}if(!ready)throw Error('试玩服务未能启动，请在工程目录运行 npm start 查看原因。');
 }
 execFile('powershell.exe',['-NoProfile','-Command',"Start-Process 'http://127.0.0.1:4178'"],{windowsHide:true},e=>{if(e){console.error('请在浏览器打开 '+url);process.exitCode=1;}});
})().catch(e=>{console.error(e.message);process.exitCode=1;});
