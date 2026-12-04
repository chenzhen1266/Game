'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const platform=require('../src/platform');
function mock(){const stored=new Map();return {createCanvas:()=>({getContext:()=>({scale(){}})}),getWindowInfo:()=>({windowWidth:390,windowHeight:844,pixelRatio:3,safeArea:{top:44,bottom:810}}),getMenuButtonBoundingClientRect:()=>({bottom:77}),getStorageSync:k=>stored.get(k),setStorageSync:(k,v)=>stored.set(k,v),removeStorageSync:k=>stored.delete(k),onTouchStart(){},onTouchMove(){},onTouchEnd(){}};}
test('native window safe area and capsule are both respected',()=>{global.wx=mock();const p=platform();assert.equal(p.top,87);assert.equal(p.navTop,44);assert.equal(p.navBottom,88);assert.equal(p.bottom,34);assert.equal(p.canvas.width,1170);delete global.wx;});
test('storage roundtrip and clear',()=>{global.wx=mock();const p=platform(),s={version:1,answers:{a:'A'}};assert.equal(p.save(s),true);assert.deepEqual(p.load(),s);assert.equal(p.clear(),true);assert.equal(p.load(),null);delete global.wx;});
test('storage failures are reported instead of silently losing save',()=>{global.wx=mock();global.wx.setStorageSync=()=>{throw Error('quota');};global.wx.getStorageSync=()=>{throw Error('corrupt');};global.wx.removeStorageSync=()=>{throw Error('denied');};const p=platform();assert.equal(p.save({}),false);assert.deepEqual(p.load(),{invalid:true});assert.equal(p.clear(),false);delete global.wx;});
test('older platform can use getSystemInfoSync without capsule API',()=>{global.wx=mock();global.wx.getSystemInfoSync=global.wx.getWindowInfo;delete global.wx.getWindowInfo;delete global.wx.getMenuButtonBoundingClientRect;assert.equal(platform().top,44);delete global.wx;});
test('native report note confirmation is saved once and keyboard listeners are removed',()=>{
 global.wx=mock();let confirm,complete,shown,removed=0,hidden=0;const results=[];
 Object.assign(global.wx,{onKeyboardConfirm:f=>confirm=f,onKeyboardComplete:f=>complete=f,offKeyboardConfirm:()=>removed++,offKeyboardComplete:()=>removed++,showKeyboard:o=>shown=o,hideKeyboard:()=>{hidden++;complete();}});
 platform().editText('旧补充',v=>results.push(v));assert.equal(shown.defaultValue,'旧补充');assert.equal(shown.multiple,true);assert.equal(shown.maxLength,600);confirm({value:'真实补充'});complete();assert.deepEqual(results,['真实补充']);assert.equal(removed,2);assert.equal(hidden,1);delete global.wx;
});
test('native report note cancel or unsupported keyboard does not return replacement text',()=>{
 global.wx=mock();const results=[];platform().editText('旧内容',v=>results.push(v));let complete;
 Object.assign(global.wx,{showKeyboard(){},onKeyboardConfirm(){},onKeyboardComplete:f=>complete=f});platform().editText('旧内容',v=>results.push(v));complete();assert.deepEqual(results,[null,null]);delete global.wx;
});
