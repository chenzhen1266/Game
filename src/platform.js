'use strict';

module.exports = function createPlatform() {
  const api = typeof wx !== 'undefined' ? wx : globalThis.__wx;
  if (!api) throw new Error('缺少游戏运行环境');
  const canvas = api.createCanvas();
  const ctx = canvas.getContext('2d');
  const platform = {
    api, canvas, ctx,
    load() { try { return api.getStorageSync('parallel-life-v1') || null; } catch (_) { return { invalid: true }; } },
    save(value) { try { api.setStorageSync('parallel-life-v1', value); return true; } catch (_) { return false; } },
    clear() { try { api.removeStorageSync('parallel-life-v1'); return true; } catch (_) { return false; } },
    touch(start, move, end) { api.onTouchStart(start); api.onTouchMove(move); api.onTouchEnd(end); },
    hide(fn) { if (api.onHide) api.onHide(fn); },
    show(fn) { if (api.onShow) api.onShow(fn); },
    resize(fn) { if(api.onWindowResize) api.onWindowResize(()=>{measure();fn();}); },
    announce(label, detail) { if (api.__audit) api.__audit(label, detail); },
    editText(value, callback) {
      if(api.__editText){api.__editText(value,callback);return;}
      if(!api.showKeyboard||!api.onKeyboardConfirm){callback(null);return;}
      let done=false;
      const finish=value=>{if(done)return;done=true;if(api.offKeyboardConfirm)api.offKeyboardConfirm(confirm);if(api.offKeyboardComplete)api.offKeyboardComplete(cancel);if(api.hideKeyboard)api.hideKeyboard({});callback(value);};
      const confirm=e=>finish(typeof e.value==='string'?e.value.slice(0,600):'');
      const cancel=()=>finish(null);
      api.onKeyboardConfirm(confirm);if(api.onKeyboardComplete)api.onKeyboardComplete(cancel);
      api.showKeyboard({defaultValue:value,maxLength:600,multiple:true,confirmHold:false,confirmType:'done',fail:cancel});
    },
    share() { if(api.shareAppMessage) api.shareAppMessage({title:'六种人生，发现你的恋爱剧本',query:'from=parallel-life'}); },
    shareMenu() { if(api.showShareMenu) api.showShareMenu({menus:['shareAppMessage']}); }
  };
  function measure(){
    const info = api.getWindowInfo ? api.getWindowInfo() : api.getSystemInfoSync();
    const width=info.windowWidth,height=info.windowHeight,ratio=Math.min(info.pixelRatio||1,3);
    let capsule;try{capsule=api.getMenuButtonBoundingClientRect();}catch(_){}
    const safeTop=info.safeArea?info.safeArea.top:0;
    const navTop=capsule?Math.max(safeTop,(Number.isFinite(capsule.top)?capsule.top:capsule.bottom-32)-6):safeTop;
    const navBottom=capsule?Math.max(navTop+44,capsule.bottom+6):navTop+44;
    Object.assign(platform,{width,height,navTop,navBottom,top:Math.max(20,safeTop,capsule?capsule.bottom+10:34),bottom:Math.max(12,info.safeArea?height-info.safeArea.bottom:16)});
    canvas.width=width*ratio;canvas.height=height*ratio;ctx.scale(ratio,ratio);
  }
  measure();return platform;
};
