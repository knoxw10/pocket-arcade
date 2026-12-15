// Pocket Arcade bridge to the YouTube Playables SDK. Loaded right after the SDK and before game code.
(function(){
 'use strict';
 const sdk=typeof ytgame!=='undefined'?ytgame:null,yt=!!(sdk&&sdk.IN_PLAYABLES_ENV);
 const T=window.setTimeout.bind(window),RAF=window.requestAnimationFrame.bind(window);
 const PA=window.PA={yt,paused:false,hidden:false,audio:true,ctxs:[],ready:false};
 if(yt)document.documentElement.classList.add('pa-yt');
 // ---- storage: one cloud save blob holds every key the game writes
 let data={},canSave=false,dirty=false,saving=false,lastSave=0,timer=0;
 PA.store={getItem:k=>Object.prototype.hasOwnProperty.call(data,k)?data[k]:null,
  setItem:(k,v)=>{data[k]=String(v);dirty=true;schedule()},removeItem:k=>{delete data[k];dirty=true;schedule()}};
 function schedule(){if(!canSave||timer)return;const wait=Math.max(800,4000-(Date.now()-lastSave));timer=T(()=>{timer=0;flush()},wait)}
 function flush(){if(!canSave||!dirty)return Promise.resolve();if(saving){dirty=true;return Promise.resolve()}dirty=false;saving=true;lastSave=Date.now();
  return sdk.game.saveData(JSON.stringify({v:1,d:data})).catch(()=>{dirty=true}).then(()=>{saving=false;if(dirty)schedule()})}
 PA.flush=flush;
 // ---- audio: every AudioContext the game makes goes through a gain we control
 const RealAC=window.AudioContext||window.webkitAudioContext;
 if(yt&&RealAC){const Wrapped=function(o){const c=o?new RealAC(o):new RealAC(),g=c.createGain();g.gain.value=PA.audio?1:0;g.connect(c.destination);
   Object.defineProperty(c,'destination',{get:()=>g});PA.ctxs.push({c,g});return c};window.AudioContext=Wrapped;window.webkitAudioContext=Wrapped}
 function setAudio(on){PA.audio=!!on;for(const a of PA.ctxs){try{a.g.gain.value=PA.audio?1:0}catch(e){}}}
 // ---- pause: hold frames, timers and input until resume
 const heldFrames=[],heldTimers=[],visHandlers=[];
 PA.onVis=(fn)=>{visHandlers.push(fn)};
 if(yt){
  window.requestAnimationFrame=cb=>{if(PA.paused){heldFrames.push(cb);return 0}return RAF(t=>{if(PA.paused)heldFrames.push(cb);else cb(t)})};
  window.setTimeout=(fn,ms,...a)=>T(function run(){if(PA.paused)heldTimers.push(run);else if(typeof fn==='function')fn(...a)},ms);
  const block=e=>{if(PA.paused)e.stopImmediatePropagation()};
  for(const t of['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup','touchstart','touchmove','touchend','click','keydown','keyup','wheel'])window.addEventListener(t,block,true);
 }
 function pause(){if(PA.paused)return;PA.hidden=true;for(const f of visHandlers){try{f()}catch(e){}}PA.paused=true;
  for(const a of PA.ctxs){try{if(a.c.state==='running')a.c.suspend()}catch(e){}}dirty=dirty||!!Object.keys(data).length;flush()}
 function resume(){if(!PA.paused)return;PA.paused=false;PA.hidden=false;
  heldFrames.splice(0).forEach(cb=>RAF(cb));heldTimers.splice(0).forEach(fn=>T(fn,0));for(const f of visHandlers){try{f()}catch(e){}}}
 // ---- boot: splash, cloud load, start the game, then tell YouTube it is ready
 PA.boot=function(start){
  const splash=document.getElementById('pa-load');
  const go=()=>{try{start()}finally{RAF(()=>RAF(()=>{if(splash)splash.remove();PA.ready=true;if(yt){try{sdk.game.gameReady()}catch(e){}}}))}};
  if(!yt){go();return}
  try{sdk.game.firstFrameReady()}catch(e){}
  try{setAudio(sdk.system.isAudioEnabled());sdk.system.onAudioEnabledChange(setAudio);sdk.system.onPause(pause);sdk.system.onResume(resume)}catch(e){}
  const load=n=>sdk.game.loadData().then(s=>{if(s){try{const o=JSON.parse(s);if(o&&o.d&&typeof o.d==='object')data=o.d}catch(e){}}canSave=true},
   err=>n>0?new Promise(r=>T(r,600)).then(()=>load(n-1)):null);
  load(2).then(go,go);
 };
})();
