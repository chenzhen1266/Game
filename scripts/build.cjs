'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'builds','wechat'),web=path.join(root,'preview');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(web,{recursive:true});
function bundle(entry){const ids=new Map(),modules=[];function visit(file){file=path.resolve(file);if(!fs.existsSync(file)||fs.statSync(file).isDirectory()){if(fs.existsSync(file+'.js'))file+='.js';else file=path.join(file,'index.js');}if(ids.has(file))return ids.get(file);const id=modules.length;ids.set(file,id);modules.push('');let s=fs.readFileSync(file,'utf8');if(file.endsWith('.json'))s='module.exports='+s;else s=s.replace(/require\(['"](\.[^'"]+)['"]\)/g,(_,rel)=>'require('+visit(path.resolve(path.dirname(file),rel))+')');modules[id]=`function(module,exports,require){\n${s}\n}`;return id;}const id=visit(entry);return `'use strict';\n(function(modules){const cache={};function require(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};modules[id](m,m.exports,require);return m.exports;}require(${id});})([${modules.join(',\n')}]);\n`;}
const code=bundle(path.join(root,'src','game.js'));
if(/\bdocument\.|\bwindow\.|\bHTMLElement\b|\blocalStorage\b/.test(code))throw Error('小游戏包中存在 DOM/浏览器依赖');
fs.writeFileSync(path.join(out,'game.js'),code);
const assets=path.join(root,'src','assets');
// Replace rather than merge so retired illustrations cannot linger in the package.
for(const dir of [path.join(out,'assets'),path.join(web,'assets')]){fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(assets,dir,{recursive:true});}
fs.writeFileSync(path.join(out,'game.json'),JSON.stringify({deviceOrientation:'portrait',showStatusBar:false},null,2));
const cfgFile=path.join(out,'project.config.json');let existing={};if(fs.existsSync(cfgFile))existing=JSON.parse(fs.readFileSync(cfgFile,'utf8'));
fs.writeFileSync(cfgFile,JSON.stringify({description:'平行人生：你的恋爱剧本',projectname:'parallel-life',appid:existing.appid||'touristappid',compileType:'game',libVersion:'3.7.0',setting:{es6:true,enhance:true,minified:true,coverView:false,urlCheck:true},packOptions:{ignore:[]}},null,2));
fs.writeFileSync(path.join(web,'game.js'),code);
fs.copyFileSync(path.join(root,'scripts','browser-adapter.js'),path.join(web,'adapter.js'));
fs.writeFileSync(path.join(web,'index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>平行人生 · 内测试玩</title><style>*{box-sizing:border-box}html,body{margin:0;background:#e7ece9;height:100%;overflow:hidden}body{display:flex;justify-content:center}canvas{touch-action:none;display:block;background:#f7f8fa;outline:0;box-shadow:0 0 40px #25362e0d}#capsule{position:fixed;top:14px;right:max(14px,calc((100vw - 430px)/2 + 14px));width:86px;height:32px;border:1px solid #0000001a;border-radius:20px;display:flex;align-items:center;justify-content:center;pointer-events:none;background:#ffffffcc}#reader{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style><canvas id="game" tabindex="0" role="application" aria-label="平行人生剧情游戏。点选直接下一题，上一题可重选，滑动阅读。键盘Tab选择，回车选定，上下方向键滚动。"></canvas><div id="capsule" aria-hidden="true"><svg width="64" height="20" viewBox="0 0 64 20"><g fill="#181818"><circle cx="6" cy="10" r="1.6"/><circle cx="14" cy="10" r="2.1"/><circle cx="22" cy="10" r="1.6"/></g><path d="M35 3v14" stroke="#000" stroke-opacity=".12"/><circle cx="52" cy="10" r="6.6" fill="none" stroke="#181818" stroke-width="1.5"/><circle cx="52" cy="10" r="2.5" fill="#181818"/></svg></div><div id="reader" role="status" aria-live="polite"></div><script src="adapter.js"></script><script src="game.js"></script></html>`);
function totalBytes(dir){return fs.readdirSync(dir,{withFileTypes:true}).reduce((sum,e)=>{const p=path.join(dir,e.name);return sum+(e.isDirectory()?totalBytes(p):fs.statSync(p).size);},0);}
const bytes=totalBytes(out);
if(bytes>4*1024*1024)throw Error('主包超过4 MiB');
const report={status:'PASS',mainPackageBytes:bytes,limitBytes:4*1024*1024,domFree:true,target:'WeChat minigame',files:fs.readdirSync(out)};
fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});fs.writeFileSync(path.join(root,'artifacts','build-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
