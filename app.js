'use strict';
const {PALETTES,FISH_SPECIES,TURTLE_SPECIES,TURTLE_SIZE,sanitizeTurtles,fishPalette,fishSize,fishMotion,KOI_SIZE,SEASONS,POND_MAP,weatherFromCode,seasonFromMonth,clamp,createFish,PondSimulation,sanitizeSave,randomSeed,koiAge}=PondCore;
const $=s=>document.querySelector(s);
// Object.hasOwn is Chrome 93; the pond still runs on WebViews older than that, so ownership is asked
// the long way round.
const has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
// A koi's temperament, shown next to its name on the appetite board (see TEMPER_TRAITS in core.js).
const TEMPER_LABEL={greedy:'贪',timid:'怯',loner:'独',tame:'亲'};
const TEMPER_NAME={greedy:'贪吃 · 总第一个冲到食',timid:'胆小 · 一点动静就躲开',loner:'独行 · 喜欢自己待着',tame:'亲人 · 爱凑在鱼群里'};
const AGE_NAME={young:'幼鱼 · 刚来不久，还在熟悉水草',adult:'成鱼 · 正是自在的时候',old:'老鱼 · 陪你很久了，游得比从前慢一点'};
const ICONS={
  turtle:'M7 7c-2 3-2 7 0 10 3 2 7 2 10 0 2-3 2-7 0-10-3-2-7-2-10 0Z M9 6V3l3-2 3 2v3 M7 8 3 6 M6 14l-4 2 M17 8l4-2 M18 14l4 2 M12 19v3 M8 11l4-3 4 3-1 5H9l-1-5Z',
  fish:'M3 12c4-7 11-8 16-3l3-4v14l-3-4C14 20 7 19 3 12Z M8 11h.01 M13 6l-2-3 M13 18l-2 3',
  feed:'M5 13c0 5 3 8 7 8s7-3 7-8H5Z M3 13h18 M9 3v2 M15 5v2 M12 8v1',
  trophy:'M8 3h8v7a4 4 0 0 1-8 0V3Z M8 5H4v3a4 4 0 0 0 4 4 M16 5h4v3a4 4 0 0 1-4 4 M12 14v6 M8 21h8',
  sun:'M12 3V1 M12 23v-2 M3 12H1 M23 12h-2 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  cloudy:'M7 18a5 5 0 1 1 1-10 6 6 0 0 1 11 3 3.5 3.5 0 0 1 0 7H7Z',
  rain:'M5 15a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 2 7 M7 18l-1 3 M12 17l-1 3 M17 18l-1 3',
  snow:'M12 2v20 M3 7l18 10 M3 17 21 7 M9 4l3 3 3-3 M9 20l3-3 3 3 M3 10l4-1 1-4 M16 19l1-4 4-1 M3 14l4 1 1 4 M16 5l1 4 4 1',
  moon:'M20 14a8.5 8.5 0 1 1-10-11 7 7 0 0 0 10 11Z',
  sliders:'M5 3v4 M5 11v10 M12 3v10 M12 17v4 M19 3v3 M19 10v11 M2 7h6v4H2V7Z M9 13h6v4H9v-4Z M16 6h6v4h-6V6Z',
  'sound-off':'M11 4 5 9H2v6h3l6 5V4Z M16 9l6 6 M22 9l-6 6',
  sound:'M11 4 5 9H2v6h3l6 5V4Z M15 8a6 6 0 0 1 0 8 M18 5a10 10 0 0 1 0 14',
  expand:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5',
  collapse:'M3 8h5V3 M21 8h-5V3 M16 21v-5h5 M8 21v-5H3',
  // The folded card's way back out: it points the way the card unfolds, down and to the left.
  'chevron-down':'M5 9l7 7 7-7',
  // Immersive: a frame with a ripple in it — the pond, with everything else put away.
  zen:'M3 5h18v14H3z M6.6 12.5c2.3-2.3 4.8 2.3 7.1 0s3.9-2.3 5.6-.7',
  close:'M6 6l12 12 M18 6 6 18'
};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]||ICONS.sun}"/></svg>`;
function icons(root=document){root.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));}
icons();
let saved=null;try{saved=sanitizeSave(JSON.parse(localStorage.getItem('bichi-pond-v1')??localStorage.getItem('xitan-pond-v1')??localStorage.getItem('bitan-pond-v1')));}catch{}
const defaults={season:seasonFromMonth(new Date().getMonth()),weather:'sunny',speed:1,turtles:true,turtleCollection:sanitizeTurtles(),crabs:true,butterflies:true,names:false,chat:false,quality:'high',displayMode:'auto',screenMode:'single',screenModeSet:false,autoWeather:false,location:null,night:false,feedMode:true,...PondAudio.NATURE_DEFAULTS,rainAmount:.5,snowAmount:.5,soundOn:false,cardCollapsed:true,cardDefaultV:3};
const settings={...defaults};
// Copy valid values from a stored settings object (this page's save, or one written by another window).
function readSettings(src){for(const key of ['turtles','crabs','butterflies','names','chat','autoWeather','night','feedMode','sfx','water','weatherSound','soundOn'])if(typeof src[key]==='boolean')settings[key]=src[key];
  settings.turtleCollection=sanitizeTurtles(src.turtleCollection);
  // The fold default changed once (expanded -> collapsed); old saves carry the old pick without the marker,
  // so only a save that knows about the new default may keep its choice.
  // The corner card always starts folded; expanding it only lasts the running session.
  if(PondAudio.MUSIC.includes(src.music))settings.music=src.music;if(PondAudio.WATERS.includes(src.waterType))settings.waterType=src.waterType;for(const key of ['volume','waterVol','weatherVol','musicVol','rainAmount','snowAmount'])if(Number.isFinite(src[key]))settings[key]=clamp(src[key],0,1);
  if(['sunny','cloudy','rain','snow'].includes(src.weather))settings.weather=src.weather;
  if(has(SEASONS,src.season))settings.season=src.season;
  settings.speed=clamp(Number(src.speed)||1,.3,2);
  if(['high','eco'].includes(src.quality))settings.quality=src.quality;
  if(['auto','dual','portrait'].includes(src.displayMode))settings.displayMode=src.displayMode;
  // Only a person's own pick beats the default: older saves carry the previous default ("multi")
  // without this marker, and should start on the new default instead of staying multi-screen.
  if(src.screenModeSet===true){settings.screenModeSet=true;if(['single','multi','shared'].includes(src.screenMode))settings.screenMode=src.screenMode;}
  const l=src.location;if(l&&typeof l.name==='string'&&Number.isFinite(l.latitude)&&Number.isFinite(l.longitude))settings.location={name:l.name.slice(0,80),latitude:clamp(l.latitude,-90,90),longitude:clamp(l.longitude,-180,180)};
  PondAudio.applyNaturePreset(settings,src);
}
if(saved)readSettings(saved.settings);
// Local sunrise and sunset for the chosen city, so the pond can follow the real evening.
let sunTimes = null, autoNightState = null;
const TWILIGHT = 40 * 60 * 1000; // the whole dusk (or dawn) blend, centred on the event
function twilightNightK(now = Date.now()) {
  if (!settings.autoWeather || !sunTimes) return settings.night ? 1 : 0;
  const half = TWILIGHT / 2, { rise, set } = sunTimes;
  if (now < rise + half) return clamp((rise + half - now) / TWILIGHT, 0, 1);
  if (now < set - half) return 0;
  if (now < set + half) return clamp((now - (set - half)) / TWILIGHT, 0, 1);
  return 1;
}
// The manual 月下观鱼 switch keeps working; only a real sunset or sunrise overrides it, so following
// a city does not fight the person tapping the checkbox in between.
function syncAutoNight(now = Date.now()) {
  if (!settings.autoWeather || !settings.location || !sunTimes) { autoNightState = null; return; }
  const state = now < sunTimes.rise || now >= sunTimes.set;
  // First look after the sky arrives (or after a city change): remember where the sun is, but leave the
  // hand-set switch alone. Only a real sunrise or sunset may override it afterwards.
  if (autoNightState === null) { autoNightState = state; return; }
  if (state === autoNightState) return;
  autoNightState = state;
  if (settings.night === state) return;
  settings.night = state;
  applyWeather();
  // Tick the checkbox in place instead of redrawing the panel, so a half-typed city name survives.
  if (activePanel === 'weather') { const box = $('#night'); if (box) { box.setAttribute('aria-pressed', String(!!state)); box.textContent = state ? '开' : '关'; } updateWeatherInfo(); }
  persist();
}
function dayKey(){return new Date().toLocaleDateString('en-CA');}
let daily=saved?.daily?.date===dayKey()?{date:dayKey(),count:clamp(Number(saved.daily.count)||0,0,999999)}:{date:dayKey(),count:0};
// Resolve the page role before allocating artwork, audio or canvases.
const pageMode=new URLSearchParams(location.search).get('mode');
const wallpaperMode=pageMode==='wallpaper';
const cornerMode=pageMode==='corner';
const panelMode=pageMode==='panel';
const desktopHost=!!window.chrome?.webview||!!window.webkit?.messageHandlers?.pond;
const lightBackdrops=wallpaperMode||cornerMode||matchMedia('(pointer: coarse)').matches;
// Only the desktop corner page gets a CPU cache budget; Android's existing policy is unchanged.
const budgetBackdrops=cornerMode&&!!window.chrome?.webview;
const BACKGROUND_BUDGET=64*1024*1024;
if(wallpaperMode)document.body.classList.add('wallpaper');
if(panelMode)document.body.classList.add('panel-only');
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(prefersReduced&&!saved){settings.speed=.4;settings.quality='eco';document.body.classList.add('reduced-motion');}
// A first visit gets the same 24 koi in every window that opens at once (each desktop screen, say), so they agree from the start.
const fish=saved?.fish||Array.from({length:24},(_,i)=>({...createFish(i,randomSeed(i*7+3)),id:`koi-${i+1}`}));
// WE's CEF can kill the renderer without a JS trace; keep whatever signal we do get for the next boot.
try{
  const crashLog=JSON.parse(localStorage.getItem('moyu.crash-log')||'[]');
  if(crashLog.length)console.info('previous crash trace:',crashLog.slice(-6));
}catch{}
addEventListener('error',e=>{try{const log=JSON.parse(localStorage.getItem('moyu.crash-log')||'[]').concat([`${new Date().toISOString()} ${e.message} ${(e.filename||'').split('/').pop()}:${e.lineno}`]).slice(-40);localStorage.setItem('moyu.crash-log',JSON.stringify(log));}catch{}},true);
addEventListener('unhandledrejection',e=>{try{const log=JSON.parse(localStorage.getItem('moyu.crash-log')||'[]').concat([`${new Date().toISOString()} unhandledrejection ${String(e.reason)}`]).slice(-40);localStorage.setItem('moyu.crash-log',JSON.stringify(log));}catch{}});
const sound=new PondAudio.PondAudio();sound.configure(settings);
let canvas=$('#world');const labels=$('#labels');let labelCtx=null;
const simulation=new PondSimulation(fish,innerWidth,innerHeight,Math.random);
let width=innerWidth,height=innerHeight,dpr=1,feedMode=settings.feedMode,zen=false,paused=!!window.__pondDesiredPaused,activePanel='',last=0,time=0,lastFrame=0,hostFps=60;
let previewFish=null,previewTurtle=null,previewCanvas=null,previewSprite=null,previewKey='',weatherData=null,toastTimer=0,persistTimer=0,weatherRequest=0,citySearchController=null,compareWith=null;
let renderer=null,scene=null,bedImage=null,force2D=false,pondFrameReady=false;
function setBedSharp(url){try{const b=document.querySelector('.pond-bed');if(!b||!url)return;let h=b.querySelector('.pond-bed-hi');if(!h){h=document.createElement('div');h.className='pond-bed-hi';h.setAttribute('aria-hidden','true');b.appendChild(h);}h.style.backgroundImage=`url("${url}")`;b.classList.add('hi');}catch{}}
// A cold WE boot paints the page before the artwork arrives: put the inlined bed
// behind the canvas from the very first paint, so the desktop never flashes green.
setBedSharp(window.POND_IMAGES?.[settings.season]||window.POND_IMAGE);
const sprites=PondArt.miscSprites(panelMode),spriteCache=new Map(),turtlePreviewSprites=new Map(),PREVIEW_K=4.6;
let backgroundSeason=null,pendingSeason=null,seasonRequest=0,lotusArtworkReady=false;
const backgroundCache=new Map();
const backgroundMasks=new Map();
const backgroundSizes=new Map();
function trimBackgroundCache(){
  if(!budgetBackdrops)return;
  let bytes=0;
  for(const [season,size] of backgroundSizes){const mask=backgroundMasks.get(season);bytes+=size+(mask?mask.width*mask.height*4:0);}
  // Current and in-flight selected seasons are pinned. The temporary two-season switch peak is intentional.
  for(const season of backgroundCache.keys()){
    if(season===backgroundSeason||season===pendingSeason)continue;
    if(bytes<=BACKGROUND_BUDGET&&backgroundSizes.has(season))continue;
    const mask=backgroundMasks.get(season);
    bytes-=(backgroundSizes.get(season)||0)+(mask?mask.width*mask.height*4:0);
    backgroundCache.delete(season);backgroundSizes.delete(season);backgroundMasks.delete(season);
    if(mask){mask.width=mask.height=1;}
  }
}
let backgroundWarmGeneration=0;
function backgroundMask(season,image){
  if(!backgroundMasks.has(season))backgroundMasks.set(season,PondScene.floatMask(image.naturalWidth,image.naturalHeight,season,image));
  return backgroundMasks.get(season);
}
const inIdle=job=>window.requestIdleCallback?requestIdleCallback(job,{timeout:1500}):setTimeout(job,120);
// The recordings are ~3.7 MB of encoded audio. Load them after the pond's first frame is on
// screen, when they no longer compete with the artwork for startup time.
function ensurePondAudioData(){
  if(window.POND_AUDIO)return Promise.resolve();
  if(!window.__pondAudioPromise){
    window.__pondAudioPromise=new Promise(resolve=>{
      const s=document.createElement('script');
      s.src='assets/audio-data.js';s.async=true;
      s.onload=()=>resolve();
      s.onerror=()=>resolve();
      document.head.appendChild(s);
    });
  }
  return window.__pondAudioPromise;
}
window.__pondAudioReady=ensurePondAudioData;
function warmBackgrounds(){
  if(lightBackdrops||panelMode)return;
  const generation=++backgroundWarmGeneration;
  const remaining=Object.keys(SEASONS).filter(s=>s!==backgroundSeason);
  const next=()=>inIdle(async()=>{
    if(generation!==backgroundWarmGeneration||!remaining.length)return;
    if(document.hidden||paused){next();return;}
    const season=remaining.shift();
    try{
      const image=await loadBackground(season);
      inIdle(()=>{
        if(generation!==backgroundWarmGeneration)return;
        if(document.hidden||paused){remaining.unshift(season);next();return;}
        renderer?.prepareBackground(image,backgroundMask(season,image));next();
      });
    }catch{next();}
  });
  next();
}
// Several pages can share one pond (the desktop wallpaper on each screen plus its interactive window, the Android
// wallpaper and its app, or browser tabs); each host passes a page's saves to the others (see __pondSync).
// rev stamps the last change a person made (settings, names, fish added or let go); eating only bumps counts, which merge.
const editSignature=()=>JSON.stringify([settings,simulation.fish.map(f=>[f.id,f.name,f.palette,f.size,f.seed,marksHash(f.marks)])]);
let rev=Number(saved?.rev)||0,editSig=editSignature();
function persist(){const sig=editSignature();if(sig!==editSig)rev=Date.now();editSig=sig;
  // Who each koi swims beside is only known to a running pond; record it so a panel can show it too.
  if(simulation.bonds&&simulation.bonds.size)for(const f of simulation.fish){const b=simulation.bestFriend(f);f.friend=b?b.id:null;}
  // Pellets eaten since the last save go into today's tally; only the last seven days are kept.
  if(simulation.dayEaten){
    if(!daily.eaten)daily.eaten={};
    const today=dayKey();
    daily.eaten[today]=(daily.eaten[today]||0)+simulation.dayEaten;
    simulation.dayEaten=0;
    const keys=Object.keys(daily.eaten).sort().slice(-7),trim={};
    for(const k of keys)trim[k]=daily.eaten[k];
    daily.eaten=trim;
  }
  const data=JSON.stringify({rev,fish:simulation.fish.map(({id,name,palette,temper,size,baseSize,growthBase,born,lastMeal,friend,seed,eaten,marks})=>({id,name,palette,temper,size,baseSize,growthBase,born,lastMeal,friend,seed,eaten,marks})),settings,daily});
  try{localStorage.setItem('bichi-pond-v1',data);}catch{toast('浏览器暂时无法保存，下次打开可能无法恢复记录');}
  try{window.webkit?.messageHandlers?.pond?.postMessage(data);}catch{}try{window.PondHost?.postMessage(data);}catch{}try{window.chrome?.webview?.postMessage(data);}catch{}}
// Take in a save written by another page: its settings and collection if its edit is newer, and the larger meal counts either way.
function applyExternalSave(raw){let data;try{data=JSON.parse(raw);}catch{return;}const s=sanitizeSave(data);if(!s)return;
  const newer=(Number(data.rev)||0)>rev,byId=new Map(simulation.fish.map(f=>[f.id,f]));
  if(s.daily?.date===daily.date)daily.count=Math.max(daily.count,clamp(Number(s.daily.count)||0,0,999999));
  if(newer){rev=Number(data.rev);const quality=settings.quality,auto=settings.autoWeather;readSettings(s.settings);setFeedMode(settings.feedMode);
    const next=s.fish.map(src=>{const f=byId.get(src.id);if(!f)return src;const look=f.palette!==src.palette||f.seed!==src.seed||f.size!==src.size||marksHash(f.marks)!==marksHash(src.marks);
      Object.assign(f,{name:src.name,palette:src.palette,size:src.size,baseSize:src.baseSize,growthBase:src.growthBase||0,seed:src.seed,marks:src.marks,friend:src.friend,eaten:Math.max(f.eaten,src.eaten)});if(look)f.spriteReady=false;return f;});
    for(const f of simulation.fish)if(!next.includes(f)&&scene){scene.drop(f.x*width,f.y*height,12*scene.scale,.8);scene.wakes.delete(f);}
    simulation.fish.splice(0,simulation.fish.length,...next);simulation.fish.forEach((f,i)=>{if(f.spriteCell!==i)f.spriteReady=false;});uploadSprites();
    if(settings.quality!==quality)resize();applyWeather();if(settings.autoWeather&&!auto)fetchWeather();syncSound();
  }else for(const src of s.fish){const f=byId.get(src.id);if(f)f.eaten=Math.max(f.eaten,src.eaten);}
  editSig=editSignature();updateMeta();if(panelMode&&activePanel==='fish'&&$('#fish-grid'))renderCollection();if(newer&&activePanel==='turtles')renderTurtles();}
window.__pondSync=applyExternalSave;
addEventListener('storage',e=>{if(e.key==='bichi-pond-v1'&&e.newValue)applyExternalSave(e.newValue);});
function scheduleSave(){clearTimeout(persistTimer);persistTimer=setTimeout(persist,500);}
function toast(message){
  // A toast from inside the panel belongs in the panel: in the Windows panel window the pond (and its
  // #toast) is hidden, which made "restored" or "nothing to restore" look like a dead button.
  const panelOpen=!!document.querySelector('#panel')?.open;
  const el=document.querySelector(panelOpen?'#panel-toast':'#toast')||document.querySelector('#toast');
  const other=document.querySelector(panelOpen?'#toast':'#panel-toast');
  if(other)other.classList.remove('visible');
  if(!el)return;
  el.textContent=message;el.classList.add('visible');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3200);
}
// Draw at the screen's full pixel density (phones are 2.5–3.5×; the canvas size cap in the renderer keeps big
// desktop screens in check). A device that cannot keep up steps down in two stages, never below 1×, for this session.
const perf={t:0,n:0,level:0,scales:[1,.72,.5]};
const targetFps=()=>Math.min(hostFps,settings.quality==='eco'?30:60);
function syncBackdrop(){
  const bed=$('.pond-bed');
  if(!renderer){
    for(const key of ['width','height','transform','transformOrigin','backgroundSize'])bed.style[key]='';
    return;
  }
  // Match the CSS painting to the renderer, including its portrait turn/crop.
  const W=POND_MAP.width,H=POND_MAP.height,o=renderer.imageToScreen(0,0);
  const x=renderer.imageToScreen(W,0),y=renderer.imageToScreen(0,H);
  Object.assign(bed.style,{width:`${W}px`,height:`${H}px`,backgroundSize:'100% 100%',transformOrigin:'0 0',
    transform:`matrix(${(x[0]-o[0])/W},${(x[1]-o[1])/W},${(y[0]-o[0])/H},${(y[1]-o[1])/H},${o[0]},${o[1]})`});
}
let resizeHandle=0,layoutKey='',layoutRenderer=null;
function syncLabelCanvas(active=!panelMode&&(settings.names||!!scene?.chats?.length)){
  const w=active?Math.max(1,Math.round(width*dpr)):1,h=active?Math.max(1,Math.round(height*dpr)):1;
  if(labels.width!==w)labels.width=w;
  if(labels.height!==h)labels.height=h;
  if(active&&!labelCtx)labelCtx=labels.getContext('2d');
  if(!active)labels.dataset.on='';
  return active;
}
function resize(){
  width=innerWidth;height=innerHeight;dpr=settings.quality==='eco'?1:Math.max(1,Math.min(devicePixelRatio||1,3)*perf.scales[perf.level]);
  simulation.width=width;simulation.height=height;simulation.scale=clamp(Math.min(width,height)/720,.66,1.25);
  syncLabelCanvas();
  if(renderer){
    try{renderer.resize(width,height,dpr,settings.quality,settings.displayMode);}
    catch(error){recoverRenderer(error);return;}
    const key=`${width}:${height}:${settings.displayMode}`;
    if(layoutKey!==key||layoutRenderer!==renderer){layoutKey=key;layoutRenderer=renderer;syncBackdrop();scene.layout(width,height);}
  }
}
function requestResize(){if(resizeHandle)return;resizeHandle=requestAnimationFrame(()=>{resizeHandle=0;resize();});}
addEventListener('resize',requestResize);resize();
// Sprites are keyed by what they depict; pond fish never change after creation, the preview does.
function marksHash(marks){let h=marks?marks.length:0;if(marks)for(const m of marks)h=(h*31+Math.round(m.x*10)*7+Math.round(m.y*10)*13+m.r*17+parseInt(m.color.slice(1),16))|0;return h;}
const spriteKey=f=>`${f.palette}:${f.seed}:${marksHash(f.marks)}`;
function fishCanvas(f){const key=spriteKey(f);let c=spriteCache.get(key);if(!c){c=PondArt.fishSprite(f,PondGL.FISH_PPU);spriteCache.set(key,c);if(spriteCache.size>120)spriteCache.delete(spriteCache.keys().next().value);}return c;}
function uploadSprites(){if(!renderer)return;simulation.fish.forEach((f,i)=>{if(!f.spriteReady||f.spriteCell!==i){renderer.setFish(i,fishCanvas(f));f.spriteReady=true;f.spriteCell=i;}});}
// A few gestures share the water: a tap feeds (or ripples), holding still scatters a handful, dragging a hand
// across the surface leaves a wake and nudges the koi aside, and a right click frightens them off.
function bindCanvas(){
  let press=null,longTimer=0;
  const clearLong=()=>{if(longTimer){clearTimeout(longTimer);longTimer=0;}};
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    press={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,drag:false,burst:false};
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    clearLong();
    longTimer=setTimeout(()=>{
      longTimer=0;
      if(!press||press.drag)return;
      press.burst=true;
      // On a firefly night the steady hand lights a lamp instead; every other night it scatters food.
      if(!summonLureAt(press.x,press.y))scatterFeed(press.x,press.y);
    },520);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!press)return;
    if(!press.drag&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12){press.drag=true;clearLong();}
    if(!press.drag||press.burst)return;
    if(Math.hypot(e.clientX-press.lastX,e.clientY-press.lastY)<26)return;
    press.lastX=e.clientX;press.lastY=e.clientY;
    stirWater(e.clientX,e.clientY);
  });
  const finish=()=>{clearLong();press=null;};
  canvas.addEventListener('pointerup',e=>{
    const p=press;
    clearLong();press=null;
    if(!p||p.burst||p.drag)return;
    feedAt(e.clientX,e.clientY);
  });
  canvas.addEventListener('pointercancel',finish);
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();scareBurst(e.clientX,e.clientY);});
  canvas.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();feedAt(width*.5,height*.5);}});
}
// Holding a finger (or the button) still: scatter food around the spot, or stir up a big ring in watching mode.
function scatterFeed(x,y){
  if(!scene)return;
  scene.glimmer(x,y,1.3);
  if(scene.touchSeasons(x,y)){if(sound.active)sound.tap();return;}
  if(!simulation.isWater(x,y,4))return;
  if(!feedMode){scene.startle(x,y);scene.drop(x,y,16*scene.scale,.9);simulation.scare(x,y,220*scene.scale);sound.tap();return;}
  let fed=0;
  for(let i=0;i<4;i++){
    const a=Math.random()*TAU,r=14+Math.random()*30;
    let px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
    const q=simulation.habitat&&simulation.habitat.project(px,py,24*scene.scale);
    if(q){px=q[0];py=q[1];}
    if(simulation.feed(px,py,4)){scene.drop(px,py,6*scene.scale,.45);fed++;}
  }
  if(!fed){toast('鱼食还没吃完，让小鱼慢慢享用吧');return;}
  if(daily.date!==dayKey())daily={date:dayKey(),count:0};
  daily.count++;updateMeta();scheduleSave();
  if(sound.active)sound.plop();
  toast('撒了一把鱼食');
}
// A hand dragged through the water: a small wake, and the koi just ahead of it move aside.
function stirWater(x,y){
  if(!scene)return;
  scene.drop(x,y,7*scene.scale,.3);
  scene.glimmer(x,y,.55);
  scene.disturbFlies(x,y,90*scene.scale);
  simulation.scare(x,y,88*scene.scale,.28);
}
// A right click: a wide fright, the fish scatter and drop into deeper water.
function scareBurst(x,y){
  if(!scene)return;
  scene.glimmer(x,y,1.6);
  scene.startle(x,y);
  scene.disturbFlies(x,y,160*scene.scale);
  scene.drop(x,y,14*scene.scale,.8);
  simulation.scare(x,y,240*scene.scale,1.15);
  sound.tap();
}
bindCanvas();
function recoverRenderer(error){
  console.warn('Pond renderer failed',error);
  const old=renderer,wasGL=old?.kind==='webgl2';
  renderer=null;old?.dispose?.();document.body.classList.remove('gl');document.body.classList.remove('gl-settled');
  if(wasGL){document.body.classList.add('gl-pending');force2D=true;createPond();}
}
function createPond(){
  if(panelMode)return;
  // 底图统一为 4K，但岸线、荷叶、鱼食和锦鲤都标注在 POND_MAP 的 2560×1440 设计尺度上。
  const source=canvas;
  const next=PondGL.createRenderer(source,bedImage,sprites,()=>{
    if(renderer?.canvas===source)recoverRenderer('WebGL context lost');
  },backgroundMask(backgroundSeason,bedImage),{width:POND_MAP.width,height:POND_MAP.height},force2D);
  renderer=next;
  if(!next){toast('当前浏览器无法绘制池塘');return;}
  if(next.canvas!==canvas){canvas=next.canvas;bindCanvas();}
  document.body.classList.toggle('gl-pending',next.kind==='webgl2');
  if(scene)scene.R=next;else scene=new PondScene.PondScene(next,simulation);
  scene.setNightWindow?.(...(moonWindow()||[]));
  scene.setSeason(backgroundSeason);
  resize();if(renderer!==next)return;
  scene.update(0,settings);scene.setLook(settings.weather,settings.night,undefined,settings,twilightNightK());
  simulation.fish.forEach(f=>f.spriteReady=false);uploadSprites();
  warmBackgrounds();
}
function drawLabels(){
  const chats=scene&&scene.chats&&scene.chats.length?scene.chats:null;
  if(!syncLabelCanvas(!panelMode&&(settings.names||!!chats)))return;
  labels.dataset.on='1';labelCtx.setTransform(dpr,0,0,dpr,0,0);labelCtx.clearRect(0,0,width,height);
  if(settings.names){
    labelCtx.font='11px "PingFang SC","Microsoft YaHei",sans-serif';labelCtx.textAlign='center';labelCtx.textBaseline='alphabetic';labelCtx.lineJoin='round';labelCtx.lineWidth=3;labelCtx.strokeStyle='rgba(34,52,45,.55)';labelCtx.fillStyle='#fbf9ec';
    for(const f of simulation.fish){const x=f.x*width,y=f.y*height-16*fishSize(f)*simulation.scale;labelCtx.strokeText(f.name,x,y);labelCtx.fillText(f.name,x,y);}
    labelCtx.font='10px "PingFang SC","Microsoft YaHei",sans-serif';
    for(const t of scene?.turtles||[]){const x=t.x*width,y=t.y*height-30*simulation.scale*t.size;labelCtx.strokeText(t.name||'王八',x,y);labelCtx.fillText(t.name||'王八',x,y);}
  }
  if(chats)drawChats(chats);
}
// A small paper bubble above the two koi that happen to be talking.
function drawChats(chats){
  labelCtx.font='10px "PingFang SC","Microsoft YaHei",sans-serif';
  labelCtx.textAlign='center';labelCtx.textBaseline='middle';labelCtx.lineJoin='round';
  for(const c of chats){
    const a=c.a,b=c.b;
    if(!a||!b)continue;
    const x=(a.x+b.x)*.5*width,y=(a.y+b.y)*.5*height-34*simulation.scale;
    const tw=labelCtx.measureText(c.text).width,w=tw+18,h=20;
    labelCtx.beginPath();
    if(labelCtx.roundRect)labelCtx.roundRect(x-w/2,y-h/2,w,h,10);
    else labelCtx.rect(x-w/2,y-h/2,w,h);
    labelCtx.fillStyle='rgba(250,248,236,.9)';labelCtx.fill();
    labelCtx.strokeStyle='rgba(88,110,88,.22)';labelCtx.lineWidth=1;labelCtx.stroke();
    labelCtx.fillStyle='#455840';labelCtx.fillText(c.text,x,y);
  }
}
let panelOpen=false;
function drawPreview(dt){
  if(!previewCanvas||!panelOpen)return;
  if(previewTurtle){const c=previewCanvas.getContext('2d');c.clearRect(0,0,previewCanvas.width,previewCanvas.height);previewTurtle.stroke+=dt*3;PondScene.drawTurtle2D(c,previewTurtle,turtleParts(previewTurtle.variant),previewCanvas.width*.5,previewCanvas.height*.5,4);return;}
  if(!previewFish)return;
  const c=previewCanvas.getContext('2d'),key=spriteKey(previewFish);c.clearRect(0,0,previewCanvas.width,previewCanvas.height);
  if(key!==previewKey){previewSprite=PondArt.fishSprite(previewFish,5,previewSprite);previewKey=key;}
  if(!previewFish.painting)previewFish.phase+=dt*Math.PI*2*fishMotion(previewFish).previewHz;
  PondScene.drawKoi2D(c,previewFish,previewSprite,sprites,previewCanvas.width*.53,previewCanvas.height*.5,0,fishSize(previewFish)*PREVIEW_K,previewFish.painting?0:.5);
}
// One animation loop for the page. It is started separately from start(), which waits on the season's
// artwork and weather: a panel can be open before that finishes, and its preview still needs to move.
let frameStarted=false,frameHandle=0,nextFrameAt=0,lastFrameInterval=0,appDisposed=false;
let lastAutoSave=Date.now();
function frameDue(now,interval){
  if(interval!==lastFrameInterval){lastFrameInterval=interval;nextFrameAt=now;}
  if(now+.05<nextFrameAt)return false;
  nextFrameAt+=interval*Math.max(1,Math.floor((now-nextFrameAt)/interval)+1);
  return true;
}
// Draw one frame right away, then let rAF carry on: a host can load the page while it is hidden
// (Wallpaper Engine starting with Windows), where the first rAF may not arrive for a while.
function ensureFrame(){if(frameStarted||appDisposed)return;frameStarted=true;last=0;nextFrameAt=0;frame(performance.now());}
function frame(now){
  frameHandle=0;if(appDisposed){frameStarted=false;return;}
  if(panelMode&&(!previewCanvas||(!previewFish&&!previewTurtle)||!panelOpen||document.hidden||paused)){frameStarted=false;last=0;return;}
  if(!panelMode&&(paused||(document.hidden&&pondFrameReady))){frameStarted=false;last=0;return;}
  frameHandle=requestAnimationFrame(frame);
  const frameInterval=1000/(panelMode?30:targetFps());
  if(!frameDue(now,frameInterval))return;
  lastFrame=now;const elapsed=last?(now-last)/1000:.016,dt=Math.min(elapsed,.05);last=now;
  if(panelMode){drawPreview(dt);return;}
  drawPreview(dt);
  if(paused||!renderer)return;
  // Still draw the first frame while hidden: a wallpaper started at boot would otherwise keep showing
  // the static CSS painting until the host reports the page visible again (which some hosts never do).
  if(document.hidden&&pondFrameReady)return;time+=dt;
  // Judge smoothness against the frame rate this pond aims for, not a fixed number (a 30 fps host is not "slow").
  if(time>4&&perf.level<2&&dpr>1){perf.t+=elapsed;perf.n++;if(perf.t>5){const fps=perf.n/perf.t;if(fps<targetFps()*.75){perf.level++;resize();if(!wallpaperMode)toast('已自动调低画面精度，让池塘保持流畅');}perf.log=fps;perf.t=perf.n=0;}}
  // A status line in the host's log now and then (Android logcat, WebView2 dev tools) for checking a device.
  if(time>=(perf.next??8)){perf.next=time+60;console.info(`[pond] ${Math.round(perf.log||0)} fps · ${dpr.toFixed(2)}x · ${renderer.canvas.width}×${renderer.canvas.height} · level ${perf.level}`);}
  const eaten=simulation.totalEaten;simulation.step(dt,settings.speed);if(eaten!==simulation.totalEaten)scheduleSave();
  const simEvents=simulation.events;
  for(let i=0;i<simEvents.length;i++){const e=simEvents[i];if(e.type==='eat'){scene.drop(e.x,e.y,5*scene.scale,.3);if(sound.active)sound.gulp();}}
  simEvents.length=0;
  scene.setLook(settings.weather,settings.night,dt,settings,twilightNightK());scene.update(dt,settings);
  const sceneEvents=scene.events;
  for(let i=0;i<sceneEvents.length;i++){const e=sceneEvents[i];if(e.type==='thunder'){simulation.dive();sound.thunderAfter(e.delay,e.strength);}}
  sceneEvents.length=0;
  let rendered;
  try{scene.draw(settings);rendered=renderer.render(time,dt,scene.look);}
  catch(error){recoverRenderer(error);return;}
  if(rendered!==false){
    document.body.classList.add('pond-frame');
    if(document.body.classList.contains('gl-pending')){document.body.classList.remove('gl-pending');document.body.classList.add('gl');setTimeout(()=>{if(document.body.classList.contains('gl'))document.body.classList.add('gl-settled');},650);}
    if(!pondFrameReady){pondFrameReady=true;window.PondHost?.pondFrameReady?.();if(!panelMode)inIdle(()=>ensurePondAudioData());}
  }
  drawLabels();
  // Once a minute the pond saves itself, so who has been swimming beside whom reaches the stored koi.
  if(Date.now()-lastAutoSave>60000){lastAutoSave=Date.now();scheduleSave();}
}
function loadBackground(season){
  if(!backgroundCache.has(season)){
    const path=SEASONS[season].image;
    const embedded=window.POND_IMAGES?.[season]||(season==='spring'?window.POND_IMAGE:null);
    const load=src=>new Promise((resolve,reject)=>{
      const image=new Image();image.decoding='async';
      image.onload=async()=>{try{if(image.decode)await image.decode();resolve(image);}catch(error){reject(error);}};
      image.onerror=()=>reject(Error('background'));
      image.src=src;
    });
    const request=(embedded?load(embedded).catch(()=>load(path)):load(path)).then(image=>{
      image.onload=image.onerror=null;
      if(backgroundCache.get(season)===request)backgroundSizes.set(season,(image.naturalWidth||image.width)*(image.naturalHeight||image.height)*4);
      return image;
    }).catch(error=>{
      if(backgroundCache.get(season)===request){backgroundCache.delete(season);backgroundSizes.delete(season);}
      throw error;
    });
    backgroundCache.set(season,request);
  }
  return backgroundCache.get(season);
}
async function syncSeason(){
  if(panelMode){backgroundSeason=settings.season;pendingSeason=null;$('#season-label').textContent=SEASONS[settings.season].title;return;}
  if(!lotusArtworkReady)return;
  const season=settings.season;
  if(pendingSeason===season||(backgroundSeason===season&&!pendingSeason))return;
  const request=++seasonRequest;pendingSeason=season;
  try{
    const image=await loadBackground(season);
    if(appDisposed||request!==seasonRequest){trimBackgroundCache();return;}
    bedImage=image;backgroundSeason=season;pendingSeason=null;
    // In WE (file://) the inlined bed is already on screen; pointing the CSS layer at the 10 MB
// file would decode the painting a second time and stretch the static-painting phase.
setBedSharp(location.protocol==='file:'&&window.POND_IMAGES?.[season]?window.POND_IMAGES[season]:SEASONS[season].image);
    document.body.dataset.season=season;$('#season-label').textContent=SEASONS[season].title;
    if(renderer){
      try{renderer.setBackground(image,backgroundMask(season,image),lightBackdrops);}
      catch(error){recoverRenderer(error);}
      if(renderer){syncBackdrop();scene.setSeason(season);scene.layout(width,height);syncShelters();}
    }else createPond();
    trimBackgroundCache();
    if(activePanel==='weather')updateSeasonOptions();
  }catch{
    if(request!==seasonRequest)return;
    pendingSeason=null;trimBackgroundCache();settings.season=backgroundSeason||'spring';
    if(!renderer&&season!=='spring')await syncSeason();
    applyWeather(false);persist();if(activePanel==='weather')renderWeather();toast('景色加载失败，已保留原鱼池');
  }
}
function selectSeason(season){
  if(!has(SEASONS,season))return;
  settings.season=season;settings.weather=SEASONS[season].weather;settings.autoWeather=false;weatherRequest++;
  applyWeather();scheduleSave();if(activePanel==='weather')updateSeasonOptions();
}
function updateSeasonOptions(){
  for(const [attribute,value] of [['season',settings.season],['weather',settings.weather]]){
    $('#panel-content').querySelectorAll(`[data-${attribute}]`).forEach(b=>{
      const selected=b.dataset[attribute]===value;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);
    });
  }
  $('#season-note').textContent=pendingSeason?'正在切换景色…':'切换季节会换上对应景色与天气，晴雨仍可单独调整。';
  {const aw=$('#auto-weather');if(aw){aw.setAttribute('aria-pressed',String(!!settings.autoWeather));aw.textContent=settings.autoWeather?'开':'关';}}updateWeatherInfo();
}
async function start(){
  if(panelMode)return;
  // Three artwork decodes used to run one after another, and the desktop stayed on the
  // static painting for their sum. They decode concurrently now: the pond starts as
  // soon as the slowest of them (the season bed) is ready.
  const lotus=Promise.resolve().then(async()=>{
    try{
      const image=new Image();image.decoding='async';
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=window.POND_LOTUS_IMAGE||'assets/lotus-original.png';});
      if(image.decode)await image.decode();Object.assign(sprites,PondArt.originalLotusSprites(image));
    }catch{console.warn('Original lotus artwork unavailable; using painted fallback plants');}
  }),drift=Promise.resolve().then(async()=>{
    try{
      const image=new Image();image.decoding='async';
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=window.POND_DRIFT_IMAGE||'assets/drifting-flora.png';});
      if(image.decode)await image.decode();Object.assign(sprites,PondArt.driftingSprites(image,window.POND_DRIFTERS||{}));
    }catch{console.warn('Drifting flowers and leaves unavailable');}
  });
  lotusArtworkReady=true;
  await Promise.all([lotus,drift,syncSeason()]);
  if(appDisposed)return;
  ensureFrame();
  // Tell a desktop host the saved screen mode: its first build used the last one it remembered, which can
  // differ after the settings are restored elsewhere. The host rebuilds once only when they differ.
  if(desktopHost)persist();
}
start();
function updateMeta(){if(daily.date!==dayKey())daily={date:dayKey(),count:0};$('#fish-count').textContent=`${simulation.fish.length} 尾鱼儿`;$('#fed-count').textContent=`今日投喂 ${daily.count} 次`;const pillFish=$('#pill-fish-text');if(pillFish)pillFish.textContent=`${simulation.fish.length} 尾`;}
// The koi whose body is under the finger, if any: a tap on her is a fright, not a pellet of food.
function fishAt(x,y){
  let best=null,bd=Infinity;
  for(const f of simulation.fish){
    const s=fishSize(f)*simulation.scale,d=Math.hypot(f.x*width-x,f.y*height-y);
    if(d<40*s&&d<bd){bd=d;best=f;}
  }
  return best;
}
function feedAt(x,y){
  if(!scene)return;
  // A tap on the lotus patch is a hand on the plant, not a pellet: it dips, sheds rain water, knocks
  // snow off, or scatters fireflies instead of feeding the koi.
  if(scene.touchSeasons(x,y)){if(sound.active)sound.tap();return;}
  if(lanternAt(x,y))return;
  // Pull the pellet a little way in from the bank. Dropped right on the water line, the koi have to press
  // into the shore to reach it, and every frame the boundary shoves them back — which reads as trembling.
  if(simulation.habitat){
    const p=simulation.habitat.project(x,y,26*scene.scale);
    if(p){x=p[0];y=p[1];}
  }
  if(!simulation.isWater(x,y,4))return;
  // Moonlit water scatters the reflection into glints from the same spot the ripple starts.
  scene.glimmer(x,y);
  // A tap that lands on a koi frightens her instead of becoming food there.
  if(fishAt(x,y)){scene.startle(x,y);scene.drop(x,y,9*scene.scale,.9);simulation.scare(x,y,170*scene.scale);if(sound.active)sound.tap();return;}
  scene.startle(x,y);if(!feedMode){scene.drop(x,y,9*scene.scale,.9);simulation.scare(x,y,170*scene.scale);sound.tap();return;}const before=simulation.food.length;if(simulation.feed(x,y)){scene.drop(x,y,7*scene.scale,.5);for(const p of simulation.food.slice(before))scene.drop(p.x,p.y,3*scene.scale,.22);if(daily.date!==dayKey())daily={date:dayKey(),count:0};daily.count++;updateMeta();scheduleSave();if(sound.active)sound.plop();}else{scene.drop(x,y,10*scene.scale,.55);toast('鱼食还没吃完，让小鱼慢慢享用吧');}}
// On a moonlit night the hint points at the reflection: a tap there sets a lantern adrift instead.
// The moon is only up between sunset and sunrise, so the hint waits for it to rise rather than
// pointing at empty water on a 月下观鱼 opened by hand in the afternoon.
function updatePondHint(){
  const hint=$('#pond-hint');if(!hint)return;
  const fireflies=settings.night&&settings.season==='summer'&&settings.butterflies&&(settings.weather==='sunny'||settings.weather==='cloudy');
  const moonlit=!!(settings.night&&scene&&scene.look.moon>.05);
  hint.textContent=moonlit?(fireflies?'轻点月亮倒影放河灯 · 长按水面点亮萤灯':'轻点月亮倒影，放一盏河灯'):feedMode?'轻点水面，投下一点欢喜':'轻点水面，泛起一圈涟漪';
}
// Sunrise and sunset move the moon in and out without any other event firing, so the clock checks
// whether the hint still describes the water.
let moonUp=false;
function syncMoonHint(){const up=!!(settings.night&&scene&&scene.look.moon>.05);if(up===moonUp)return;moonUp=up;updatePondHint();}
// Summer night only: holding still on the pond lights a small lamp that the fireflies drift toward.
// Scattering food moves to single taps and the 投喂 switch while the lamp is the long press.
function summonLureAt(x,y){
  if(!scene||!scene.fireflyWeather(settings))return false;
  const first=!scene.lures.length;
  scene.summonLure(x,y);
  if(first)toast('点亮一盏萤灯，萤火虫会循光聚来');
  if(sound.active)sound.tap();
  return true;
}
function setFeedMode(on){feedMode=on;settings.feedMode=on;$('#feed-button')?.classList.toggle('active',on);$('#feed-button')?.setAttribute('aria-pressed',on);updatePondHint();}
setFeedMode(feedMode);
// A lantern is released on the moon's reflection rather than fed to the koi.
function lanternAt(x,y){
  if(!settings.night||!scene?.moonLanternSpot(x,y))return false;
  if(!scene.releaseLantern(x,y))return false;
  if(scene.lanterns.length===1)toast('放下一盏河灯，随水漂走');
  if(sound.active)sound.tap();
  return true;
}
// The corner card is one box with two faces — the capsule at rest, the full card when opened — and the
// fold is remembered, so a tidy desktop keeps the small size across visits.
const card=$('.weather-card');
const cardBody=$('.card-body');
const cardTip=$('#card-tip');
// A box cannot animate to "auto", so the open face is measured and handed to the stylesheet as
// --card-h. --card-h-limit is the room the window leaves; a card taller than that scrolls in its box.
function measureCard(){
  if(!card||!cardBody)return;
  const limit=Math.max(160,Math.round(innerHeight-card.offsetTop-24));
  card.style.setProperty('--card-h-limit',`${limit}px`);
  const open=Math.min(limit,cardBody.getBoundingClientRect().height);
  if(open>0)card.style.setProperty('--card-h',`${Math.ceil(open)+2}px`);
}
// Half a minute without a tap, key or scroll folds the card down to the capsule. That idle fold lives
// only on screen: it never overwrites the remembered choice, so the button brings back the size the
// person picked. An open panel counts as use, not idleness.
const CARD_IDLE=30000;
let cardIdleTimer=0,cardFolded=false,tipTimer=0,arriveTimer=0;
function armCardIdle(){
  clearTimeout(cardIdleTimer);cardIdleTimer=0;
  if(cardFolded||zen||activePanel||panelMode||document.hidden)return;
  cardIdleTimer=setTimeout(()=>{
    cardIdleTimer=0;
    if(!cardFolded&&!zen&&!activePanel&&!panelMode&&!document.hidden){setCardCollapsed(true,false,true);showCardTip();}
  },CARD_IDLE);
}
const cardAwake=()=>{if(!cardFolded&&!zen&&!activePanel)armCardIdle();};
for(const type of ['pointerdown','pointermove','keydown','wheel','touchstart'])addEventListener(type,cardAwake,{passive:true});
// After an idle fold the capsule says how to come back, then the line steps aside on its own.
function showCardTip(){
  if(!cardTip)return;
  cardTip.classList.add('visible');
  clearTimeout(tipTimer);
  tipTimer=setTimeout(()=>cardTip.classList.remove('visible'),2800);
}
function hideCardTip(){clearTimeout(tipTimer);tipTimer=0;cardTip?.classList.remove('visible');}
function setCardCollapsed(value,remember=true,auto=false){
  const folded=!!value,changed=folded!==cardFolded;
  cardFolded=folded;
  if(remember)settings.cardCollapsed=cardFolded;
  card.classList.toggle('collapsed',cardFolded);
  // The capsule already carries the koi count, and on a phone the meta line sits right on its top
  // edge, so the line steps aside while the card is folded.
  document.body.classList.toggle('card-folded',cardFolded);
  // The pill's chevron and the card's own corner button are one switch, seen from two sides.
  const button=$('#card-toggle');
  if(button){
    const name=cardFolded?'chevron-down':'collapse',label=cardFolded?'展开卡片':'收起卡片';
    button.dataset.icon=name;
    button.innerHTML=icon(name);
    button.setAttribute('aria-label',label);
    button.setAttribute('title',label);
    button.setAttribute('aria-expanded',String(!cardFolded));
  }
  // An idle fold arrives on a breath; a tap on a button simply folds.
  clearTimeout(arriveTimer);
  card.classList.toggle('auto-fold',cardFolded&&auto);
  if(cardFolded&&auto)arriveTimer=setTimeout(()=>card.classList.remove('auto-fold'),900);
  if(!cardFolded)hideCardTip();
  if(changed)measureCard();
  armCardIdle();
}
$('#card-toggle').addEventListener('click',()=>{setCardCollapsed(!cardFolded);persist();});
// Opening is the same move from either door: the chevron, or the clock, which has no panel of its own.
$('#pill-expand').addEventListener('click',()=>{setCardCollapsed(false);persist();});
$('#pill-clock').addEventListener('click',()=>{setCardCollapsed(false);persist();});
// The card is as tall as its content, and the content can change: a longer hint, a city name.
if('ResizeObserver' in window&&cardBody)new ResizeObserver(measureCard).observe(cardBody);
addEventListener('resize',measureCard,{passive:true});
setCardCollapsed(settings.cardCollapsed);
if(document.fonts?.ready)document.fonts.ready.then(measureCard).catch(()=>{});
$('#feed-button')?.addEventListener('click',()=>{setFeedMode(!feedMode);persist();toast(feedMode?'投喂已开启，轻点水面试试':'观鱼模式 · 轻点水面，鱼儿会受惊游开');});
// The folded card carries the same reading as the open one, in the shortest form that still reads:
// the temperature when a city is followed, the word for the weather when it is not.
function syncPillWeather(glyph,label,temperature){
  const box=$('#pill-weather-icon'),text=$('#pill-weather-text');
  if(box){box.dataset.icon=glyph;box.innerHTML=icon(glyph);}
  if(text)text.textContent=temperature.endsWith('°C')?temperature.replace('°C','°'):label;
}
function applyWeather(syncBackground=true){updatePondHint();document.body.classList.remove('sunny','cloudy','rain','snow','night');document.body.classList.add(settings.weather);document.body.classList.toggle('night',settings.night);const labels={sunny:'晴日',cloudy:'多云',rain:rainLabel(),snow:snowLabel()};const notes={sunny:'风轻水暖，正宜观鱼',cloudy:'云影悠悠，偷得浮生闲',rain:settings.rainAmount>.67?'骤雨打荷，满池飞珠':'一池细雨，满塘清欢',snow:settings.snowAmount>.67?'大雪纷飞，一池素白':'落雪无声，岁月安然'};const weatherGlyph=settings.night?'moon':settings.weather==='sunny'?'sun':settings.weather,temperatureText=settings.autoWeather&&weatherData?`${Math.round(weatherData.temperature_2m)}°C`:'随心天气';$('#weather-symbol').innerHTML=icon(weatherGlyph);$('#weather-label').textContent=labels[settings.weather];$('#temperature').textContent=temperatureText;syncPillWeather(weatherGlyph,labels[settings.weather],temperatureText);$('#weather-location').textContent=settings.autoWeather&&settings.location?settings.location.name:'池畔时光';$('#weather-note').textContent=settings.night&&settings.weather!=='rain'?`月色如水 · 今夜${PondScene.moonPhase().name}`:notes[settings.weather];sound.configure(settings);if(syncBackground)syncSeason();syncShelters();if(scene)scene.setNightWindow?.(...(moonWindow()||[]));}
// Rain sends the fish under the lotus leaves; any other weather lets them wander again.
function syncShelters(){if(!scene)return;simulation.setShelters(settings.weather==='rain'?scene.shelterPoints():null);}
function rainLabel(){return settings.rainAmount<.34?'小雨':settings.rainAmount<.67?'中雨':'大雨';}
function snowLabel(){return settings.snowAmount<.34?'小雪':settings.snowAmount<.67?'中雪':'大雪';}
function clockTick(){const date=new Date();$('#clock').textContent=date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});$('#clock').dateTime=date.toISOString();$('#calendar').textContent=date.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});updateMeta();const pillTime=$('#pill-time');if(pillTime)pillTime.textContent=$('#clock').textContent;syncAutoNight();syncMoonHint();}clockTick();const clockTimer=setInterval(clockTick,1000);applyWeather();
const dialog=$('#panel');
// Some wallpaper hosts forward mouse events without the browser's native scrolling actions.
// Scroll explicitly, and keep click-only controls available when the host does not forward a wheel.
function bindPanelScrolling(root){
  let press=null,suppressClick=false;
  const scrollTarget=(target,delta=0)=>{
    for(let node=target;node&&root.contains(node);node=node.parentElement){
      if(node!==root&&!node.matches('.fish-grid,.city-list'))continue;
      const max=node.scrollHeight-node.clientHeight;
      if(max>1&&(!delta||(delta<0?node.scrollTop>0:node.scrollTop<max-1)))return node;
    }
    return null;
  };
  const scroll=(node,delta)=>{
    node.scrollTop=clamp(node.scrollTop+delta,0,Math.max(0,node.scrollHeight-node.clientHeight));
    syncCollectionScroll();
  };
  root.addEventListener('wheel',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.shiftKey||!e.deltaY)return;
    const node=scrollTarget(e.target,e.deltaY);if(!node)return;
    const unit=e.deltaMode===1?16:e.deltaMode===2?node.clientHeight:1;
    e.preventDefault();scroll(node,e.deltaY*unit);
  },{passive:false});
  const down=(e,source)=>{
    if(press||e.defaultPrevented||e.button!==0||(source==='pointer'&&e.pointerType!=='mouse'))return;
    suppressClick=false;
    if(e.target.closest('button,input,select,textarea,a,[contenteditable]'))return;
    const node=scrollTarget(e.target);if(!node)return;
    // Leave the native scrollbar available in ordinary browser and desktop app windows.
    press={node,source,id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY,dragged:false};
  };
  const move=(e,source)=>{
    if(!press||press.source!==source||(source==='pointer'&&e.pointerId!==press.id))return;
    if(!root.contains(press.node)){finish();return;}
    if(!press.dragged&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<6)return;
    press.dragged=true;suppressClick=true;root.classList.add('scroll-dragging');
    e.preventDefault();scroll(press.node,e.clientY-press.lastY);press.lastY=e.clientY;
  };
  const finish=()=>{press=null;root.classList.remove('scroll-dragging');};
  for(const source of ['pointer','mouse']){
    root.addEventListener(source+'down',e=>down(e,source));
    document.addEventListener(source+'move',e=>move(e,source),{passive:false});
    document.addEventListener(source+'up',e=>{if(press?.source===source)finish();});
  }
  document.addEventListener('pointercancel',finish);
  document.addEventListener('mouseleave',finish);
  addEventListener('blur',finish);
  root.addEventListener('close',()=>{finish();suppressClick=false;});
  root.addEventListener('click',e=>{
    if(!suppressClick||(e.isTrusted&&e.detail===0))return;
    suppressClick=false;e.preventDefault();e.stopImmediatePropagation();
  },true);
  root.addEventListener('click',e=>{
    const button=e.target.closest('[data-fish-scroll]'),grid=$('#fish-grid');
    if(button&&grid)scroll(grid,Number(button.dataset.fishScroll)*Math.max(80,grid.clientHeight*.8));
  });
  root.addEventListener('scroll',syncCollectionScroll,true);
  addEventListener('resize',syncCollectionScroll,{passive:true});
}
function syncCollectionScroll(){
  const grid=$('#fish-grid');if(!grid)return;
  const max=Math.max(0,grid.scrollHeight-grid.clientHeight);
  const up=$('#fish-scroll-up'),down=$('#fish-scroll-down');
  if(up)up.disabled=grid.scrollTop<=1;
  if(down)down.disabled=grid.scrollTop>=max-1;
}
bindPanelScrolling(dialog);
// The Windows host opens the interactive window straight into a panel the wallpaper's card asked for.
const requestedPanel=new URLSearchParams(location.search).get('panel');
// Wait for the first frame: the panel renders with the pond's sprites and canvases, which start() prepares.
if(['fish','turtles','weather','settings'].includes(requestedPanel))requestAnimationFrame(()=>openPanel(requestedPanel));
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));
$('.close-panel').addEventListener('click',()=>{if(panelMode){try{window.chrome?.webview?.postMessage('panel-close');}catch{}return;}closePanel();});
// The panel is a plain fixed overlay instead of a native <dialog>: several desktop hosts' embedded browsers
// (Wallpaper Engine's CEF among them) mis-composite the top layer, and a tall modal could crash the renderer.
function closePanel(){if(!panelOpen)return;panelOpen=false;dialog.hidden=true;document.body.classList.remove('panel-scrim','panel-open');activePanel='';previewCanvas=null;previewFish=null;previewTurtle=null;previewSprite=null;previewKey='';compareWith=null;citySearchController?.abort();$('#panel-toast')?.classList.remove('visible');armCardIdle();}
// Clicking the dimmed water behind the panel closes it (the native dialog's backdrop used to catch this).
// Some hosts deliver the click with the target of a button our own re-render just destroyed (detached
// from the panel), which read as "outside". Coordinates, not DOM containment, decide what is outside.
document.addEventListener('click',e=>{if(!panelOpen)return;if(e.target.closest&&(e.target.closest('[data-panel]')||e.target.closest('#city-osk')||e.target.closest('#city-manual')||e.target.closest('#city-input')||e.target.closest('#city-results')))return;const r=dialog.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return;closePanel();});
function openPanel(type){activePanel=type;previewCanvas=null;previewFish=null;previewTurtle=null;const names={fish:['我的锦鲤','MEET YOUR LITTLE FRIENDS'],turtles:['我的乌龟','SLOW DAYS, HAPPY FRIENDS'],weather:['池塘天气','EVERY WEATHER HAS ITS POETRY'],settings:['池塘设置','MAKE YOURSELF AT HOME']};$('#panel-title').textContent=names[type][0];$('#panel-eyebrow').textContent=names[type][1];
  // Draw the panel before showing it: an engine whose embedded browser cannot do modal dialogs still gets content.
  // A panel render that throws must not take the page down with it (some hosts kill the renderer on an uncaught error).
  try{({fish:renderFish,turtles:renderTurtles,weather:renderWeather,settings:renderSettings})[type]();}
  catch(error){try{const log=JSON.parse(localStorage.getItem('moyu.crash-log')||'[]').concat([`${new Date().toISOString()} panel ${type} render threw: ${String(error).split('\n')[0]}`]).slice(-40);localStorage.setItem('moyu.crash-log',JSON.stringify(log));}catch{}toast('这个面板暂时打不开，请重试');}
  if(!panelOpen){panelOpen=true;dialog.hidden=false;document.body.classList.add('panel-scrim','panel-open');}
  if(type==='fish'||type==='turtles')ensureFrame();}
function thumbnail(f,width=120,height=60){const c=document.createElement('canvas');c.width=width*2;c.height=height*2;c.style.width=`${width}px`;c.style.height=`${height}px`;const context=c.getContext('2d');context.scale(2,2);const s=Math.min(fishSize(f)*.95,width*.86/96);PondScene.drawKoi2D(context,{...f,phase:1},fishCanvas(f),sprites,width*.5+12*s,height*.5-1.4*s,-.12,s,.35);return c;}
function turtleParts(variant){
  if(sprites[`turtle${variant}_shell`])return sprites;
  if(!turtlePreviewSprites.has(variant)){
    const parts=PondArt.turtleSprites(variant),flat={};
    for(const key in parts)flat[`turtle${variant}_${key}`]=parts[key];
    turtlePreviewSprites.set(variant,flat);
  }
  return turtlePreviewSprites.get(variant);
}
function turtleThumbnail(t,width=160,height=92){
  const c=document.createElement('canvas');c.width=width*2;c.height=height*2;
  c.style.width=`${width}px`;c.style.height=`${height}px`;
  c.setAttribute('aria-label',`${TURTLE_SPECIES[t.variant].name}外观`);
  PondScene.drawTurtle2D(c.getContext('2d'),{...t,angle:-.16,stroke:1},turtleParts(t.variant),width,height,2.4);
  return c;
}
function saveTurtles(collection=settings.turtleCollection){
  settings.turtleCollection=sanitizeTurtles(collection);
  scene?.syncTurtles?.(settings.turtleCollection);
  persist();
}
function renderTurtles(){
  previewFish=null;previewSprite=null;previewKey='';
  previewTurtle={variant:0,size:TURTLE_SIZE.initial,angle:-.16,stroke:0};
  const content=$('#panel-content');
  content.innerHTML=`<p class="description">为池塘添一位慢悠悠的伙伴。选一种乌龟，取个名字，再看它自在划水。</p><div class="fish-preview turtle-preview"><div id="turtle-preview" class="turtle-preview-fallback" aria-label="乌龟外观"></div><span class="preview-label" id="turtle-preview-label">红耳龟</span></div><div class="turtle-options" role="group" aria-label="乌龟种类">${TURTLE_SPECIES.map((t,i)=>`<button type="button" class="turtle-option ${i===0?'selected':''}" data-turtle-variant="${i}" aria-pressed="${i===0}"><span class="turtle-option-art"></span><span>${t.name}</span></button>`).join('')}</div><p class="small-note" id="turtle-species-note">${TURTLE_SPECIES[0].note}</p><div class="form-row"><label for="turtle-size">乌龟大小</label><input id="turtle-size" type="range" min="${TURTLE_SIZE.min}" max="${TURTLE_SIZE.max}" step="0.05" value="${TURTLE_SIZE.initial}"/></div><form id="add-turtle-form"><div class="form-row"><label for="turtle-name">给它起名</label><input id="turtle-name" type="text" maxlength="12" placeholder="例如：小荷、慢慢、团子" autocomplete="off"/></div><div class="form-actions"><span class="small-note">池塘最多住 ${TURTLE_SIZE.limit} 只小乌龟</span><button type="submit" class="primary" id="add-turtle">放入池塘 ＋</button></div></form><div class="collection-head"><h3>我的慢朋友 <span id="turtle-collection-count" class="small-note"></span></h3><label class="turtle-visible"><input id="show-turtles" type="checkbox" ${settings.turtles?'checked':''}/>在池中显示</label></div><div id="turtle-grid" class="turtle-grid"></div>`;
  previewCanvas=null;
  content.querySelectorAll('[data-turtle-variant]').forEach(button=>{
    const variant=Number(button.dataset.turtleVariant);
    button.querySelector('.turtle-option-art').innerHTML='<span class="turtle-dot" data-variant="'+variant+'"></span>';
    button.addEventListener('click',()=>{
      previewTurtle.variant=variant;
      content.querySelectorAll('[data-turtle-variant]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});
      $('#turtle-species-note').textContent=TURTLE_SPECIES[variant].note;
      $('#turtle-preview-label').textContent=TURTLE_SPECIES[variant].name;
      previewCanvas.setAttribute('aria-label',`${TURTLE_SPECIES[variant].name}外观预览`);
    });
  });
  $('#turtle-size').addEventListener('input',e=>previewTurtle.size=clamp(Number(e.target.value),TURTLE_SIZE.min,TURTLE_SIZE.max));
  $('#show-turtles').addEventListener('change',e=>{settings.turtles=e.target.checked;persist();});
  $('#add-turtle-form').addEventListener('submit',e=>{
    e.preventDefault();if(settings.turtleCollection.length>=TURTLE_SIZE.limit)return;
    const variant=previewTurtle.variant,name=$('#turtle-name').value.trim().slice(0,12)||TURTLE_SPECIES[variant].name;
    settings.turtles=true;$('#show-turtles').checked=true;
    saveTurtles([...settings.turtleCollection,{id:`turtle-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,variant,name,size:previewTurtle.size}]);
    $('#turtle-name').value='';renderTurtleCollection();toast(`${name} 已游入池塘`);
  });
  renderTurtleCollection();ensureFrame();
}
function renderTurtleCollection(){
  const grid=$('#turtle-grid');if(!grid)return;
  grid.replaceChildren();
  $('#turtle-collection-count').textContent=`/ ${settings.turtleCollection.length} 只`;
  $('#add-turtle').disabled=settings.turtleCollection.length>=TURTLE_SIZE.limit;
  if(!settings.turtleCollection.length){const empty=document.createElement('p');empty.className='small-note';empty.textContent='池塘里还没有乌龟，选一只喜欢的带回来吧。';grid.append(empty);return;}
  for(const t of settings.turtleCollection){
    const tile=document.createElement('article');tile.className='turtle-tile';
    const image=document.createElement('div');image.className='turtle-thumb';image.innerHTML='<span class="turtle-dot" data-variant="'+t.variant+'"></span>';
    const fields=document.createElement('div');fields.className='turtle-fields';
    const name=document.createElement('input');name.type='text';name.value=t.name;name.maxLength=12;name.setAttribute('aria-label',`第 ${settings.turtleCollection.indexOf(t)+1} 只乌龟的名字`);
    // A click-cycle button instead of a native <select>: several desktop hosts' embedded browsers crash on select widgets.
    const species=document.createElement('button');species.type='button';species.className='turtle-species-cycle';species.textContent=TURTLE_SPECIES[t.variant].name;species.setAttribute('aria-label',`${t.name}的种类，点击切换`);
    const size=document.createElement('input');size.type='range';size.min=String(TURTLE_SIZE.min);size.max=String(TURTLE_SIZE.max);size.step='.05';size.value=String(t.size);size.setAttribute('aria-label',`${t.name}的大小`);
    const commit=changes=>saveTurtles(settings.turtleCollection.map(item=>item.id===t.id?{...item,...changes}:item));
    name.addEventListener('change',()=>{commit({name:name.value.trim().slice(0,12)||TURTLE_SPECIES[Number(species.dataset.variant||t.variant)].name});renderTurtleCollection();});
    species.addEventListener('click',()=>{commit({variant:(t.variant+1)%TURTLE_SPECIES.length});renderTurtleCollection();});
    size.addEventListener('input',()=>{commit({size:Number(size.value)});});
    const remove=document.createElement('button');remove.type='button';remove.className='edit-fish release-fish';remove.textContent='移出池塘';remove.setAttribute('aria-label',`移出${t.name}`);
    remove.addEventListener('click',()=>{saveTurtles(settings.turtleCollection.filter(item=>item.id!==t.id));renderTurtleCollection();toast(`${t.name} 已移出池塘`);});
    fields.append(name,species,size,remove);tile.append(image,fields);grid.append(tile);
  }
}
function renderFish(){previewTurtle=null;const content=$('#panel-content');content.innerHTML=`<p class="description">为池塘添一位新伙伴。挑选鱼种，看看它独有的体形与鳍尾。</p><div class="fish-preview"><canvas id="preview" width="880" height="290" aria-label="鱼儿外观预览"></canvas><span class="preview-label">一鱼一色 · 各有欢喜</span><span class="preview-temper" id="preview-temper"></span></div><div class="fish-varieties">${Object.entries(FISH_SPECIES).map(([species,label])=>`<div class="variety-group" role="group" aria-label="${label}"><span class="variety-label">${label}</span><div class="palette">${PALETTES.map((p,i)=>(p.species||'koi')===species?`<button type="button" class="variety-option ${i===0?'selected':''}" data-palette="${i}" aria-pressed="${i===0}" title="${p.note||p.name+'锦鲤'}"><span class="variety-dot" style="--fish-base:${p.base};--fish-spot:${p.spot}"></span><span>${p.name}</span></button>`:'').join('')}</div></div>`).join('')}<p id="palette-name" class="small-note">红白锦鲤 · 红白相映，悠然游弋</p></div><div class="form-row"><label for="fish-size">鱼儿大小</label><input id="fish-size" type="range" min="${KOI_SIZE.min}" max="${KOI_SIZE.max}" step="0.05" value="${KOI_SIZE.initial}"/><button id="new-pattern" class="edit-fish">换个花纹 ↻</button></div><p class="small-note">每种鱼按自身比例展示，大小可向左调小。</p><div class="form-row paint-tools"><label for="paint-toggle">手绘花纹</label><input id="paint-toggle" type="checkbox" aria-label="手绘花纹"/><span class="small-note">开启后在鱼身涂画</span><input id="paint-color" type="color" value="#bc5036" aria-label="画笔颜色"/><button id="clear-paint" type="button" class="edit-fish">清除</button></div><form id="add-fish-form"><div class="form-row"><label for="fish-name">给它起名</label><input id="fish-name" type="text" maxlength="12" placeholder="例如：小满、如意、听雨" autocomplete="off"/></div><div class="form-actions"><span class="small-note">它会记住你投下的每一粒鱼食</span><button class="primary" type="submit">放入池塘 ＋</button></div></form><div class="collection-head"><h3>我的小伙伴 <span id="collection-count" class="small-note"></span></h3><button class="edit-fish" id="restore-all" title="锦鲤回到刚来时的体型">全部还原体型</button></div><p class="temper-legend"><span><b>贪</b>贪吃 · 总第一个冲到食</span><span><b>怯</b>胆小 · 一点动静就躲开</span><span><b>独</b>独行 · 喜欢自己待着</span><span><b>亲</b>亲人 · 爱凑在鱼群里</span></p><div class="fish-grid" id="fish-grid" tabindex="0" role="region" aria-label="我的锦鲤列表"></div><div class="collection-nav"><span class="small-note">上下拖动列表查看更多</span><div><button type="button" class="edit-fish" id="fish-scroll-up" data-fish-scroll="-1" aria-label="向上翻阅锦鲤" aria-controls="fish-grid">↑ 上翻</button><button type="button" class="edit-fish" id="fish-scroll-down" data-fish-scroll="1" aria-label="向下翻阅锦鲤" aria-controls="fish-grid">下翻 ↓</button></div></div><div class="collection-foot"><span class="small-note" id="week-eaten"></span><button class="edit-fish" id="open-memorial">曾经的伙伴</button></div>`;
  previewFish={...createFish(0),temper:createFish(simulation.fish.length).temper,palette:0,angle:0,size:KOI_SIZE.initial,marks:[]};previewCanvas=$('#preview');
  content.querySelectorAll('[data-palette]').forEach(b=>b.addEventListener('click',()=>{previewFish.palette=Number(b.dataset.palette);content.querySelectorAll('[data-palette]').forEach(s=>{s.classList.toggle('selected',s===b);s.setAttribute('aria-pressed',s===b);});const p=fishPalette(previewFish);$('#palette-name').textContent=p.note?`${p.name} · ${p.note}`:`${p.name}锦鲤 · 悠然游弋`;const kind=p.species||'koi';$('#preview').setAttribute('aria-label',`${p.name}外观预览`);$('.preview-label').textContent=`${FISH_SPECIES[kind]} · ${p.name}`;}));
  let painting=false;
  $('#paint-toggle').addEventListener('change',e=>{previewFish.painting=e.target.checked;previewCanvas.style.cursor=previewFish.painting?'crosshair':'default';});
  $('#clear-paint').addEventListener('click',()=>{previewFish.marks=[];});
  function brush(e){if(!previewFish?.painting||!painting)return;const box=previewCanvas.getBoundingClientRect(),scale=fishSize(previewFish)*PREVIEW_K;const x=((e.clientX-box.left)*previewCanvas.width/box.width-previewCanvas.width*.53)/scale,y=((e.clientY-box.top)*previewCanvas.height/box.height-previewCanvas.height*.5)/scale;if(x < -32 || x > 32 || Math.abs(y)>12)return;const mark={x,y,r:3,color:$('#paint-color').value};if(previewFish.marks.length<400)previewFish.marks.push(mark);}
  previewCanvas.addEventListener('pointerdown',e=>{painting=true;previewCanvas.setPointerCapture(e.pointerId);brush(e);});previewCanvas.addEventListener('pointermove',brush);previewCanvas.addEventListener('pointerup',()=>painting=false);previewCanvas.addEventListener('pointercancel',()=>painting=false);
  $('#fish-size').addEventListener('input',e=>previewFish.size=clamp(Number(e.target.value),KOI_SIZE.min,KOI_SIZE.max));$('#new-pattern').addEventListener('click',()=>previewFish.seed=Math.floor(Math.random()*100000));
  $('#open-memorial')?.addEventListener('click',()=>renderMemorial());
  // One click restores every koi to her arrival build. The reset only changes the body size;
  // meal records stay, so there is nothing destructive to confirm.
  $('#restore-all')?.addEventListener('click',()=>{
    const off=f=>Math.abs(f.size-restoreTarget(f))>.005,grown=simulation.fish.filter(off);
    if(!grown.length)return toast('所有鱼都已回到还原后的体型');
    for(const f of grown)restoreBuild(f);
    persist();renderCollection();
    toast(`已还原 ${grown.length} 尾锦鲤的体型，吃食记录都还在`);
  });
  $('#add-fish-form').addEventListener('submit',e=>{e.preventDefault();if(simulation.fish.length>=60)return toast('池塘最多容纳 60 尾鱼儿');const f={...createFish(simulation.fish.length),palette:previewFish.palette,size:clamp(previewFish.size,KOI_SIZE.min,KOI_SIZE.max),baseSize:clamp(previewFish.size,KOI_SIZE.min,KOI_SIZE.max),seed:previewFish.seed,marks:previewFish.marks.map(m=>({...m}))};f.name=$('#fish-name').value.trim().slice(0,12)||f.name;simulation.fish.push(f);simulation.confineFish(f);uploadSprites();$('#fish-name').value='';updateMeta();persist();renderCollection();toast(`${f.name} 已游入池塘`);});renderCollection();ensureFrame();}
// The preview shows the koi that is about to be added, so it also names the temperament she will get.
function syncPreviewTemper(){
  const el=$('#preview-temper');
  if(!el||!previewFish)return;
  el.textContent=`性子：${TEMPER_NAME[previewFish.temper]||'随缘'}`;
}
function renderCollection(){  const grid=$('#fish-grid');if(!grid)return; // a koi's own page has no grid
  const scrollTop=grid.scrollTop;
  const week=$('#week-eaten');if(week)week.textContent=`本周池中共吃了 ${weeklyEaten()} 粒`;
  $('#collection-count').textContent=`/ ${simulation.fish.length} 尾`;if(previewFish)previewFish.temper=createFish(simulation.fish.length).temper;syncPreviewTemper();while(grid.firstChild)grid.removeChild(grid.firstChild);for(const f of simulation.fish){const tile=document.createElement('div');tile.className='fish-tile';const thumb=document.createElement('div');thumb.className='fish-thumb';thumb.append(thumbnail(f));
const since=f.lastMeal?Date.now()-f.lastMeal:Infinity;
const dot=document.createElement('b');dot.className='state-dot';
dot.dataset.state=since<300000?'fed':since<1800000?'ok':'hungry';
dot.title=since<300000?'刚吃过':since<1800000?'还不太饿':'有点饿了，去喂一口吧';
thumb.append(dot);
thumb.title='看看这尾鱼的小传';
thumb.addEventListener('click',()=>{if(compareWith&&compareWith!==f)renderCompare(compareWith,f);else renderFishDetail(f);});
const grow=document.createElement('div');grow.className='grow-bar';
// The bar tracks the current build, not lifetime meals, so restoring a koi empties it even though
// the appetite record keeps counting.
grow.innerHTML=`<i style="width:${(Math.min(1,Math.log1p(Math.max(0,f.eaten-(f.growthBase||0)))*.055/.42)*100).toFixed(1)}%"></i>`;
grow.title=`吃过 ${f.eaten} 粒`;
const foot=document.createElement('div');foot.className='fish-tile-foot';const name=document.createElement('span');name.textContent=f.name;const edit=document.createElement('button');edit.className='edit-fish';edit.textContent='改名';edit.setAttribute('aria-label',`给${f.name}改名`);edit.addEventListener('click',()=>{const input=document.createElement('input');input.type='text';input.value=f.name;input.maxLength=12;input.setAttribute('aria-label','锦鲤新名字');input.style.cssText='padding:5px;min-width:0;font-size:10px';name.replaceWith(input);edit.textContent='保存';edit.setAttribute('aria-label',`保存${f.name}的新名字`);let done=false;const commit=()=>{if(done)return;done=true;f.name=input.value.trim().slice(0,12)||f.name;persist();renderCollection();toast('名字已保存');};edit.onclick=commit;input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();}if(e.key==='Escape'){e.stopPropagation();renderCollection();}});input.focus();input.select();},{once:true});const release=document.createElement('button');release.className='edit-fish release-fish';release.textContent='放生';release.setAttribute('aria-label',`放生${f.name}`);let armed=0;release.addEventListener('click',()=>{if(simulation.fish.length<=1)return toast('池塘里至少留一尾锦鲤');if(!armed){release.textContent='确认放生';release.classList.add('armed');armed=setTimeout(()=>{armed=0;release.textContent='放生';release.classList.remove('armed');},3000);return;}clearTimeout(armed);releaseFish(f);});const temper=document.createElement('b');temper.className='temper';temper.textContent=TEMPER_LABEL[f.temper]||'';temper.title=TEMPER_NAME[f.temper]||'';
const label=document.createElement('span');label.className='fish-tile-name';label.append(name,temper);
const actions=document.createElement('span');actions.className='fish-actions';actions.append(edit,release);foot.append(label,actions);tile.append(thumb,grow,foot);grid.append(tile);}
  grid.scrollTop=scrollTop;syncCollectionScroll();}
// A koi's own page: how long she has been here, what she has eaten, who she swims beside.
// How much the whole pond has eaten over the last seven days.
function weeklyEaten(){if(!daily||!daily.eaten)return 0;return Object.keys(daily.eaten).reduce((n,k)=>n+(daily.eaten[k]||0),0);}
// The koi let go, kept as a small memorial rather than deleted without trace.
function readMemorial(){try{const v=JSON.parse(localStorage.getItem('bichi-pond-memorial'));return Array.isArray(v)?v:[];}catch{return[];}}
function addMemorial(entry){const list=readMemorial();list.unshift(entry);try{localStorage.setItem('bichi-pond-memorial',JSON.stringify(list.slice(0,50)));}catch{}}
function renderFishDetail(f){
  previewCanvas=null;previewFish=null;previewSprite=null;previewKey='';
  const born=f.born||null;
  const days=born?Math.max(1,Math.ceil((Date.now()-born)/864e5)):null;
  const grew=f.baseSize>0?Math.max(0,(f.size/f.baseSize-1)*100):0;
  const friend=f.friend?simulation.fish.find(o=>o.id===f.friend):null;
  const age=koiAge(f);
  $('#panel-title').textContent=f.name;
  $('#panel-eyebrow').textContent='A KOI YOU RAISED';
  $('#panel-content').innerHTML=`<div class="koi-profile"><div class="profile-fish" id="profile-fish"></div><p class="profile-line">${PALETTES[f.palette].name} · ${TEMPER_NAME[f.temper]||'随缘'}</p><ul class="profile-stats">${days?`<li><span>陪伴</span><strong>${days} 天</strong></li>`:''}${age?`<li><span>年纪</span><strong>${AGE_NAME[age.stage]}</strong></li>`:''}<li><span>吃下</span><strong>${f.eaten} 粒</strong></li><li><span>体型</span><strong>${grew>=1?`比来时大 ${grew.toFixed(0)}%`:'刚来时的样子'}</strong></li>${friend?`<li><span>常和</span><strong>${friend.name} 一起游</strong></li>`:'<li><span>常和</span><strong class="muted">还没看出来，多陪它们游一会儿</strong></li>'}${f.marks&&f.marks.length?'<li><span>身上</span><strong>有你画的纹</strong></li>':''}</ul><div class="profile-actions"><button class="edit-fish" id="profile-back">← 回到小伙伴</button><button class="edit-fish" id="profile-find">在池中找它</button><button class="edit-fish" id="profile-compare">和一尾比一比</button><button class="edit-fish" id="profile-restore">还原体型</button><button class="edit-fish release-fish" id="profile-release">放生</button></div></div>`;
  $('#profile-fish').append(thumbnail(f,300,168));
  $('#profile-back').addEventListener('click',()=>{$('#panel-title').textContent='我的锦鲤';$('#panel-eyebrow').textContent='MEET YOUR LITTLE FRIENDS';renderFish();});
  $('#profile-find').addEventListener('click',()=>{
    // On the desktop, ask the wallpapers to ripple around her; in a plain window, mark her here.
    if(panelMode&&window.chrome?.webview){try{window.chrome.webview.postMessage('panel-find:'+f.id);}catch{}}
    else if(scene){scene.highlight={id:f.id,until:scene.time+5};}
    if(panelMode){try{window.chrome?.webview?.postMessage('panel-close');}catch{}}else closePanel();
  });
  $('#profile-compare').addEventListener('click',()=>{compareWith=f;renderFish();toast(`再点一尾鱼，和「${f.name}」比一比`);});
  $('#profile-restore').addEventListener('click',()=>{
    if(f.size<=f.baseSize+.005)return toast(`「${f.name}」已经是刚来时的体型`);
    restoreBuild(f);persist();renderFishDetail(f);
    toast(`「${f.name}」回到了刚来时的样子，之后吃食会重新让它长大`);
  });
  $('#profile-release').addEventListener('click',()=>{if(simulation.fish.length<=1)return toast('池塘里至少留一尾锦鲤');releaseFish(f);});
}
// A koi goes back to the build she arrived with.
// Meals already eaten stay on record, so a koi grows again only with what it eats from now on.
function restoreTarget(f){return f.baseSize;}
function restoreBuild(f){f.size=restoreTarget(f);f.growthBase=f.eaten;}
// Two koi side by side: colour, temperament, appetite, build, age.
function renderCompare(a,b){
  previewCanvas=null;previewFish=null;previewSprite=null;previewKey='';
  const grew=f=>{const g=f.baseSize>0?(f.size/f.baseSize-1)*100:0;return g>=1?'+'+g.toFixed(0)+'%':'刚来';};
  const ageOf=f=>{const g=koiAge(f);return g?g.days+' 天':null;};
  $('#panel-title').textContent='比一比';
  $('#panel-eyebrow').textContent='SIDE BY SIDE';
  $('#panel-content').innerHTML=`<div class="koi-compare"><div class="cmp-head"><span>${a.name}</span><span>${b.name}</span></div><div class="cmp-fish"><span id="cmp-a"></span><span id="cmp-b"></span></div><ul class="cmp-stats"><li><span>${PALETTES[a.palette].name}</span><em>品种</em><span>${PALETTES[b.palette].name}</span></li><li><span>${TEMPER_LABEL[a.temper]||'—'}</span><em>性子</em><span>${TEMPER_LABEL[b.temper]||'—'}</span></li><li><span>${a.eaten} 粒</span><em>吃下</em><span>${b.eaten} 粒</span></li><li><span>${grew(a)}</span><em>体型</em><span>${grew(b)}</span></li><li><span>${ageOf(a)||'—'}</span><em>年纪</em><span>${ageOf(b)||'—'}</span></li></ul><div class="profile-actions"><button class="edit-fish" id="cmp-back">← 回到小伙伴</button></div></div>`;
  $('#cmp-a').append(thumbnail(a,150,84));
  $('#cmp-b').append(thumbnail(b,150,84));
  $('#cmp-back').addEventListener('click',()=>{compareWith=null;$('#panel-title').textContent='我的锦鲤';$('#panel-eyebrow').textContent='MEET YOUR LITTLE FRIENDS';renderFish();});
}
// The koi that have been let go, kept as a short list of names.
function renderMemorial(){
  previewCanvas=null;previewFish=null;previewSprite=null;previewKey='';
  const list=readMemorial();
  $('#panel-title').textContent='曾经的伙伴';
  $('#panel-eyebrow').textContent='THOSE WHO SWAM ON';
  const back='<div class="profile-actions"><button class="edit-fish" id="mem-back">← 回到小伙伴</button></div>';
  $('#panel-content').innerHTML=list.length
    ?`<p class="description">从这里游走的鱼，都留了个名字。</p><ul class="memorial-list">${list.map(m=>`<li><span class="mem-name">${m.name}</span><span class="mem-meta">${m.palette!==undefined&&PALETTES[m.palette]?PALETTES[m.palette].name+' · ':''}${m.days?`陪伴 ${m.days} 天 · `:''}吃了 ${m.eaten||0} 粒${m.marks?' · 身上有你的纹':''}</span></li>`).join('')}</ul>${back}`
    :`<p class="description">还没有鱼离开过。</p>${back}`;
  $('#mem-back').addEventListener('click',()=>{$('#panel-title').textContent='我的锦鲤';$('#panel-eyebrow').textContent='MEET YOUR LITTLE FRIENDS';renderFish();});
}
// Letting a koi go: it slips away with a ripple; later fish move up one atlas cell, so their sprites are re-uploaded.
function releaseFish(f){const i=simulation.fish.indexOf(f);if(i<0||simulation.fish.length<=1)return;if(scene){scene.drop(f.x*width,f.y*height,26*scene.scale,.85);scene.wakes.delete(f);}addMemorial({name:f.name,palette:f.palette,temper:f.temper,days:(()=>{const a=koiAge(f);return a?a.days:null;})(),eaten:f.eaten,marks:!!(f.marks&&f.marks.length),at:Date.now()});
simulation.fish.splice(i,1);simulation.fish.forEach((g,j)=>{if(j>=i)g.spriteReady=false;});uploadSprites();updateMeta();persist();
  // Letting go from a koi's own page has to return to the list; from the list, redraw it.
  if($('#fish-grid'))renderCollection();
  else{$('#panel-title').textContent='我的锦鲤';$('#panel-eyebrow').textContent='MEET YOUR LITTLE FRIENDS';renderFish();}
  toast(`「${f.name}」游向了更远的水面`);}
// The four season thumbnails are the page's only <img> elements, and they are decoded synchronously.
// With decoding="async" WebKit repaints a picture it has not decoded yet as an empty box and fills it
// in later; a panel opened or re-rendered while the pond was preparing its artwork sometimes kept
// four empty boxes. A 320×180 JPEG decodes in place in about a millisecond, so nothing is gained by waiting.
function renderWeather(){$('#panel-content').innerHTML=`<p class="description">春看繁花，夏听蝉鸣，秋赏红叶，冬候落雪。</p><h3 class="season-heading">池塘四季</h3><div class="season-options" role="group" aria-label="池塘季节">${Object.entries(SEASONS).map(([v,s])=>`<button type="button" class="season-option ${settings.season===v?'selected':''}" data-season="${v}" aria-label="${s.name}季" aria-pressed="${settings.season===v}"><img src="${s.thumbnail}" alt="" decoding="sync"/><span>${s.name}</span><small>${s.title}</small></button>`).join('')}</div><p class="small-note season-note" id="season-note" role="status">${pendingSeason?'正在切换景色…':'切换季节会换上对应景色与天气，晴雨仍可单独调整。'}</p><h3>此刻天气</h3><div class="weather-options">${[['sunny','晴日','sun'],['cloudy','多云','cloudy'],['rain','下雨','rain'],['snow','落雪','snow']].map(([v,n,i])=>`<button class="weather-option ${settings.weather===v?'selected':''}" data-weather="${v}" aria-pressed="${settings.weather===v}">${icon(i)}<span>${n}</span></button>`).join('')}</div><div class="setting-row"><div>雨量<small id="rain-note">${rainLabel()} · 下雨时生效，跟随城市天气时自动调整</small></div><input id="rain-amount" type="range" aria-label="雨量" min="0" max="1" step="0.05" value="${settings.rainAmount}"/></div><div class="setting-row"><div>雪量<small id="snow-note">${snowLabel()} · 落雪时生效，岸边会渐渐积雪</small></div><input id="snow-amount" type="range" aria-label="雪量" min="0" max="1" step="0.05" value="${settings.snowAmount}"/></div><div class="setting-row"><div>月下观鱼<small>夜色里，池中倒映今夜的月亮；跟随城市天气时，按当地日落慢慢入夜</small></div><button type="button" id="night" class="toggle" aria-pressed="${settings.night?'true':'false'}" aria-label="月下观鱼">${settings.night?'开':'关'}</button></div><div class="setting-row"><div>跟随城市天气<small>每 15 分钟同步当地季节、晴雨雪与日出日落</small></div><button type="button" id="auto-weather" class="toggle" aria-pressed="${settings.autoWeather?'true':'false'}" aria-label="跟随城市天气">${settings.autoWeather?'开':'关'}</button></div><h3>城市天气</h3><form id="city-form" class="form-row"><input id="city-input" aria-label="城市名称" type="text" maxlength="80" placeholder="输入城市，如北京、杭州、Shanghai" required/><button class="secondary" type="submit">查询</button></form><div id="city-results" class="city-results" aria-live="polite"></div><div class="weather-info" id="weather-info"></div><div class="weather-retry-row"><button type="button" class="edit-fish" id="weather-retry" hidden>重新获取天气</button></div><p class="dialog-footer">城市查询仅发送城市名称，天气查询使用所选城市坐标。<br>天气数据由 <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> 提供，无需 API 密钥。</p>`;
  updateWeatherInfo();mountCityKeyboard();renderCityCascade();
  // The region list collapses by default; one delegated binding on the persistent
  // results container covers every cascade step (each step re-renders its own buttons).
  $('#city-results').addEventListener('click',e=>{const t=e.target.closest('#city-list-toggle');if(!t)return;const w=document.querySelector('.city-list-wrap');if(!w)return;cityListOpen=!cityListOpen;w.classList.toggle('open',cityListOpen);t.textContent=cityListOpen?'收起 ▴':'展开 ▾';});$('#panel-content').querySelectorAll('[data-season]').forEach(b=>b.addEventListener('click',()=>selectSeason(b.dataset.season)));
  $('#panel-content').querySelectorAll('[data-weather]').forEach(b=>b.addEventListener('click',()=>{settings.weather=b.dataset.weather;settings.autoWeather=false;weatherRequest++;persist();applyWeather();renderWeather();}));$('#night').addEventListener('click',()=>{const nb=$('#night');const on=nb.getAttribute('aria-pressed')!=='true';nb.setAttribute('aria-pressed',String(on));nb.textContent=on?'开':'关';settings.night=on;applyWeather();persist();if(settings.autoWeather&&sunTimes)toast(on?'已手动进入月下观鱼；下一次日出后会自动回到白天':'已手动回到白天；下一次日落时会自动入夜');});$('#rain-amount').addEventListener('input',e=>{settings.rainAmount=Number(e.target.value);$('#rain-note').firstChild.textContent=`${rainLabel()} · 下雨时生效，跟随城市天气时自动调整`;applyWeather();scheduleSave();});$('#snow-amount').addEventListener('input',e=>{settings.snowAmount=Number(e.target.value);$('#snow-note').firstChild.textContent=`${snowLabel()} · 落雪时生效，岸边会渐渐积雪`;applyWeather();scheduleSave();});$('#auto-weather').addEventListener('click',()=>{const ab=$('#auto-weather');const on=ab.getAttribute('aria-pressed')!=='true';ab.setAttribute('aria-pressed',String(on));ab.textContent=on?'开':'关';settings.autoWeather=on;if(!on)weatherRequest++;else{weatherFailures=0;weatherError=null;clearTimeout(weatherRetryTimer);weatherRetryTimer=0;}persist();applyWeather();if(on){if(!settings.location)toast('已记录：选择城市后开始跟随当地天气');else fetchWeather(true);}updateWeatherInfo();});$('#city-form').addEventListener('submit',searchCity);
  // The sync can always be re-asked by hand: a network that fails once tends to fail again, and waiting
  // for the quarter-hour poll is a poor answer to "it did not work just now".
  $('#weather-retry').addEventListener('click',()=>{clearTimeout(weatherRetryTimer);weatherRetryTimer=0;weatherFailures=0;fetchWeather(true);});}
// Weather is decoration, and the network is the unreliable part: a cold TLS handshake to a host on the
// far side of the world measured 18 seconds here, one request in ten comes back after two, and a whole
// office behind one address can hit the service's quota. So the call gets room to breathe, three tries
// with a growing pause, and a shorter wait before the next poll — never a quarter hour of stale sky.
const WEATHER_TIMEOUT=20000,CITY_TIMEOUT=20000,WEATHER_RETRY=[60e3,150e3,600e3];
// Fifteen minutes is the heartbeat; past that a cached sky is worth refreshing the moment the window
// is looked at again — a laptop that slept for a night should not wake up showing last night's weather.
const WEATHER_FRESH=15*60e3,WEATHER_CACHE='bichi-pond-sky-v1';
const WEATHER_REASON={timeout:'天气服务没应答',busy:'天气服务此刻请求太多',data:'天气数据不完整',bad:'这次查询被回绝了',http:'天气服务暂时出错',network:'网络没连上'};
let weatherError=null,weatherUpdatedAt=0,weatherLoading=false,weatherAttempt=0,weatherFailures=0,weatherRetryTimer=0,weatherInFlight=false;
function timeLabel(stamp){return stamp?new Date(stamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}):'';}
// AbortSignal.timeout is Chrome 103 and AbortController itself is 66; an older WebView simply gets no
// signal, which turns a timeout into "wait for the network" instead of a crash.
function timeoutSignal(ms){
  if(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
  if(typeof AbortController==='undefined')return undefined;
  const controller=new AbortController();
  setTimeout(()=>controller.abort(),ms);
  return controller.signal;
}
// The same question answered once for the city search, where the controller is also the cancellation
// handle rather than just a timeout: a stand-in keeps the rest of the code unchanged.
function cancellable(){
  return typeof AbortController!=='undefined'?new AbortController():{signal:undefined,abort(){}};
}
// "It failed" is several very different things to the person reading it: wait a moment, wait longer,
// change the city, or the service is having a bad day. A refused request (400/422) is the one case
// where trying again is pure waste, so it is told apart from a dropped connection.
function weatherKind(error){
  const status=Number(error?.status)||0;
  if(status===429)return 'busy';
  if(status>=500)return 'http';
  if(status>=400)return 'bad';
  if(error?.name==='TimeoutError'||error?.name==='AbortError')return 'timeout';
  if(error?.message==='shape')return 'data';
  return 'network';
}
// The last sky we saw is worth keeping: a cold start then opens on the temperature it had at 16:05
// instead of the word "随心天气", and the panel can say how old it is. localStorage can be full or
// blocked (private windows, some embedded webviews), which is a reason to skip the cache, not to fail.
function readSky(){
  try{
    const sky=JSON.parse(localStorage.getItem(WEATHER_CACHE));
    if(!sky||!Number.isFinite(sky.at)||!sky.current||!Number.isFinite(sky.current.temperature_2m))return null;
    // A half-day-old temperature is worse than none: it would be shown as if it were the weather now.
    if(Date.now()-sky.at>12*3600e3)return null;
    return sky;
  }catch{return null;}
}
function writeSky(data,location,at){
  try{localStorage.setItem(WEATHER_CACHE,JSON.stringify({at,name:location.name,latitude:location.latitude,longitude:location.longitude,current:data.current,daily:data.daily,utc_offset_seconds:data.utc_offset_seconds}));}catch{}
}
// Borrowed only for the same coordinates: a different city is a different sky.
function hydrateSky(){
  if(!settings.autoWeather||!settings.location)return false;
  const sky=readSky();
  if(!sky||Math.abs(sky.latitude-settings.location.latitude)>1e-4||Math.abs(sky.longitude-settings.location.longitude)>1e-4)return false;
  weatherData=sky.current;weatherUpdatedAt=sky.at;weatherError=null;
  sunTimes=sunStamps(sky.daily,sky.utc_offset_seconds);
  // No background reload: the season artwork already matches what the save file asked for.
  syncAutoNight();applyWeather(false);
  return true;
}
function updateWeatherInfo(){
  const box=$('#weather-info');if(!box)return;
  const retry=$('#weather-retry');
  if(retry)retry.hidden=!(settings.location&&settings.autoWeather);
  if(!settings.location){box.textContent='当前为手动天气。查询城市后，选择搜索结果即可开启实时联动。';return;}
  const name=settings.location.name,temperature=weatherData?`${Math.round(weatherData.temperature_2m)}°C`:'';
  if(!settings.autoWeather){box.textContent=weatherData?`${name} · ${temperature} · 未开启天气联动`:`已选择 ${name} · 天气联动未开启`;return;}
  if(weatherLoading){box.textContent=`${name} · ${temperature?`${temperature} · `:''}正在获取实时天气${weatherAttempt>1?`（第 ${weatherAttempt} 次尝试）`:''}…`;return;}
  if(weatherError){
    const kept=weatherData?` · 先留着 ${timeLabel(weatherUpdatedAt)} 的天气`:'';
    box.textContent=`${name} · ${WEATHER_REASON[weatherError]||'同步失败'}${kept} · 稍后自动重试`;
    return;
  }
  if(!weatherData){box.textContent=`已选择 ${name} · 正在获取实时天气…`;return;}
  const sun=sunTimes?.label?.set?` · 日出 ${sunTimes.label.rise} · 日落 ${sunTimes.label.set}`:'';
  box.textContent=`${name} · ${temperature} · 风速 ${weatherData.wind_speed_10m} km/h${sun} · ${timeLabel(weatherUpdatedAt)} 同步`;
}
// Turning the answer into the pond's weather, kept apart so the fetch loop stays about the network.
function sunStamps(daily,offsetSeconds){
  const offset=(Number(offsetSeconds)||0)*1000,toTime=value=>{const stamp=Date.parse(value+'Z');return Number.isFinite(stamp)?stamp-offset:null;};
  const rises=(daily?.sunrise||[]).map(toTime).filter(Number.isFinite),sets=(daily?.sunset||[]).map(toTime).filter(Number.isFinite);
  return rises.length&&sets.length?{rise:rises[0],set:sets[0],nextRise:rises[1]??null,label:{rise:(daily?.sunrise?.[0]||'').slice(11,16),set:(daily?.sunset?.[0]||'').slice(11,16)}}:null;
}
// The moon's reflection crosses the pond as the night runs. The followed city's sunset → sunrise is
// handed over while the clock is actually inside that night; otherwise the scene falls back to the
// system clock's own 18:00 → 06:00, so the moon rises and sets at a fixed pair of nodes either way.
function moonWindow(){
  if(!sunTimes)return null;
  const now=Date.now(),set=sunTimes.set,rise=sunTimes.rise,next=sunTimes.nextRise;
  if(!Number.isFinite(set)||!Number.isFinite(rise))return null;
  if(now>=set)return Number.isFinite(next)&&next>set?[set,next]:null;
  if(now<rise)return [set-864e5,rise];
  return null;
}
function applyWeatherData(data,location,at=Date.now()){
  // Stored before the scene is touched: if a render step throws, the sky we just paid for is not lost,
  // and the next cold start still has something to show.
  writeSky(data,location,at);
  sunTimes=sunStamps(data.daily,data.utc_offset_seconds);
  weatherData=data.current;
  weatherError=null;weatherUpdatedAt=at;weatherFailures=0;
  clearTimeout(weatherRetryTimer);weatherRetryTimer=0;
  settings.weather=weatherFromCode(weatherData.weather_code);
  const localTime=new Date(weatherData.time),season=seasonFromMonth(localTime.getMonth(),location.latitude<0);
  // The season artwork follows the city, but the sky stays whatever the city reports: the winter
  // default (snow) must not overwrite a cloudy or rainy reading.
  if(Object.prototype.hasOwnProperty.call(SEASONS,season)&&settings.season!==season)settings.season=season;
  if(settings.weather==='rain'&&Number.isFinite(weatherData.precipitation))settings.rainAmount=clamp(.15+weatherData.precipitation/8,.15,1);
  if(settings.weather==='snow'&&Number.isFinite(weatherData.snowfall))settings.snowAmount=clamp(.2+weatherData.snowfall/1.5,.2,1);
  syncAutoNight();applyWeather();persist();
  // The chips in an open panel describe the old sky until they are refreshed by hand.
  if(activePanel==='weather'&&$('#panel-content')?.querySelector('[data-weather]'))updateSeasonOptions();
}
// Wallpaper Engine hosts the live page without keyboard focus: the caret shows, but
// keystrokes never arrive. In that mode the city search gets an on-screen keyboard
// plus quick chips for common cities, so following local weather needs no real keyboard.
let cityKeyboardMounted=false;
function mountCityKeyboard(){
  if(cityKeyboardMounted||location.protocol!=='file:')return;cityKeyboardMounted=true;
  const rows=['qwertyuiop','asdfghjkl','zxcvbnm'];
  const hanzi='的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出会分经发成定事能年着过种里后开面话工行方多理本但所此向或从同日下并体表部门口海州广深成都南京武西安重天津沪杭苏甬温绍嘉湖金华衢舟台丽滁蚌芜合阜宿六亳池宣漳莆泉龙三明宁延平建安德邵阳岳常张益郴永怀娄淄潍临烟济聊滨菏泰威日莱枣许漯三门驻信郑开洛平顶鹤新焦登封禹长葛义乌汝副修打场团园区县市镇乡村街道路巷弄里外东南西北旁邻对面前后左右侧省县街镇';
  const host=document.createElement('div');host.id='city-osk';host.className='hidden';
  host.innerHTML=['<div class="osk-head"><span>点按输入城市</span><button type="button" id="osk-close" aria-label="收起键盘">×</button></div>',
    '<div class="osk-cities" id="osk-suggest"></div>',
    '<div class="osk-mode"><button type="button" id="osk-mode-toggle" aria-pressed="false">拼音</button></div>',
    '<div id="osk-alpha">'+rows.map(r=>'<div class="osk-row">'+[...r].map(ch=>'<button type="button" class="osk-key" data-key="'+ch+'">'+ch+'</button>').join('')+'</div>').join('')
      +'<div class="osk-row"><button type="button" class="osk-key osk-wide" data-key=" ">空格</button><button type="button" class="osk-key" data-key="back">删除</button></div></div>',
    '<div id="osk-hanzi" class="city-list" hidden>'+hanzi.split('').map(ch=>'<div role="button" tabindex="0" class="city-item" data-key="'+ch+'">'+ch+'</div>').join('')+'</div>'].join('');
  document.body.append(host);
  const input=()=>document.querySelector('#city-input');
  const put=(text)=>{const el=input();if(!el)return;el.focus();const s=el.selectionStart??el.value.length,e=el.selectionEnd??s;el.setRangeText(text,s,e,'end');el.dispatchEvent(new Event('input',{bubbles:true}));};
  // Pinyin -> Chinese candidates, like a phone IME: type hangzhou, tap 杭州.
  let suggestTimer=0,suggestSeq=0;
  const PINYIN_ZH={"shijiazhuangshi":["石家庄市"],"shijiazhuang":["石家庄市"],"tangshanshi":["唐山市"],"tangshan":["唐山市"],"qinhuangdaoshi":["秦皇岛市"],"qinhuangdao":["秦皇岛市"],"handanshi":["邯郸市"],"handan":["邯郸市"],"xingtaishi":["邢台市"],"xingtai":["邢台市"],"baodingshi":["保定市"],"baoding":["保定市"],"zhangjiakoushi":["张家口市"],"zhangjiakou":["张家口市"],"chengdeshi":["承德市"],"chengde":["承德市","承德县"],"cangzhoushi":["沧州市"],"cangzhou":["沧州市"],"langfangshi":["廊坊市"],"langfang":["廊坊市"],"hengshuishi":["衡水市"],"hengshui":["衡水市"],"taiyuanshi":["太原市"],"taiyuan":["太原市"],"datongshi":["大同市"],"datong":["大同市","大同区","大通区"],"yangquanshi":["阳泉市"],"yangquan":["阳泉市"],"changzhishi":["长治市"],"changzhi":["长治市"],"jinchengshi":["晋城市"],"jincheng":["晋城市"],"shuozhoushi":["朔州市"],"shuozhou":["朔州市"],"jinzhongshi":["晋中市"],"jinzhong":["晋中市"],"yunchengshi":["运城市"],"yuncheng":["运城市","郓城县","云城区"],"xinzhoushi":["忻州市"],"xinzhou":["忻州市","信州区","新洲区"],"linfenshi":["临汾市"],"linfen":["临汾市"],"huhehaoteshi":["呼和浩特市"],"huhehaote":["呼和浩特市"],"baotoushi":["包头市"],"baotou":["包头市"],"wuhaishi":["乌海市"],"wuhai":["乌海市"],"chifengshi":["赤峰市"],"chifeng":["赤峰市"],"tongliaoshi":["通辽市"],"tongliao":["通辽市"],"eerduosishi":["鄂尔多斯市"],"eerduosi":["鄂尔多斯市"],"hulunbeiershi":["呼伦贝尔市"],"hulunbeier":["呼伦贝尔市"],"bayannaoershi":["巴彦淖尔市"],"bayannaoer":["巴彦淖尔市"],"wulanchabushi":["乌兰察布市"],"wulanchabu":["乌兰察布市"],"xinganmeng":["兴安盟"],"xingan":["兴安盟","兴安区","新干县","兴安县"],"xilinguolemeng":["锡林郭勒盟"],"xilinguole":["锡林郭勒盟"],"alashanmeng":["阿拉善盟"],"alashan":["阿拉善盟"],"shenyangshi":["沈阳市"],"shenyang":["沈阳市"],"dalianshi":["大连市"],"dalian":["大连市"],"anshanshi":["鞍山市"],"anshan":["鞍山市"],"fushunshi":["抚顺市"],"fushun":["抚顺市","抚顺县","富顺县"],"benxishi":["本溪市"],"benxi":["本溪市"],"dandongshi":["丹东市"],"dandong":["丹东市"],"jinzhoushi":["锦州市","晋州市"],"jinzhou":["锦州市","晋州市","金州区"],"yingkoushi":["营口市"],"yingkou":["营口市"],"fuxinshi":["阜新市"],"fuxin":["阜新市"],"liaoyangshi":["辽阳市"],"liaoyang":["辽阳市","辽阳县"],"panjinshi":["盘锦市"],"panjin":["盘锦市"],"tielingshi":["铁岭市"],"tieling":["铁岭市","铁岭县"],"chaoyangshi":["朝阳市"],"chaoyang":["朝阳市","朝阳区","朝阳县","潮阳区"],"huludaoshi":["葫芦岛市"],"huludao":["葫芦岛市"],"changchunshi":["长春市"],"changchun":["长春市"],"jilinshi":["吉林市"],"jilin":["吉林市"],"sipingshi":["四平市"],"siping":["四平市"],"liaoyuanshi":["辽源市"],"liaoyuan":["辽源市"],"tonghuashi":["通化市"],"tonghua":["通化市","通化县"],"baishanshi":["白山市"],"baishan":["白山市"],"songyuanshi":["松原市"],"songyuan":["松原市"],"baichengshi":["白城市"],"baicheng":["白城市","拜城县"],"yanbianchaoxianzuzizhizhou":["延边朝鲜族自治州"],"haerbinshi":["哈尔滨市"],"haerbin":["哈尔滨市"],"qiqihaershi":["齐齐哈尔市"],"qiqihaer":["齐齐哈尔市"],"jixishi":["鸡西市"],"jixi":["鸡西市","绩溪县"],"hegangshi":["鹤岗市"],"hegang":["鹤岗市"],"shuangyashanshi":["双鸭山市"],"shuangyashan":["双鸭山市"],"daqingshi":["大庆市"],"daqing":["大庆市"],"yichunshi":["伊春市","宜春市"],"yichun":["伊春市","宜春市"],"jiamusishi":["佳木斯市"],"jiamusi":["佳木斯市"],"qitaiheshi":["七台河市"],"qitaihe":["七台河市"],"mudanjiangshi":["牡丹江市"],"mudanjiang":["牡丹江市"],"heiheshi":["黑河市"],"heihe":["黑河市"],"suihuashi":["绥化市"],"suihua":["绥化市"],"daxinganlingdiqu":["大兴安岭地区"],"daxinganling":["大兴安岭地区"],"nanjingshi":["南京市"],"nanjing":["南京市","南靖县"],"wuxishi":["无锡市"],"wuxi":["无锡市","巫溪县"],"xuzhoushi":["徐州市"],"xuzhou":["徐州市","叙州区"],"changzhoushi":["常州市"],"changzhou":["常州市","长洲区"],"suzhoushi":["苏州市","宿州市"],"suzhou":["苏州市","宿州市","肃州区"],"nantongshi":["南通市"],"nantong":["南通市"],"lianyungangshi":["连云港市"],"lianyungang":["连云港市"],"huaianshi":["淮安市"],"huaian":["淮安市","怀安县","淮安区"],"yanchengshi":["盐城市"],"yancheng":["盐城市","郾城区"],"yangzhoushi":["扬州市"],"yangzhou":["扬州市"],"zhenjiangshi":["镇江市"],"zhenjiang":["镇江市","浈江区"],"taizhoushi":["泰州市","台州市"],"taizhou":["泰州市","台州市"],"suqianshi":["宿迁市"],"suqian":["宿迁市"],"hangzhoushi":["杭州市"],"hangzhou":["杭州市"],"ningboshi":["宁波市"],"ningbo":["宁波市"],"wenzhoushi":["温州市"],"wenzhou":["温州市"],"jiaxingshi":["嘉兴市"],"jiaxing":["嘉兴市"],"huzhoushi":["湖州市"],"huzhou":["湖州市"],"shaoxingshi":["绍兴市"],"shaoxing":["绍兴市"],"jinhuashi":["金华市"],"jinhua":["金华市"],"quzhoushi":["衢州市"],"quzhou":["衢州市","曲周县"],"zhoushanshi":["舟山市"],"zhoushan":["舟山市"],"lishuishi":["丽水市"],"lishui":["丽水市","溧水区"],"hefeishi":["合肥市"],"hefei":["合肥市"],"wuhushi":["芜湖市"],"wuhu":["芜湖市"],"bengbushi":["蚌埠市"],"bengbu":["蚌埠市"],"huainanshi":["淮南市"],"huainan":["淮南市"],"maanshanshi":["马鞍山市"],"maanshan":["马鞍山市"],"huaibeishi":["淮北市"],"huaibei":["淮北市"],"tonglingshi":["铜陵市"],"tongling":["铜陵市"],"anqingshi":["安庆市"],"anqing":["安庆市"],"huangshanshi":["黄山市"],"huangshan":["黄山市","黄山区"],"chuzhoushi":["滁州市"],"chuzhou":["滁州市"],"fuyangshi":["阜阳市"],"fuyang":["阜阳市","富阳区"],"luanshi":["六安市"],"luan":["六安市"],"bozhoushi":["亳州市"],"bozhou":["亳州市","播州区"],"chizhoushi":["池州市"],"chizhou":["池州市"],"xuanchengshi":["宣城市"],"xuancheng":["宣城市"],"fuzhoushi":["福州市","抚州市"],"fuzhou":["福州市","抚州市"],"xiamenshi":["厦门市"],"xiamen":["厦门市"],"putianshi":["莆田市"],"putian":["莆田市"],"sanmingshi":["三明市"],"sanming":["三明市"],"quanzhoushi":["泉州市"],"quanzhou":["泉州市","全州县"],"zhangzhoushi":["漳州市"],"zhangzhou":["漳州市"],"nanpingshi":["南平市"],"nanping":["南平市"],"longyanshi":["龙岩市"],"longyan":["龙岩市"],"ningdeshi":["宁德市"],"ningde":["宁德市"],"nanchangshi":["南昌市"],"nanchang":["南昌市","南昌县"],"jingdezhenshi":["景德镇市"],"jingdezhen":["景德镇市"],"pingxiangshi":["萍乡市","凭祥市"],"pingxiang":["萍乡市","平乡县","凭祥市"],"jiujiangshi":["九江市"],"jiujiang":["九江市","鸠江区"],"xinyushi":["新余市"],"xinyu":["新余市"],"yingtanshi":["鹰潭市"],"yingtan":["鹰潭市"],"ganzhoushi":["赣州市"],"ganzhou":["赣州市","甘州区"],"jianshi":["吉安市","集安市","建始县"],"jian":["吉安市","集安市","吉安县"],"shangraoshi":["上饶市"],"shangrao":["上饶市"],"jinanshi":["济南市"],"jinan":["济南市","金安区","晋安区"],"qingdaoshi":["青岛市"],"qingdao":["青岛市"],"ziboshi":["淄博市"],"zibo":["淄博市"],"zaozhuangshi":["枣庄市"],"zaozhuang":["枣庄市"],"dongyingshi":["东营市"],"dongying":["东营市","东营区"],"yantaishi":["烟台市"],"yantai":["烟台市"],"weifangshi":["潍坊市"],"weifang":["潍坊市"],"jiningshi":["济宁市"],"jining":["济宁市","集宁区"],"taianshi":["泰安市"],"taian":["泰安市","台安县"],"weihaishi":["威海市"],"weihai":["威海市"],"rizhaoshi":["日照市"],"rizhao":["日照市"],"linyishi":["临沂市"],"linyi":["临沂市","临猗县","临邑县"],"dezhoushi":["德州市"],"dezhou":["德州市"],"liaochengshi":["聊城市"],"liaocheng":["聊城市"],"binzhoushi":["滨州市","彬州市"],"binzhou":["滨州市","彬州市"],"hezeshi":["菏泽市"],"heze":["菏泽市"],"zhengzhoushi":["郑州市"],"zhengzhou":["郑州市"],"kaifengshi":["开封市"],"kaifeng":["开封市"],"luoyangshi":["洛阳市"],"luoyang":["洛阳市"],"pingdingshanshi":["平顶山市"],"pingdingshan":["平顶山市"],"anyangshi":["安阳市"],"anyang":["安阳市","安阳县"],"hebishi":["鹤壁市"],"hebi":["鹤壁市"],"xinxiangshi":["新乡市"],"xinxiang":["新乡市","新乡县"],"jiaozuoshi":["焦作市"],"jiaozuo":["焦作市"],"puyangshi":["濮阳市"],"puyang":["濮阳市","濮阳县"],"xuchangshi":["许昌市"],"xuchang":["许昌市"],"luoheshi":["漯河市"],"luohe":["漯河市"],"sanmenxiashi":["三门峡市"],"sanmenxia":["三门峡市"],"nanyangshi":["南阳市"],"nanyang":["南阳市"],"shangqiushi":["商丘市"],"shangqiu":["商丘市"],"xinyangshi":["信阳市"],"xinyang":["信阳市"],"zhoukoushi":["周口市"],"zhoukou":["周口市"],"zhumadianshi":["驻马店市"],"zhumadian":["驻马店市"],"shengzhixiaxianjixingzhengquhua":["省直辖县级行政区划"],"wuhanshi":["武汉市"],"wuhan":["武汉市"],"huangshishi":["黄石市"],"huangshi":["黄石市"],"shiyanshi":["十堰市"],"shiyan":["十堰市"],"yichangshi":["宜昌市"],"yichang":["宜昌市"],"xiangyangshi":["襄阳市"],"xiangyang":["襄阳市","向阳区"],"ezhoushi":["鄂州市"],"ezhou":["鄂州市"],"jingmenshi":["荆门市"],"jingmen":["荆门市"],"xiaoganshi":["孝感市"],"xiaogan":["孝感市"],"jingzhoushi":["荆州市"],"jingzhou":["荆州市","荆州区"],"huanggangshi":["黄冈市"],"huanggang":["黄冈市"],"xianningshi":["咸宁市"],"xianning":["咸宁市"],"suizhoushi":["随州市"],"suizhou":["随州市"],"enshitujiazumiaozuzizhizhou":["恩施土家族苗族自治州"],"changshashi":["长沙市"],"changsha":["长沙市","长沙县"],"zhuzhoushi":["株洲市"],"zhuzhou":["株洲市"],"xiangtanshi":["湘潭市"],"xiangtan":["湘潭市","湘潭县"],"hengyangshi":["衡阳市"],"hengyang":["衡阳市","衡阳县"],"shaoyangshi":["邵阳市"],"shaoyang":["邵阳市","邵阳县"],"yueyangshi":["岳阳市"],"yueyang":["岳阳市","岳阳县"],"changdeshi":["常德市"],"changde":["常德市"],"zhangjiajieshi":["张家界市"],"zhangjiajie":["张家界市"],"yiyangshi":["益阳市"],"yiyang":["益阳市","弋阳县","宜阳县"],"chenzhoushi":["郴州市"],"chenzhou":["郴州市"],"yongzhoushi":["永州市"],"yongzhou":["永州市"],"huaihuashi":["怀化市"],"huaihua":["怀化市"],"loudishi":["娄底市"],"loudi":["娄底市"],"xiangxitujiazumiaozuzizhizhou":["湘西土家族苗族自治州"],"guangzhoushi":["广州市"],"guangzhou":["广州市"],"shaoguanshi":["韶关市"],"shaoguan":["韶关市"],"shenzhenshi":["深圳市"],"shenzhen":["深圳市"],"zhuhaishi":["珠海市"],"zhuhai":["珠海市"],"shantoushi":["汕头市"],"shantou":["汕头市"],"foshanshi":["佛山市"],"foshan":["佛山市"],"jiangmenshi":["江门市"],"jiangmen":["江门市"],"zhanjiangshi":["湛江市"],"zhanjiang":["湛江市"],"maomingshi":["茂名市"],"maoming":["茂名市"],"zhaoqingshi":["肇庆市"],"zhaoqing":["肇庆市"],"huizhoushi":["惠州市"],"huizhou":["惠州市","徽州区"],"meizhoushi":["梅州市"],"meizhou":["梅州市"],"shanweishi":["汕尾市"],"shanwei":["汕尾市"],"heyuanshi":["河源市"],"heyuan":["河源市"],"yangjiangshi":["阳江市"],"yangjiang":["阳江市"],"qingyuanshi":["清远市"],"qingyuan":["清远市","清苑区","庆元县","青原区"],"dongguanshi":["东莞市"],"dongguan":["东莞市"],"zhongshanshi":["中山市"],"zhongshan":["中山市","中山区","钟山县","钟山区"],"chaozhoushi":["潮州市"],"chaozhou":["潮州市"],"jieyangshi":["揭阳市"],"jieyang":["揭阳市"],"yunfushi":["云浮市"],"yunfu":["云浮市"],"nanningshi":["南宁市"],"nanning":["南宁市"],"liuzhoushi":["柳州市"],"liuzhou":["柳州市"],"guilinshi":["桂林市"],"guilin":["桂林市"],"wuzhoushi":["梧州市"],"wuzhou":["梧州市"],"beihaishi":["北海市"],"beihai":["北海市"],"fangchenggangshi":["防城港市"],"fangchenggang":["防城港市"],"qinzhoushi":["钦州市"],"qinzhou":["钦州市","秦州区"],"guigangshi":["贵港市"],"guigang":["贵港市"],"yulinshi":["玉林市","榆林市"],"yulin":["玉林市","榆林市"],"baiseshi":["百色市"],"baise":["百色市"],"hezhoushi":["贺州市"],"hezhou":["贺州市"],"hechishi":["河池市"],"hechi":["河池市"],"laibinshi":["来宾市"],"laibin":["来宾市"],"chongzuoshi":["崇左市"],"chongzuo":["崇左市"],"haikoushi":["海口市"],"haikou":["海口市"],"sanyashi":["三亚市"],"sanya":["三亚市"],"sanshashi":["三沙市"],"sansha":["三沙市"],"danzhoushi":["儋州市"],"danzhou":["儋州市"],"chengdushi":["成都市"],"chengdu":["成都市"],"zigongshi":["自贡市"],"zigong":["自贡市"],"panzhihuashi":["攀枝花市"],"panzhihua":["攀枝花市"],"luzhoushi":["泸州市"],"luzhou":["泸州市","潞州区"],"deyangshi":["德阳市"],"deyang":["德阳市"],"mianyangshi":["绵阳市"],"mianyang":["绵阳市"],"guangyuanshi":["广元市"],"guangyuan":["广元市"],"suiningshi":["遂宁市"],"suining":["遂宁市","睢宁县","绥宁县"],"neijiangshi":["内江市"],"neijiang":["内江市"],"leshanshi":["乐山市"],"leshan":["乐山市"],"nanchongshi":["南充市"],"nanchong":["南充市"],"meishanshi":["眉山市"],"meishan":["眉山市"],"yibinshi":["宜宾市"],"yibin":["宜宾市"],"guanganshi":["广安市"],"guangan":["广安市","广安区"],"dazhoushi":["达州市"],"dazhou":["达州市"],"yaanshi":["雅安市"],"yaan":["雅安市"],"bazhongshi":["巴中市"],"bazhong":["巴中市"],"ziyangshi":["资阳市"],"ziyang":["资阳市","资阳区","紫阳县"],"abazangzuqiangzuzizhizhou":["阿坝藏族羌族自治州"],"ganzizangzuzizhizhou":["甘孜藏族自治州"],"liangshanyizuzizhizhou":["凉山彝族自治州"],"guiyangshi":["贵阳市"],"guiyang":["贵阳市","桂阳县"],"liupanshuishi":["六盘水市"],"liupanshui":["六盘水市"],"zunyishi":["遵义市"],"zunyi":["遵义市"],"anshunshi":["安顺市"],"anshun":["安顺市"],"bijieshi":["毕节市"],"bijie":["毕节市"],"tongrenshi":["铜仁市","同仁市"],"tongren":["铜仁市","同仁市"],"qianxinanbuyizumiaozuzizhizhou":["黔西南布依族苗族自治州"],"qiandongnanmiaozudongzuzizhizhou":["黔东南苗族侗族自治州"],"qiannanbuyizumiaozuzizhizhou":["黔南布依族苗族自治州"],"kunmingshi":["昆明市"],"kunming":["昆明市"],"qujingshi":["曲靖市"],"qujing":["曲靖市"],"yuxishi":["玉溪市"],"yuxi":["玉溪市"],"baoshanshi":["保山市"],"baoshan":["保山市","宝山区"],"zhaotongshi":["昭通市"],"zhaotong":["昭通市"],"lijiangshi":["丽江市"],"lijiang":["丽江市"],"puershi":["普洱市"],"puer":["普洱市"],"lincangshi":["临沧市"],"lincang":["临沧市"],"chuxiongyizuzizhizhou":["楚雄彝族自治州"],"honghehanizuyizuzizhizhou":["红河哈尼族彝族自治州"],"wenshanzhuangzumiaozuzizhizhou":["文山壮族苗族自治州"],"xishuangbannadaizuzizhizhou":["西双版纳傣族自治州"],"dalibaizuzizhizhou":["大理白族自治州"],"dehongdaizujingpozuzizhizhou":["德宏傣族景颇族自治州"],"nujianglisuzuzizhizhou":["怒江傈僳族自治州"],"diqingzangzuzizhizhou":["迪庆藏族自治州"],"lasashi":["拉萨市"],"lasa":["拉萨市"],"rikazeshi":["日喀则市"],"rikaze":["日喀则市"],"changdushi":["昌都市"],"changdou":["昌都市"],"linzhishi":["林芝市"],"linzhi":["林芝市"],"shannanshi":["山南市"],"shannan":["山南市"],"naqushi":["那曲市"],"naqu":["那曲市"],"alidiqu":["阿里地区"],"ali":["阿里地区"],"xianshi":["西安市"],"xian":["西安市","献县","西安区"],"tongchuanshi":["铜川市"],"tongchuan":["铜川市","通川区"],"baojishi":["宝鸡市"],"baoji":["宝鸡市"],"xianyangshi":["咸阳市"],"xianyang":["咸阳市"],"weinanshi":["渭南市"],"weinan":["渭南市"],"yananshi":["延安市"],"yanan":["延安市"],"hanzhongshi":["汉中市"],"hanzhong":["汉中市"],"ankangshi":["安康市"],"ankang":["安康市"],"shangluoshi":["商洛市"],"shangluo":["商洛市"],"lanzhoushi":["兰州市"],"lanzhou":["兰州市"],"jiayuguanshi":["嘉峪关市"],"jiayuguan":["嘉峪关市"],"jinchangshi":["金昌市"],"jinchang":["金昌市"],"baiyinshi":["白银市"],"baiyin":["白银市","白银区"],"tianshuishi":["天水市"],"tianshui":["天水市"],"wuweishi":["武威市","无为市"],"wuwei":["武威市","无为市"],"zhangyeshi":["张掖市"],"zhangye":["张掖市"],"pingliangshi":["平凉市"],"pingliang":["平凉市"],"jiuquanshi":["酒泉市"],"jiuquan":["酒泉市"],"qingyangshi":["庆阳市"],"qingyang":["庆阳市","青阳县","青羊区"],"dingxishi":["定西市"],"dingxi":["定西市"],"longnanshi":["陇南市","龙南市"],"longnan":["陇南市","龙南市"],"linxiahuizuzizhizhou":["临夏回族自治州"],"gannanzangzuzizhizhou":["甘南藏族自治州"],"xiningshi":["西宁市"],"xining":["西宁市"],"haidongshi":["海东市"],"haidong":["海东市"],"haibeizangzuzizhizhou":["海北藏族自治州"],"huangnanzangzuzizhizhou":["黄南藏族自治州"],"hainanzangzuzizhizhou":["海南藏族自治州"],"guoluozangzuzizhizhou":["果洛藏族自治州"],"yushuzangzuzizhizhou":["玉树藏族自治州"],"haiximengguzuzangzuzizhizhou":["海西蒙古族藏族自治州"],"yinchuanshi":["银川市"],"yinchuan":["银川市"],"shizuishanshi":["石嘴山市"],"shizuishan":["石嘴山市"],"wuzhongshi":["吴忠市"],"wuzhong":["吴忠市","吴中区"],"guyuanshi":["固原市"],"guyuan":["固原市","沽源县"],"zhongweishi":["中卫市"],"zhongwei":["中卫市"],"wulumuqishi":["乌鲁木齐市"],"wulumuqi":["乌鲁木齐市","乌鲁木齐县"],"kelamayishi":["克拉玛依市"],"kelamayi":["克拉玛依市","克拉玛依区"],"tulufanshi":["吐鲁番市"],"tulufan":["吐鲁番市"],"hamishi":["哈密市"],"hami":["哈密市"],"changjihuizuzizhizhou":["昌吉回族自治州"],"boertalamengguzizhizhou":["博尔塔拉蒙古自治州"],"bayinguolengmengguzizhizhou":["巴音郭楞蒙古自治州"],"akesudiqu":["阿克苏地区"],"akesu":["阿克苏地区","阿克苏市"],"kezilesukeerkezizizhizhou":["克孜勒苏柯尔克孜自治州"],"kashendiqu":["喀什地区"],"kashen":["喀什地区","喀什市"],"hetiandiqu":["和田地区"],"hetian":["和田地区","和田市","和田县"],"yilihasakezizhizhou":["伊犁哈萨克自治州"],"tachengdiqu":["塔城地区"],"tacheng":["塔城地区","塔城市"],"aletaidiqu":["阿勒泰地区"],"aletai":["阿勒泰地区","阿勒泰市"],"zizhiquzhixiaxianjixingzhengquhua":["自治区直辖县级行政区划"],"dongchengqu":["东城区"],"dongcheng":["东城区"],"xichengqu":["西城区"],"xicheng":["西城区"],"chaoyangqu":["朝阳区","潮阳区"],"fengtaiqu":["丰台区"],"fengtai":["丰台区","凤台县"],"shijingshanqu":["石景山区"],"shijingshan":["石景山区"],"haidianqu":["海淀区"],"haidian":["海淀区"],"mentougouqu":["门头沟区"],"mentougou":["门头沟区"],"fangshanqu":["房山区"],"fangshan":["房山区","方山县"],"tongzhouqu":["通州区"],"tongzhou":["通州区"],"shunyiqu":["顺义区"],"shunyi":["顺义区"],"changpingqu":["昌平区"],"changping":["昌平区"],"daxingqu":["大兴区"],"daxing":["大兴区"],"huairouqu":["怀柔区"],"huairou":["怀柔区"],"pingguqu":["平谷区"],"pinggu":["平谷区"],"miyunqu":["密云区"],"miyun":["密云区"],"yanqingqu":["延庆区"],"yanqing":["延庆区"],"hepingqu":["和平区"],"heping":["和平区","和平县"],"hedongqu":["河东区"],"hedong":["河东区"],"hexiqu":["河西区"],"hexi":["河西区"],"nankaiqu":["南开区"],"nankai":["南开区"],"hebeiqu":["河北区"],"hebei":["河北区"],"hongqiaoqu":["红桥区"],"hongqiao":["红桥区"],"dongliqu":["东丽区"],"dongli":["东丽区"],"xiqingqu":["西青区"],"xiqing":["西青区"],"jinnanqu":["津南区"],"jinnan":["津南区"],"beichenqu":["北辰区"],"beichen":["北辰区"],"wuqingqu":["武清区"],"wuqing":["武清区"],"baodiqu":["宝坻区"],"baodi":["宝坻区"],"binhaixinqu":["滨海新区"],"binhaixin":["滨海新区"],"ninghequ":["宁河区"],"ninghe":["宁河区"],"jinghaiqu":["静海区"],"jinghai":["静海区"],"jizhouqu":["蓟州区","冀州区","吉州区"],"jizhou":["蓟州区","冀州区","吉州区"],"changanqu":["长安区"],"changan":["长安区"],"qiaoxiqu":["桥西区"],"qiaoxi":["桥西区"],"xinhuaqu":["新华区"],"xinhua":["新华区","新化县"],"jingxingkuangqu":["井陉矿区"],"jingxingkuang":["井陉矿区"],"yuhuaqu":["裕华区","雨花区"],"yuhua":["裕华区","雨花区"],"gaochengqu":["藁城区"],"gaocheng":["藁城区"],"luquanqu":["鹿泉区"],"luquan":["鹿泉区"],"luanchengqu":["栾城区"],"luancheng":["栾城区"],"jingxingxian":["井陉县"],"jingxing":["井陉县"],"zhengdingxian":["正定县"],"zhengding":["正定县"],"xingtangxian":["行唐县"],"xingtang":["行唐县"],"lingshouxian":["灵寿县"],"lingshou":["灵寿县"],"gaoyixian":["高邑县"],"gaoyi":["高邑县"],"shenzexian":["深泽县"],"shenze":["深泽县"],"zanhuangxian":["赞皇县"],"zanhuang":["赞皇县"],"wujixian":["无极县"],"wuji":["无极县"],"pingshanxian":["平山县","屏山县"],"pingshan":["平山县","平山区","坪山区","屏山县"],"yuanshixian":["元氏县"],"yuanshi":["元氏县"],"zhaoxian":["赵县"],"zhao":["赵县"],"shijiazhuanggaoxinjishuchanyekaifaqu":["石家庄高新技术产业开发区"],"shijiazhuanggaoxinjishuchanyekaifa":["石家庄高新技术产业开发区"],"shijiazhuangxunhuanhuagongyuanqu":["石家庄循环化工园区"],"shijiazhuangxunhuanhuagongyuan":["石家庄循环化工园区"],"xinjishi":["辛集市"],"xinji":["辛集市"],"xinleshi":["新乐市"],"xinle":["新乐市"],"lunanqu":["路南区"],"lunan":["路南区"],"lubeiqu":["路北区"],"lubei":["路北区"],"guyequ":["古冶区"],"guye":["古冶区"],"kaipingqu":["开平区"],"kaiping":["开平区","开平市"],"fengnanqu":["丰南区"],"fengnan":["丰南区"],"fengrunqu":["丰润区"],"fengrun":["丰润区"],"caofeidianqu":["曹妃甸区"],"caofeidian":["曹妃甸区"],"luannanxian":["滦南县"],"luannan":["滦南县"],"letingxian":["乐亭县"],"leting":["乐亭县"],"qianxixian":["迁西县"],"qianxi":["迁西县","黔西市"],"yutianxian":["玉田县","于田县"],"yutian":["玉田县","于田县"],"hebeitangshanlutaijingjikaifaqu":["河北唐山芦台经济开发区"],"hebeitangshanlutaijingjikaifa":["河北唐山芦台经济开发区"],"tangshanshihanguguanliqu":["唐山市汉沽管理区"],"tangshanshihanguguanli":["唐山市汉沽管理区"],"tangshangaoxinjishuchanyekaifaqu":["唐山高新技术产业开发区"],"tangshangaoxinjishuchanyekaifa":["唐山高新技术产业开发区"],"hebeitangshanhaigangjingjikaifaqu":["河北唐山海港经济开发区"],"hebeitangshanhaigangjingjikaifa":["河北唐山海港经济开发区"],"zunhuashi":["遵化市"],"zunhua":["遵化市"],"qiananshi":["迁安市"],"qianan":["迁安市","乾安县"],"luanzhoushi":["滦州市"],"luanzhou":["滦州市"],"haigangqu":["海港区"],"haigang":["海港区"],"shanhaiguanqu":["山海关区"],"shanhaiguan":["山海关区"],"beidaihequ":["北戴河区"],"beidaihe":["北戴河区"],"funingqu":["抚宁区"],"funing":["抚宁区","阜宁县","富宁县"],"qinglongmanzuzizhixian":["青龙满族自治县"],"qinglongmanzuzizhi":["青龙满族自治县"],"changlixian":["昌黎县"],"changli":["昌黎县"],"lulongxian":["卢龙县"],"lulong":["卢龙县"],"qinhuangdaoshijingjijishukaifaqu":["秦皇岛市经济技术开发区"],"qinhuangdaoshijingjijishukaifa":["秦皇岛市经济技术开发区"],"beidaihexinqu":["北戴河新区"],"beidaihexin":["北戴河新区"],"hanshanqu":["邯山区"],"hanshan":["邯山区","含山县"],"congtaiqu":["丛台区"],"congtai":["丛台区"],"fuxingqu":["复兴区"],"fuxing":["复兴区"],"fengfengkuangqu":["峰峰矿区"],"fengfengkuang":["峰峰矿区"],"feixiangqu":["肥乡区"],"feixiang":["肥乡区"],"yongnianqu":["永年区"],"yongnian":["永年区"],"linzhangxian":["临漳县"],"linzhang":["临漳县"],"chenganxian":["成安县"],"chengan":["成安县"],"damingxian":["大名县"],"daming":["大名县"],"shexian":["涉县"],"she":["涉县"],"cixian":["磁县"],"ci":["磁县"],"qiuxian":["邱县"],"qiu":["邱县"],"jizexian":["鸡泽县"],"jize":["鸡泽县"],"guangpingxian":["广平县"],"guangping":["广平县"],"guantaoxian":["馆陶县"],"guantao":["馆陶县"],"weixian":["魏县","威县","蔚县"],"wei":["魏县","威县","蔚县"],"quzhouxian":["曲周县"],"handanjingjijishukaifaqu":["邯郸经济技术开发区"],"handanjingjijishukaifa":["邯郸经济技术开发区"],"handanjinanxinqu":["邯郸冀南新区"],"handanjinanxin":["邯郸冀南新区"],"wuanshi":["武安市"],"wuan":["武安市"],"xiangdouqu":["襄都区"],"xiangdou":["襄都区"],"xindouqu":["信都区","新都区"],"xindou":["信都区","新都区"],"renzequ":["任泽区"],"renze":["任泽区"],"nanhequ":["南和区"],"nanhe":["南和区"],"linchengxian":["临城县"],"lincheng":["临城县"],"neiqiuxian":["内丘县"],"neiqiu":["内丘县"],"baixiangxian":["柏乡县"],"baixiang":["柏乡县"],"longyaoxian":["隆尧县"],"longyao":["隆尧县"],"ningjinxian":["宁晋县","宁津县"],"ningjin":["宁晋县","宁津县"],"juluxian":["巨鹿县"],"julu":["巨鹿县"],"xinhexian":["新河县","新和县"],"xinhe":["新河县","新和县"],"guangzongxian":["广宗县"],"guangzong":["广宗县"],"pingxiangxian":["平乡县"],"qinghexian":["清河县","青河县"],"qinghe":["清河县","清河区","青河县"],"linxixian":["临西县","林西县"],"linxi":["临西县","林西县"],"hebeixingtaijingjikaifaqu":["河北邢台经济开发区"],"hebeixingtaijingjikaifa":["河北邢台经济开发区"],"nangongshi":["南宫市"],"nangong":["南宫市"],"shaheshi":["沙河市"],"shahe":["沙河市"],"jingxiuqu":["竞秀区"],"jingxiu":["竞秀区"],"lianchiqu":["莲池区"],"lianchi":["莲池区"],"manchengqu":["满城区"],"mancheng":["满城区"],"qingyuanqu":["清苑区","青原区"],"xushuiqu":["徐水区"],"xushui":["徐水区"],"laishuixian":["涞水县"],"laishui":["涞水县"],"fupingxian":["阜平县","富平县"],"fuping":["阜平县","富平县"],"dingxingxian":["定兴县"],"dingxing":["定兴县"],"tangxian":["唐县"],"tang":["唐县"],"gaoyangxian":["高阳县"],"gaoyang":["高阳县"],"rongchengxian":["容城县"],"rongcheng":["容城县","荣成市","榕城区"],"laiyuanxian":["涞源县"],"laiyuan":["涞源县"],"wangdouxian":["望都县"],"wangdou":["望都县"],"anxinxian":["安新县"],"anxin":["安新县"],"yixian":["易县","义县","黟县"],"yi":["易县","义县","黟县"],"quyangxian":["曲阳县"],"quyang":["曲阳县"],"lixian":["蠡县","澧县","理县","礼县"],"li":["蠡县","澧县","理县","礼县"],"shunpingxian":["顺平县"],"shunping":["顺平县"],"boyexian":["博野县"],"boye":["博野县"],"xiongxian":["雄县"],"xiong":["雄县"],"baodinggaoxinjishuchanyekaifaqu":["保定高新技术产业开发区"],"baodinggaoxinjishuchanyekaifa":["保定高新技术产业开发区"],"baodingbaigouxincheng":["保定白沟新城"],"zhuozhoushi":["涿州市"],"zhuozhou":["涿州市"],"dingzhoushi":["定州市"],"dingzhou":["定州市"],"anguoshi":["安国市"],"anguo":["安国市"],"gaobeidianshi":["高碑店市"],"gaobeidian":["高碑店市"],"qiaodongqu":["桥东区"],"qiaodong":["桥东区"],"xuanhuaqu":["宣化区"],"xuanhua":["宣化区"],"xiahuayuanqu":["下花园区"],"xiahuayuan":["下花园区"],"wanquanqu":["万全区"],"wanquan":["万全区"],"chongliqu":["崇礼区"],"chongli":["崇礼区"],"zhangbeixian":["张北县"],"zhangbei":["张北县"],"kangbaoxian":["康保县"],"kangbao":["康保县"],"guyuanxian":["沽源县"],"shangyixian":["尚义县"],"shangyi":["尚义县"],"yangyuanxian":["阳原县"],"yangyuan":["阳原县"],"huaianxian":["怀安县"],"huailaixian":["怀来县"],"huailai":["怀来县"],"zhuoluxian":["涿鹿县"],"zhuolu":["涿鹿县"],"chichengxian":["赤城县"],"chicheng":["赤城县"],"zhangjiakoujingjikaifaqu":["张家口经济开发区"],"zhangjiakoujingjikaifa":["张家口经济开发区"],"zhangjiakoushichabeiguanliqu":["张家口市察北管理区"],"zhangjiakoushichabeiguanli":["张家口市察北管理区"],"zhangjiakoushisaibeiguanliqu":["张家口市塞北管理区"],"zhangjiakoushisaibeiguanli":["张家口市塞北管理区"],"shuangqiaoqu":["双桥区"],"shuangqiao":["双桥区"],"shuangluanqu":["双滦区"],"shuangluan":["双滦区"],"yingshouyingzikuangqu":["鹰手营子矿区"],"yingshouyingzikuang":["鹰手营子矿区"],"chengdexian":["承德县"],"xinglongxian":["兴隆县"],"xinglong":["兴隆县"],"luanpingxian":["滦平县"],"luanping":["滦平县"],"longhuaxian":["隆化县"],"longhua":["隆化县","龙华区"],"fengningmanzuzizhixian":["丰宁满族自治县"],"fengningmanzuzizhi":["丰宁满族自治县"],"kuanchengmanzuzizhixian":["宽城满族自治县"],"kuanchengmanzuzizhi":["宽城满族自治县"],"weichangmanzumengguzuzizhixian":["围场满族蒙古族自治县"],"weichangmanzumengguzuzizhi":["围场满族蒙古族自治县"],"chengdegaoxinjishuchanyekaifaqu":["承德高新技术产业开发区"],"chengdegaoxinjishuchanyekaifa":["承德高新技术产业开发区"],"pingquanshi":["平泉市"],"pingquan":["平泉市"],"yunhequ":["运河区"],"yunhe":["运河区","云和县"],"cangxian":["沧县"],"cang":["沧县"],"qingxian":["青县"],"qing":["青县"],"dongguangxian":["东光县"],"dongguang":["东光县"],"haixingxian":["海兴县"],"haixing":["海兴县"],"yanshanxian":["盐山县","铅山县","砚山县"],"yanshan":["盐山县","铅山县","雁山区","砚山县"],"suningxian":["肃宁县"],"suning":["肃宁县"],"nanpixian":["南皮县"],"nanpi":["南皮县"],"wuqiaoxian":["吴桥县"],"wuqiao":["吴桥县"],"xianxian":["献县"],"mengcunhuizuzizhixian":["孟村回族自治县"],"mengcunhuizuzizhi":["孟村回族自治县"],"hebeicangzhoujingjikaifaqu":["河北沧州经济开发区"],"hebeicangzhoujingjikaifa":["河北沧州经济开发区"],"cangzhougaoxinjishuchanyekaifaqu":["沧州高新技术产业开发区"],"cangzhougaoxinjishuchanyekaifa":["沧州高新技术产业开发区"],"cangzhoubohaixinqu":["沧州渤海新区"],"cangzhoubohaixin":["沧州渤海新区"],"botoushi":["泊头市"],"botou":["泊头市"],"renqiushi":["任丘市"],"renqiu":["任丘市"],"huanghuashi":["黄骅市"],"huanghua":["黄骅市"],"hejianshi":["河间市"],"hejian":["河间市"],"anciqu":["安次区"],"anci":["安次区"],"guangyangqu":["广阳区"],"guangyang":["广阳区"],"guanxian":["固安县","冠县"],"guan":["固安县","冠县"],"yongqingxian":["永清县"],"yongqing":["永清县"],"xianghexian":["香河县"],"xianghe":["香河县"],"daichengxian":["大城县"],"daicheng":["大城县"],"wenanxian":["文安县"],"wenan":["文安县"],"dachanghuizuzizhixian":["大厂回族自治县"],"dachanghuizuzizhi":["大厂回族自治县"],"langfangjingjijishukaifaqu":["廊坊经济技术开发区"],"langfangjingjijishukaifa":["廊坊经济技术开发区"],"bazhoushi":["霸州市"],"bazhou":["霸州市","巴州区"],"sanheshi":["三河市"],"sanhe":["三河市"],"taochengqu":["桃城区"],"taocheng":["桃城区"],"zaoqiangxian":["枣强县"],"zaoqiang":["枣强县"],"wuyixian":["武邑县","武义县"],"wuyi":["武邑县","武义县"],"wuqiangxian":["武强县"],"wuqiang":["武强县"],"raoyangxian":["饶阳县"],"raoyang":["饶阳县"],"anpingxian":["安平县"],"anping":["安平县"],"guchengxian":["故城县","谷城县"],"gucheng":["故城县","谷城县","古城区"],"jingxian":["景县","泾县"],"jing":["景县","泾县"],"fuchengxian":["阜城县"],"fucheng":["阜城县","涪城区"],"hebeihengshuigaoxinjishuchanyekaifaqu":["河北衡水高新技术产业开发区"],"hebeihengshuigaoxinjishuchanyekaifa":["河北衡水高新技术产业开发区"],"hengshuibinhuxinqu":["衡水滨湖新区"],"hengshuibinhuxin":["衡水滨湖新区"],"shenzhoushi":["深州市"],"shenzhou":["深州市"],"xiaodianqu":["小店区"],"xiaodian":["小店区"],"yingzequ":["迎泽区"],"yingze":["迎泽区"],"xinghualingqu":["杏花岭区"],"xinghualing":["杏花岭区"],"jiancaopingqu":["尖草坪区"],"jiancaoping":["尖草坪区"],"wanbolinqu":["万柏林区"],"wanbolin":["万柏林区"],"jinyuanqu":["晋源区"],"jinyuan":["晋源区"],"qingxuxian":["清徐县"],"qingxu":["清徐县"],"yangquxian":["阳曲县"],"yangqu":["阳曲县"],"loufanxian":["娄烦县"],"loufan":["娄烦县"],"shanxizhuanxingzonghegaigeshifanqu":["山西转型综合改革示范区"],"shanxizhuanxingzonghegaigeshifan":["山西转型综合改革示范区"],"gujiaoshi":["古交市"],"gujiao":["古交市"],"xinrongqu":["新荣区"],"xinrong":["新荣区"],"pingchengqu":["平城区"],"pingcheng":["平城区"],"yungangqu":["云冈区"],"yungang":["云冈区"],"yunzhouqu":["云州区"],"yunzhou":["云州区"],"yanggaoxian":["阳高县"],"yanggao":["阳高县"],"tianzhenxian":["天镇县"],"tianzhen":["天镇县"],"guanglingxian":["广灵县"],"guangling":["广灵县","广陵区"],"lingqiuxian":["灵丘县"],"lingqiu":["灵丘县"],"hunyuanxian":["浑源县"],"hunyuan":["浑源县"],"zuoyunxian":["左云县"],"zuoyun":["左云县"],"shanxidatongjingjikaifaqu":["山西大同经济开发区"],"shanxidatongjingjikaifa":["山西大同经济开发区"],"chengqu":["城区"],"cheng":["城区","成县"],"kuangqu":["矿区"],"kuang":["矿区"],"jiaoqu":["郊区"],"jiao":["郊区"],"pingdingxian":["平定县"],"pingding":["平定县"],"yuxian":["盂县"],"yu":["盂县"],"luzhouqu":["潞州区"],"shangdangqu":["上党区"],"shangdang":["上党区"],"tunliuqu":["屯留区"],"tunliu":["屯留区"],"luchengqu":["潞城区","鹿城区"],"lucheng":["潞城区","鹿城区"],"xiangyuanxian":["襄垣县"],"xiangyuan":["襄垣县"],"pingshunxian":["平顺县"],"pingshun":["平顺县"],"lichengxian":["黎城县"],"licheng":["黎城县","荔城区","鲤城区","历城区"],"huguanxian":["壶关县"],"huguan":["壶关县"],"zhangzixian":["长子县"],"zhangzi":["长子县"],"wuxiangxian":["武乡县"],"wuxiang":["武乡县"],"qinxian":["沁县"],"qin":["沁县"],"qinyuanxian":["沁源县"],"qinyuan":["沁源县"],"qinshuixian":["沁水县"],"qinshui":["沁水县"],"yangchengxian":["阳城县"],"yangcheng":["阳城县"],"lingchuanxian":["陵川县","灵川县"],"lingchuan":["陵川县","灵川县"],"zezhouxian":["泽州县"],"zezhou":["泽州县"],"gaopingshi":["高平市"],"gaoping":["高平市","高坪区"],"shuochengqu":["朔城区"],"shuocheng":["朔城区"],"pingluqu":["平鲁区"],"pinglu":["平鲁区","平陆县"],"shanyinxian":["山阴县"],"shanyin":["山阴县"],"yingxian":["应县"],"ying":["应县"],"youyuxian":["右玉县"],"youyu":["右玉县"],"shanxishuozhoujingjikaifaqu":["山西朔州经济开发区"],"shanxishuozhoujingjikaifa":["山西朔州经济开发区"],"huairenshi":["怀仁市"],"huairen":["怀仁市"],"yuciqu":["榆次区"],"yuci":["榆次区"],"taiguqu":["太谷区"],"taigu":["太谷区"],"yushexian":["榆社县"],"yushe":["榆社县"],"zuoquanxian":["左权县"],"zuoquan":["左权县"],"heshunxian":["和顺县"],"heshun":["和顺县"],"xiyangxian":["昔阳县"],"xiyang":["昔阳县"],"shouyangxian":["寿阳县"],"shouyang":["寿阳县"],"qixian":["祁县","杞县","淇县"],"qi":["祁县","杞县","淇县"],"pingyaoxian":["平遥县"],"pingyao":["平遥县"],"lingshixian":["灵石县"],"lingshi":["灵石县"],"jiexiushi":["介休市"],"jiexiu":["介休市"],"yanhuqu":["盐湖区"],"yanhu":["盐湖区"],"linyixian":["临猗县","临邑县"],"wanrongxian":["万荣县"],"wanrong":["万荣县"],"wenxixian":["闻喜县"],"wenxi":["闻喜县"],"jishanxian":["稷山县"],"jishan":["稷山县"],"xinjiangxian":["新绛县"],"xinjiang":["新绛县"],"jiangxian":["绛县"],"jiang":["绛县"],"yuanquxian":["垣曲县"],"yuanqu":["垣曲县","裕安区"],"xiaxian":["夏县"],"xia":["夏县"],"pingluxian":["平陆县"],"ruichengxian":["芮城县"],"ruicheng":["芮城县"],"yongjishi":["永济市"],"yongji":["永济市","永吉县"],"hejinshi":["河津市"],"hejin":["河津市"],"xinfuqu":["忻府区","新抚区"],"xinfu":["忻府区","新抚区"],"dingxiangxian":["定襄县"],"dingxiang":["定襄县"],"wutaixian":["五台县"],"wutai":["五台县"],"daixian":["代县"],"dai":["代县"],"fanzhixian":["繁峙县"],"fanzhi":["繁峙县"],"ningwuxian":["宁武县"],"ningwu":["宁武县"],"jinglexian":["静乐县"],"jingle":["静乐县"],"shenchixian":["神池县"],"shenchi":["神池县"],"wuzhaixian":["五寨县"],"wuzhai":["五寨县"],"kelanxian":["岢岚县"],"kelan":["岢岚县"],"hequxian":["河曲县"],"hequ":["河曲县"],"baodexian":["保德县"],"baode":["保德县"],"pianguanxian":["偏关县"],"pianguan":["偏关县"],"wutaishanfengjingmingshengqu":["五台山风景名胜区"],"wutaishanfengjingmingsheng":["五台山风景名胜区"],"yuanpingshi":["原平市"],"yuanping":["原平市"],"yaodouqu":["尧都区"],"yaodou":["尧都区"],"quwoxian":["曲沃县"],"quwo":["曲沃县"],"yichengxian":["翼城县"],"yicheng":["翼城县","峄城区","驿城区","宜城市"],"xiangfenxian":["襄汾县"],"xiangfen":["襄汾县"],"hongdongxian":["洪洞县"],"hongdong":["洪洞县"],"guxian":["古县"],"gu":["古县"],"anzexian":["安泽县"],"anze":["安泽县"],"fushanxian":["浮山县"],"fushan":["浮山县","福山区"],"jixian":["吉县","集贤县"],"ji":["吉县"],"xiangningxian":["乡宁县"],"xiangning":["乡宁县"],"daningxian":["大宁县"],"daning":["大宁县"],"xixian":["隰县","歙县","息县"],"xi":["隰县","歙县","息县","西区"],"yonghexian":["永和县"],"yonghe":["永和县"],"puxian":["蒲县"],"pu":["蒲县"],"fenxixian":["汾西县"],"fenxi":["汾西县"],"houmashi":["侯马市"],"houma":["侯马市"],"huozhoushi":["霍州市"],"huozhou":["霍州市"],"lishiqu":["离石区"],"lishi":["离石区"],"wenshuixian":["文水县"],"wenshui":["文水县"],"jiaochengxian":["交城县"],"jiaocheng":["交城县","蕉城区"],"xingxian":["兴县"],"xing":["兴县"],"linxian":["临县"],"lin":["临县"],"liulinxian":["柳林县"],"liulin":["柳林县"],"shilouxian":["石楼县"],"shilou":["石楼县"],"lanxian":["岚县"],"lan":["岚县"],"fangshanxian":["方山县"],"zhongyangxian":["中阳县"],"zhongyang":["中阳县"],"jiaokouxian":["交口县"],"jiaokou":["交口县"],"xiaoyishi":["孝义市"],"xiaoyi":["孝义市"],"fenyangshi":["汾阳市"],"fenyang":["汾阳市"],"xinchengqu":["新城区"],"xincheng":["新城区","忻城县"],"huiminqu":["回民区"],"huimin":["回民区","惠民县"],"yuquanqu":["玉泉区"],"yuquan":["玉泉区"],"saihanqu":["赛罕区"],"saihan":["赛罕区"],"tumotezuoqi":["土默特左旗"],"tumotezuo":["土默特左旗"],"tuoketuoxian":["托克托县"],"tuoketuo":["托克托县"],"helingeerxian":["和林格尔县"],"helingeer":["和林格尔县"],"qingshuihexian":["清水河县"],"qingshuihe":["清水河县"],"wuchuanxian":["武川县"],"wuchuan":["武川县","吴川市"],"huhehaotejingjijishukaifaqu":["呼和浩特经济技术开发区"],"huhehaotejingjijishukaifa":["呼和浩特经济技术开发区"],"donghequ":["东河区"],"donghe":["东河区"],"kundoulunqu":["昆都仑区"],"kundoulun":["昆都仑区"],"qingshanqu":["青山区"],"qingshan":["青山区"],"shiguaiqu":["石拐区"],"shiguai":["石拐区"],"baiyunebokuangqu":["白云鄂博矿区"],"baiyunebokuang":["白云鄂博矿区"],"jiuyuanqu":["九原区"],"jiuyuan":["九原区"],"tumoteyouqi":["土默特右旗"],"tumoteyou":["土默特右旗"],"guyangxian":["固阳县"],"guyang":["固阳县"],"daerhanmaominganlianheqi":["达尔罕茂明安联合旗"],"daerhanmaominganlianhe":["达尔罕茂明安联合旗"],"baotouxitugaoxinjishuchanyekaifaqu":["包头稀土高新技术产业开发区"],"baotouxitugaoxinjishuchanyekaifa":["包头稀土高新技术产业开发区"],"haibowanqu":["海勃湾区"],"haibowan":["海勃湾区"],"hainanqu":["海南区"],"hainan":["海南区"],"wudaqu":["乌达区"],"wuda":["乌达区"],"hongshanqu":["红山区","洪山区"],"hongshan":["红山区","洪山区"],"yuanbaoshanqu":["元宝山区"],"yuanbaoshan":["元宝山区"],"songshanqu":["松山区"],"songshan":["松山区"],"alukeerqinqi":["阿鲁科尔沁旗"],"alukeerqin":["阿鲁科尔沁旗"],"balinzuoqi":["巴林左旗"],"balinzuo":["巴林左旗"],"balinyouqi":["巴林右旗"],"balinyou":["巴林右旗"],"keshenketengqi":["克什克腾旗"],"keshenketeng":["克什克腾旗"],"wengniuteqi":["翁牛特旗"],"wengniute":["翁牛特旗"],"kalaqinqi":["喀喇沁旗"],"kalaqin":["喀喇沁旗"],"ningchengxian":["宁城县"],"ningcheng":["宁城县"],"aohanqi":["敖汉旗"],"aohan":["敖汉旗"],"keerqinqu":["科尔沁区"],"keerqin":["科尔沁区"],"keerqinzuoyizhongqi":["科尔沁左翼中旗"],"keerqinzuoyizhong":["科尔沁左翼中旗"],"keerqinzuoyihouqi":["科尔沁左翼后旗"],"keerqinzuoyihou":["科尔沁左翼后旗"],"kailuxian":["开鲁县"],"kailu":["开鲁县"],"kulunqi":["库伦旗"],"kulun":["库伦旗"],"naimanqi":["奈曼旗"],"naiman":["奈曼旗"],"zhaluteqi":["扎鲁特旗"],"zhalute":["扎鲁特旗"],"tongliaojingjijishukaifaqu":["通辽经济技术开发区"],"tongliaojingjijishukaifa":["通辽经济技术开发区"],"huolinguoleshi":["霍林郭勒市"],"huolinguole":["霍林郭勒市"],"dongshengqu":["东胜区"],"dongsheng":["东胜区"],"kangbashenqu":["康巴什区"],"kangbashen":["康巴什区"],"dalateqi":["达拉特旗"],"dalate":["达拉特旗"],"zhungeerqi":["准格尔旗"],"zhungeer":["准格尔旗"],"etuokeqianqi":["鄂托克前旗"],"etuokeqian":["鄂托克前旗"],"etuokeqi":["鄂托克旗"],"etuoke":["鄂托克旗"],"hangjinqi":["杭锦旗"],"hangjin":["杭锦旗"],"wushenqi":["乌审旗"],"wushen":["乌审旗","乌什县"],"yijinhuoluoqi":["伊金霍洛旗"],"yijinhuoluo":["伊金霍洛旗"],"hailaerqu":["海拉尔区"],"hailaer":["海拉尔区"],"zhalainuoerqu":["扎赉诺尔区"],"zhalainuoer":["扎赉诺尔区"],"arongqi":["阿荣旗"],"arong":["阿荣旗"],"molidawadawoerzuzizhiqi":["莫力达瓦达斡尔族自治旗"],"molidawadawoerzuzizhi":["莫力达瓦达斡尔族自治旗"],"elunchunzizhiqi":["鄂伦春自治旗"],"elunchunzizhi":["鄂伦春自治旗"],"ewenkezuzizhiqi":["鄂温克族自治旗"],"ewenkezuzizhi":["鄂温克族自治旗"],"chenbaerhuqi":["陈巴尔虎旗"],"chenbaerhu":["陈巴尔虎旗"],"xinbaerhuzuoqi":["新巴尔虎左旗"],"xinbaerhuzuo":["新巴尔虎左旗"],"xinbaerhuyouqi":["新巴尔虎右旗"],"xinbaerhuyou":["新巴尔虎右旗"],"manzhoulishi":["满洲里市"],"manzhouli":["满洲里市"],"yakeshishi":["牙克石市"],"yakeshi":["牙克石市"],"zhalantunshi":["扎兰屯市"],"zhalantun":["扎兰屯市"],"eergunashi":["额尔古纳市"],"eerguna":["额尔古纳市"],"genheshi":["根河市"],"genhe":["根河市"],"linhequ":["临河区"],"linhe":["临河区"],"wuyuanxian":["五原县","婺源县"],"wuyuan":["五原县","婺源县"],"dengkouxian":["磴口县"],"dengkou":["磴口县"],"wulateqianqi":["乌拉特前旗"],"wulateqian":["乌拉特前旗"],"wulatezhongqi":["乌拉特中旗"],"wulatezhong":["乌拉特中旗"],"wulatehouqi":["乌拉特后旗"],"wulatehou":["乌拉特后旗"],"hangjinhouqi":["杭锦后旗"],"hangjinhou":["杭锦后旗"],"jiningqu":["集宁区"],"zhuozixian":["卓资县"],"zhuozi":["卓资县"],"huadexian":["化德县"],"huade":["化德县"],"shangdouxian":["商都县"],"shangdou":["商都县"],"xinghexian":["兴和县"],"xinghe":["兴和县"],"liangchengxian":["凉城县"],"liangcheng":["凉城县"],"chahaeryouyiqianqi":["察哈尔右翼前旗"],"chahaeryouyiqian":["察哈尔右翼前旗"],"chahaeryouyizhongqi":["察哈尔右翼中旗"],"chahaeryouyizhong":["察哈尔右翼中旗"],"chahaeryouyihouqi":["察哈尔右翼后旗"],"chahaeryouyihou":["察哈尔右翼后旗"],"siziwangqi":["四子王旗"],"siziwang":["四子王旗"],"fengzhenshi":["丰镇市"],"fengzhen":["丰镇市"],"wulanhaoteshi":["乌兰浩特市"],"wulanhaote":["乌兰浩特市"],"aershanshi":["阿尔山市"],"aershan":["阿尔山市"],"keerqinyouyiqianqi":["科尔沁右翼前旗"],"keerqinyouyiqian":["科尔沁右翼前旗"],"keerqinyouyizhongqi":["科尔沁右翼中旗"],"keerqinyouyizhong":["科尔沁右翼中旗"],"zhalaiteqi":["扎赉特旗"],"zhalaite":["扎赉特旗"],"tuquanxian":["突泉县"],"tuquan":["突泉县"],"erlianhaoteshi":["二连浩特市"],"erlianhaote":["二连浩特市"],"xilinhaoteshi":["锡林浩特市"],"xilinhaote":["锡林浩特市"],"abagaqi":["阿巴嘎旗"],"abaga":["阿巴嘎旗"],"sunitezuoqi":["苏尼特左旗"],"sunitezuo":["苏尼特左旗"],"suniteyouqi":["苏尼特右旗"],"suniteyou":["苏尼特右旗"],"dongwuzhumuqinqi":["东乌珠穆沁旗"],"dongwuzhumuqin":["东乌珠穆沁旗"],"xiwuzhumuqinqi":["西乌珠穆沁旗"],"xiwuzhumuqin":["西乌珠穆沁旗"],"taipusiqi":["太仆寺旗"],"taipusi":["太仆寺旗"],"xianghuangqi":["镶黄旗"],"xianghuang":["镶黄旗"],"zhengxiangbaiqi":["正镶白旗"],"zhengxiangbai":["正镶白旗"],"zhenglanqi":["正蓝旗"],"zhenglan":["正蓝旗"],"duolunxian":["多伦县"],"duolun":["多伦县"],"wulagaiguanliquguanweihui":["乌拉盖管理区管委会"],"alashanzuoqi":["阿拉善左旗"],"alashanzuo":["阿拉善左旗"],"alashanyouqi":["阿拉善右旗"],"alashanyou":["阿拉善右旗"],"ejinaqi":["额济纳旗"],"ejina":["额济纳旗"],"neimenggualashangaoxinjishuchanyekaifaqu":["内蒙古阿拉善高新技术产业开发区"],"neimenggualashangaoxinjishuchanyekaifa":["内蒙古阿拉善高新技术产业开发区"],"shenhequ":["沈河区"],"shenhe":["沈河区"],"dadongqu":["大东区"],"dadong":["大东区"],"huangguqu":["皇姑区"],"huanggu":["皇姑区"],"tiexiqu":["铁西区"],"tiexi":["铁西区"],"sujiatunqu":["苏家屯区"],"sujiatun":["苏家屯区"],"hunnanqu":["浑南区"],"hunnan":["浑南区"],"shenbeixinqu":["沈北新区"],"shenbeixin":["沈北新区"],"yuhongqu":["于洪区"],"yuhong":["于洪区"],"liaozhongqu":["辽中区"],"liaozhong":["辽中区"],"kangpingxian":["康平县"],"kangping":["康平县"],"fakuxian":["法库县"],"faku":["法库县"],"xinminshi":["新民市"],"xinmin":["新民市"],"zhongshanqu":["中山区","钟山区"],"xigangqu":["西岗区"],"xigang":["西岗区"],"shahekouqu":["沙河口区"],"shahekou":["沙河口区"],"ganjingziqu":["甘井子区"],"ganjingzi":["甘井子区"],"jinzhouqu":["金州区"],"pulandianqu":["普兰店区"],"pulandian":["普兰店区"],"changhaixian":["长海县"],"changhai":["长海县"],"wafangdianshi":["瓦房店市"],"wafangdian":["瓦房店市"],"zhuangheshi":["庄河市"],"zhuanghe":["庄河市"],"tiedongqu":["铁东区"],"tiedong":["铁东区"],"lishanqu":["立山区"],"lishan":["立山区"],"qianshanqu":["千山区"],"qianshan":["千山区","潜山市"],"taianxian":["台安县"],"xiuyanmanzuzizhixian":["岫岩满族自治县"],"xiuyanmanzuzizhi":["岫岩满族自治县"],"haichengshi":["海城市"],"haicheng":["海城市","海城区"],"dongzhouqu":["东洲区"],"dongzhou":["东洲区"],"wanghuaqu":["望花区"],"wanghua":["望花区"],"shunchengqu":["顺城区"],"shuncheng":["顺城区"],"fushunxian":["抚顺县","富顺县"],"xinbinmanzuzizhixian":["新宾满族自治县"],"xinbinmanzuzizhi":["新宾满族自治县"],"qingyuanmanzuzizhixian":["清原满族自治县"],"qingyuanmanzuzizhi":["清原满族自治县"],"pingshanqu":["平山区","坪山区"],"xihuqu":["溪湖区","西湖区"],"xihu":["溪湖区","西湖区"],"mingshanqu":["明山区","名山区"],"mingshan":["明山区","名山区"],"nanfenqu":["南芬区"],"nanfen":["南芬区"],"benximanzuzizhixian":["本溪满族自治县"],"benximanzuzizhi":["本溪满族自治县"],"huanrenmanzuzizhixian":["桓仁满族自治县"],"huanrenmanzuzizhi":["桓仁满族自治县"],"yuanbaoqu":["元宝区"],"yuanbao":["元宝区"],"zhenxingqu":["振兴区"],"zhenxing":["振兴区"],"zhenanqu":["振安区"],"zhenan":["振安区","镇安县"],"kuandianmanzuzizhixian":["宽甸满族自治县"],"kuandianmanzuzizhi":["宽甸满族自治县"],"donggangshi":["东港市"],"donggang":["东港市","东港区"],"fengchengshi":["凤城市","丰城市"],"fengcheng":["凤城市","丰城市"],"gutaqu":["古塔区"],"guta":["古塔区"],"linghequ":["凌河区"],"linghe":["凌河区"],"taihequ":["太和区"],"taihe":["太和区","太和县","泰和县"],"heishanxian":["黑山县"],"heishan":["黑山县"],"linghaishi":["凌海市"],"linghai":["凌海市"],"beizhenshi":["北镇市"],"beizhen":["北镇市"],"zhanqianqu":["站前区"],"zhanqian":["站前区"],"xishiqu":["西市区"],"xishi":["西市区"],"bayuquanqu":["鲅鱼圈区"],"bayuquan":["鲅鱼圈区"],"laobianqu":["老边区"],"laobian":["老边区"],"gaizhoushi":["盖州市"],"gaizhou":["盖州市"],"dashiqiaoshi":["大石桥市"],"dashiqiao":["大石桥市"],"haizhouqu":["海州区"],"haizhou":["海州区"],"xinqiuqu":["新邱区"],"xinqiu":["新邱区"],"taipingqu":["太平区"],"taiping":["太平区"],"qinghemenqu":["清河门区"],"qinghemen":["清河门区"],"xihequ":["细河区"],"xihe":["细河区","西和县"],"fuxinmengguzuzizhixian":["阜新蒙古族自治县"],"fuxinmengguzuzizhi":["阜新蒙古族自治县"],"zhangwuxian":["彰武县"],"zhangwu":["彰武县"],"baitaqu":["白塔区"],"baita":["白塔区"],"wenshengqu":["文圣区"],"wensheng":["文圣区"],"hongweiqu":["宏伟区"],"hongwei":["宏伟区"],"gongchanglingqu":["弓长岭区"],"gongchangling":["弓长岭区"],"taizihequ":["太子河区"],"taizihe":["太子河区"],"liaoyangxian":["辽阳县"],"dengtashi":["灯塔市"],"dengta":["灯塔市"],"shuangtaiziqu":["双台子区"],"shuangtaizi":["双台子区"],"xinglongtaiqu":["兴隆台区"],"xinglongtai":["兴隆台区"],"dawaqu":["大洼区"],"dawa":["大洼区"],"panshanxian":["盘山县"],"panshan":["盘山县"],"yinzhouqu":["银州区","鄞州区"],"yinzhou":["银州区","鄞州区"],"qinghequ":["清河区"],"tielingxian":["铁岭县"],"xifengxian":["西丰县","息烽县"],"xifeng":["西丰县","息烽县","西峰区"],"changtuxian":["昌图县"],"changtu":["昌图县"],"tiaobingshanshi":["调兵山市"],"tiaobingshan":["调兵山市"],"kaiyuanshi":["开原市","开远市"],"kaiyuan":["开原市","开远市"],"shuangtaqu":["双塔区"],"shuangta":["双塔区"],"longchengqu":["龙城区"],"longcheng":["龙城区"],"chaoyangxian":["朝阳县"],"jianpingxian":["建平县"],"jianping":["建平县"],"kalaqinzuoyimengguzuzizhixian":["喀喇沁左翼蒙古族自治县"],"kalaqinzuoyimengguzuzizhi":["喀喇沁左翼蒙古族自治县"],"beipiaoshi":["北票市"],"beipiao":["北票市"],"lingyuanshi":["凌源市"],"lingyuan":["凌源市"],"lianshanqu":["连山区"],"lianshan":["连山区"],"longgangqu":["龙港区","龙岗区"],"longgang":["龙港区","龙港市","龙岗区"],"nanpiaoqu":["南票区"],"nanpiao":["南票区"],"suizhongxian":["绥中县"],"suizhong":["绥中县"],"jianchangxian":["建昌县"],"jianchang":["建昌县"],"xingchengshi":["兴城市"],"xingcheng":["兴城市"],"nanguanqu":["南关区"],"nanguan":["南关区"],"kuanchengqu":["宽城区"],"kuancheng":["宽城区"],"erdaoqu":["二道区"],"erdao":["二道区"],"shuangyangqu":["双阳区"],"shuangyang":["双阳区"],"jiutaiqu":["九台区"],"jiutai":["九台区"],"nonganxian":["农安县"],"nongan":["农安县"],"changchunjingjijishukaifaqu":["长春经济技术开发区"],"changchunjingjijishukaifa":["长春经济技术开发区"],"changchunjingyuegaoxinjishuchanyekaifaqu":["长春净月高新技术产业开发区"],"changchunjingyuegaoxinjishuchanyekaifa":["长春净月高新技术产业开发区"],"changchungaoxinjishuchanyekaifaqu":["长春高新技术产业开发区"],"changchungaoxinjishuchanyekaifa":["长春高新技术产业开发区"],"changchunqichejingjijishukaifaqu":["长春汽车经济技术开发区"],"changchunqichejingjijishukaifa":["长春汽车经济技术开发区"],"yushushi":["榆树市","玉树市"],"yushu":["榆树市","玉树市"],"dehuishi":["德惠市"],"dehui":["德惠市"],"gongzhulingshi":["公主岭市"],"gongzhuling":["公主岭市"],"changyiqu":["昌邑区"],"changyi":["昌邑区","昌邑市"],"longtanqu":["龙潭区"],"longtan":["龙潭区"],"chuanyingqu":["船营区"],"chuanying":["船营区"],"fengmanqu":["丰满区"],"fengman":["丰满区"],"yongjixian":["永吉县"],"jilinjingjikaifaqu":["吉林经济开发区"],"jilinjingjikaifa":["吉林经济开发区"],"jilingaoxinjishuchanyekaifaqu":["吉林高新技术产业开发区"],"jilingaoxinjishuchanyekaifa":["吉林高新技术产业开发区"],"jilinzhongguoxinjiaposhipinqu":["吉林中国新加坡食品区"],"jilinzhongguoxinjiaposhipin":["吉林中国新加坡食品区"],"jiaoheshi":["蛟河市"],"jiaohe":["蛟河市"],"huadianshi":["桦甸市"],"huadian":["桦甸市"],"shulanshi":["舒兰市"],"shulan":["舒兰市"],"panshishi":["磐石市"],"panshi":["磐石市"],"lishuxian":["梨树县"],"lishu":["梨树县","梨树区"],"yitongmanzuzizhixian":["伊通满族自治县"],"yitongmanzuzizhi":["伊通满族自治县"],"shuangliaoshi":["双辽市"],"shuangliao":["双辽市"],"longshanqu":["龙山区"],"longshan":["龙山区","龙山县"],"xianqu":["西安区"],"dongfengxian":["东丰县"],"dongfeng":["东丰县","东风区"],"dongliaoxian":["东辽县"],"dongliao":["东辽县"],"dongchangqu":["东昌区"],"dongchang":["东昌区"],"erdaojiangqu":["二道江区"],"erdaojiang":["二道江区"],"tonghuaxian":["通化县"],"huinanxian":["辉南县"],"huinan":["辉南县"],"liuhexian":["柳河县"],"liuhe":["柳河县","六合区"],"meihekoushi":["梅河口市"],"meihekou":["梅河口市"],"hunjiangqu":["浑江区"],"hunjiang":["浑江区"],"jiangyuanqu":["江源区"],"jiangyuan":["江源区"],"fusongxian":["抚松县"],"fusong":["抚松县"],"jingyuxian":["靖宇县"],"jingyu":["靖宇县"],"changbaichaoxianzuzizhixian":["长白朝鲜族自治县"],"changbaichaoxianzuzizhi":["长白朝鲜族自治县"],"linjiangshi":["临江市"],"linjiang":["临江市"],"ningjiangqu":["宁江区"],"ningjiang":["宁江区"],"qianguoerluosimengguzuzizhixian":["前郭尔罗斯蒙古族自治县"],"qianguoerluosimengguzuzizhi":["前郭尔罗斯蒙古族自治县"],"changlingxian":["长岭县"],"changling":["长岭县"],"qiananxian":["乾安县"],"jilinsongyuanjingjikaifaqu":["吉林松原经济开发区"],"jilinsongyuanjingjikaifa":["吉林松原经济开发区"],"fuyushi":["扶余市"],"fuyu":["扶余市","富裕县"],"taobeiqu":["洮北区"],"taobei":["洮北区"],"zhenlaixian":["镇赉县"],"zhenlai":["镇赉县"],"tongyuxian":["通榆县"],"tongyu":["通榆县"],"jilinbaichengjingjikaifaqu":["吉林白城经济开发区"],"jilinbaichengjingjikaifa":["吉林白城经济开发区"],"taonanshi":["洮南市"],"taonan":["洮南市"],"daanshi":["大安市"],"daan":["大安市","大安区"],"yanjishi":["延吉市"],"yanji":["延吉市"],"tumenshi":["图们市"],"tumen":["图们市"],"dunhuashi":["敦化市"],"dunhua":["敦化市"],"huichunshi":["珲春市"],"huichun":["珲春市"],"longjingshi":["龙井市"],"longjing":["龙井市"],"helongshi":["和龙市"],"helong":["和龙市"],"wangqingxian":["汪清县"],"wangqing":["汪清县"],"antuxian":["安图县"],"antu":["安图县"],"daoliqu":["道里区"],"daoli":["道里区"],"nangangqu":["南岗区"],"nangang":["南岗区"],"daowaiqu":["道外区"],"daowai":["道外区"],"pingfangqu":["平房区"],"pingfang":["平房区"],"songbeiqu":["松北区"],"songbei":["松北区"],"xiangfangqu":["香坊区"],"xiangfang":["香坊区"],"hulanqu":["呼兰区"],"hulan":["呼兰区"],"achengqu":["阿城区"],"acheng":["阿城区"],"shuangchengqu":["双城区"],"shuangcheng":["双城区"],"yilanxian":["依兰县"],"yilan":["依兰县"],"fangzhengxian":["方正县"],"fangzheng":["方正县"],"binxian":["宾县"],"bin":["宾县"],"bayanxian":["巴彦县"],"bayan":["巴彦县"],"mulanxian":["木兰县"],"mulan":["木兰县"],"tonghexian":["通河县"],"tonghe":["通河县"],"yanshouxian":["延寿县"],"yanshou":["延寿县"],"shangzhishi":["尚志市"],"shangzhi":["尚志市"],"wuchangshi":["五常市"],"wuchang":["五常市","武昌区"],"longshaqu":["龙沙区"],"longsha":["龙沙区"],"jianhuaqu":["建华区"],"jianhua":["建华区"],"tiefengqu":["铁锋区"],"tiefeng":["铁锋区"],"angangxiqu":["昂昂溪区"],"angangxi":["昂昂溪区"],"fulaerjiqu":["富拉尔基区"],"fulaerji":["富拉尔基区"],"nianzishanqu":["碾子山区"],"nianzishan":["碾子山区"],"meilisidawoerzuqu":["梅里斯达斡尔族区"],"meilisidawoerzu":["梅里斯达斡尔族区"],"longjiangxian":["龙江县"],"longjiang":["龙江县"],"yianxian":["依安县"],"yian":["依安县","义安区"],"tailaixian":["泰来县"],"tailai":["泰来县"],"gannanxian":["甘南县"],"gannan":["甘南县"],"fuyuxian":["富裕县"],"keshanxian":["克山县"],"keshan":["克山县"],"kedongxian":["克东县"],"kedong":["克东县"],"baiquanxian":["拜泉县"],"baiquan":["拜泉县"],"neheshi":["讷河市"],"nehe":["讷河市"],"jiguanqu":["鸡冠区"],"jiguan":["鸡冠区"],"hengshanqu":["恒山区","横山区"],"hengshan":["恒山区","衡山县","横山区"],"didaoqu":["滴道区"],"didao":["滴道区"],"lishuqu":["梨树区"],"chengzihequ":["城子河区"],"chengzihe":["城子河区"],"mashanqu":["麻山区"],"mashan":["麻山区","马山县"],"jidongxian":["鸡东县"],"jidong":["鸡东县"],"hulinshi":["虎林市"],"hulin":["虎林市"],"mishanshi":["密山市"],"mishan":["密山市"],"xiangyangqu":["向阳区"],"gongnongqu":["工农区"],"gongnong":["工农区"],"nanshanqu":["南山区"],"nanshan":["南山区"],"xinganqu":["兴安区"],"dongshanqu":["东山区"],"dongshan":["东山区","东山县"],"xingshanqu":["兴山区"],"xingshan":["兴山区","兴山县"],"luobeixian":["萝北县"],"luobei":["萝北县"],"suibinxian":["绥滨县"],"suibin":["绥滨县"],"jianshanqu":["尖山区"],"jianshan":["尖山区"],"lingdongqu":["岭东区"],"lingdong":["岭东区"],"sifangtaiqu":["四方台区"],"sifangtai":["四方台区"],"baoshanqu":["宝山区"],"jixianxian":["集贤县"],"youyixian":["友谊县"],"youyi":["友谊县"],"baoqingxian":["宝清县"],"baoqing":["宝清县"],"raohexian":["饶河县"],"raohe":["饶河县"],"saertuqu":["萨尔图区"],"saertu":["萨尔图区"],"longfengqu":["龙凤区"],"longfeng":["龙凤区"],"ranghuluqu":["让胡路区"],"ranghulu":["让胡路区"],"honggangqu":["红岗区"],"honggang":["红岗区"],"datongqu":["大同区","大通区"],"zhaozhouxian":["肇州县"],"zhaozhou":["肇州县"],"zhaoyuanxian":["肇源县"],"zhaoyuan":["肇源县","招远市"],"lindianxian":["林甸县"],"lindian":["林甸县"],"duerbotemengguzuzizhixian":["杜尔伯特蒙古族自治县"],"duerbotemengguzuzizhi":["杜尔伯特蒙古族自治县"],"daqinggaoxinjishuchanyekaifaqu":["大庆高新技术产业开发区"],"daqinggaoxinjishuchanyekaifa":["大庆高新技术产业开发区"],"yimeiqu":["伊美区"],"yimei":["伊美区"],"wucuiqu":["乌翠区"],"wucui":["乌翠区"],"youhaoqu":["友好区"],"youhao":["友好区"],"jiayinxian":["嘉荫县"],"jiayin":["嘉荫县"],"tangwangxian":["汤旺县"],"tangwang":["汤旺县"],"fenglinxian":["丰林县"],"fenglin":["丰林县"],"dajingshanxian":["大箐山县"],"dajingshan":["大箐山县"],"nanchaxian":["南岔县"],"nancha":["南岔县"],"jinlinqu":["金林区"],"jinlin":["金林区"],"tielishi":["铁力市"],"tieli":["铁力市"],"qianjinqu":["前进区"],"qianjin":["前进区"],"dongfengqu":["东风区"],"huananxian":["桦南县"],"huanan":["桦南县"],"huachuanxian":["桦川县"],"huachuan":["桦川县"],"tangyuanxian":["汤原县"],"tangyuan":["汤原县"],"tongjiangshi":["同江市"],"tongjiang":["同江市","通江县"],"fujinshi":["富锦市"],"fujin":["富锦市"],"fuyuanshi":["抚远市"],"fuyuan":["抚远市","富源县"],"xinxingqu":["新兴区"],"xinxing":["新兴区","新兴县","新星市"],"taoshanqu":["桃山区"],"taoshan":["桃山区"],"qiezihequ":["茄子河区"],"qiezihe":["茄子河区"],"bolixian":["勃利县"],"boli":["勃利县"],"donganqu":["东安区"],"dongan":["东安区","东安县"],"yangmingqu":["阳明区"],"yangming":["阳明区"],"aiminqu":["爱民区"],"aimin":["爱民区"],"linkouxian":["林口县"],"linkou":["林口县"],"suifenheshi":["绥芬河市"],"suifenhe":["绥芬河市"],"hailinshi":["海林市"],"hailin":["海林市"],"ninganshi":["宁安市"],"ningan":["宁安市"],"mulengshi":["穆棱市"],"muleng":["穆棱市"],"dongningshi":["东宁市"],"dongning":["东宁市"],"aihuiqu":["爱辉区"],"aihui":["爱辉区"],"xunkexian":["逊克县"],"xunke":["逊克县"],"sunwuxian":["孙吴县"],"sunwu":["孙吴县"],"beianshi":["北安市"],"beian":["北安市"],"wudalianchishi":["五大连池市"],"wudalianchi":["五大连池市"],"nenjiangshi":["嫩江市"],"nenjiang":["嫩江市"],"beilinqu":["北林区","碑林区"],"beilin":["北林区","碑林区"],"wangkuixian":["望奎县"],"wangkui":["望奎县"],"lanxixian":["兰西县"],"lanxi":["兰西县","兰溪市"],"qinggangxian":["青冈县"],"qinggang":["青冈县"],"qinganxian":["庆安县"],"qingan":["庆安县"],"mingshuixian":["明水县"],"mingshui":["明水县"],"suilengxian":["绥棱县"],"suileng":["绥棱县"],"andashi":["安达市"],"anda":["安达市"],"zhaodongshi":["肇东市"],"zhaodong":["肇东市"],"hailunshi":["海伦市"],"hailun":["海伦市"],"moheshi":["漠河市"],"mohe":["漠河市"],"humaxian":["呼玛县"],"huma":["呼玛县"],"tahexian":["塔河县"],"tahe":["塔河县"],"jiagedaqiqu":["加格达奇区"],"jiagedaqi":["加格达奇区"],"songlingqu":["松岭区"],"songling":["松岭区"],"xinlinqu":["新林区"],"xinlin":["新林区"],"huzhongqu":["呼中区"],"huzhong":["呼中区"],"huangpuqu":["黄浦区","黄埔区"],"huangpu":["黄浦区","黄埔区"],"xuhuiqu":["徐汇区"],"xuhui":["徐汇区"],"changningqu":["长宁区"],"changning":["长宁区","常宁市","长宁县","昌宁县"],"jinganqu":["静安区"],"jingan":["静安区","靖安县"],"putuoqu":["普陀区"],"putuo":["普陀区"],"hongkouqu":["虹口区"],"hongkou":["虹口区"],"yangpuqu":["杨浦区"],"yangpu":["杨浦区"],"minxingqu":["闵行区"],"minxing":["闵行区"],"jiadingqu":["嘉定区"],"jiading":["嘉定区"],"pudongxinqu":["浦东新区"],"pudongxin":["浦东新区"],"jinshanqu":["金山区"],"jinshan":["金山区"],"songjiangqu":["松江区"],"songjiang":["松江区"],"qingpuqu":["青浦区"],"qingpu":["青浦区"],"fengxianqu":["奉贤区"],"fengxian":["奉贤区","丰县","凤县"],"chongmingqu":["崇明区"],"chongming":["崇明区"],"xuanwuqu":["玄武区"],"xuanwu":["玄武区"],"qinhuaiqu":["秦淮区"],"qinhuai":["秦淮区"],"jianyequ":["建邺区"],"jianye":["建邺区"],"gulouqu":["鼓楼区"],"gulou":["鼓楼区"],"pukouqu":["浦口区"],"pukou":["浦口区"],"qixiaqu":["栖霞区"],"qixia":["栖霞区","栖霞市"],"yuhuataiqu":["雨花台区"],"yuhuatai":["雨花台区"],"jiangningqu":["江宁区"],"jiangning":["江宁区"],"liuhequ":["六合区"],"lishuiqu":["溧水区"],"gaochunqu":["高淳区"],"gaochun":["高淳区"],"xishanqu":["锡山区","西山区"],"xishan":["锡山区","西山区"],"huishanqu":["惠山区"],"huishan":["惠山区"],"binhuqu":["滨湖区"],"binhu":["滨湖区"],"liangxiqu":["梁溪区"],"liangxi":["梁溪区"],"xinwuqu":["新吴区"],"xinwu":["新吴区"],"jiangyinshi":["江阴市"],"jiangyin":["江阴市"],"yixingshi":["宜兴市"],"yixing":["宜兴市"],"yunlongqu":["云龙区"],"yunlong":["云龙区","云龙县"],"jiawangqu":["贾汪区"],"jiawang":["贾汪区"],"quanshanqu":["泉山区"],"quanshan":["泉山区"],"tongshanqu":["铜山区"],"tongshan":["铜山区","通山县"],"feng":["丰县","凤县"],"peixian":["沛县"],"pei":["沛县"],"suiningxian":["睢宁县","绥宁县"],"xuzhoujingjijishukaifaqu":["徐州经济技术开发区"],"xuzhoujingjijishukaifa":["徐州经济技术开发区"],"xinyishi":["新沂市","信宜市"],"xinyi":["新沂市","信宜市"],"pizhoushi":["邳州市"],"pizhou":["邳州市"],"tianningqu":["天宁区"],"tianning":["天宁区"],"zhonglouqu":["钟楼区"],"zhonglou":["钟楼区"],"xinbeiqu":["新北区"],"xinbei":["新北区"],"wujinqu":["武进区"],"wujin":["武进区"],"jintanqu":["金坛区"],"jintan":["金坛区"],"liyangshi":["溧阳市"],"liyang":["溧阳市"],"huqiuqu":["虎丘区"],"huqiu":["虎丘区"],"wuzhongqu":["吴中区"],"xiangchengqu":["相城区","芗城区","襄城区"],"xiangcheng":["相城区","芗城区","襄城县","项城市","襄城区","乡城县"],"gusuqu":["姑苏区"],"gusu":["姑苏区"],"wujiangqu":["吴江区","武江区"],"wujiang":["吴江区","武江区"],"suzhougongyeyuanqu":["苏州工业园区"],"suzhougongyeyuan":["苏州工业园区"],"changshushi":["常熟市"],"changshu":["常熟市"],"zhangjiagangshi":["张家港市"],"zhangjiagang":["张家港市"],"kunshanshi":["昆山市"],"kunshan":["昆山市"],"taicangshi":["太仓市"],"taicang":["太仓市"],"chongchuanqu":["崇川区"],"chongchuan":["崇川区"],"haimenqu":["海门区"],"haimen":["海门区"],"rudongxian":["如东县"],"rudong":["如东县"],"nantongjingjijishukaifaqu":["南通经济技术开发区"],"nantongjingjijishukaifa":["南通经济技术开发区"],"qidongshi":["启东市"],"qidong":["启东市","祁东县"],"rugaoshi":["如皋市"],"rugao":["如皋市"],"haianshi":["海安市"],"haian":["海安市"],"lianyunqu":["连云区"],"lianyun":["连云区"],"ganyuqu":["赣榆区"],"ganyu":["赣榆区"],"donghaixian":["东海县"],"donghai":["东海县"],"guanyunxian":["灌云县"],"guanyun":["灌云县"],"guannanxian":["灌南县"],"guannan":["灌南县"],"lianyungangjingjijishukaifaqu":["连云港经济技术开发区"],"lianyungangjingjijishukaifa":["连云港经济技术开发区"],"huaianqu":["淮安区"],"huaiyinqu":["淮阴区","槐荫区"],"huaiyin":["淮阴区","槐荫区"],"qingjiangpuqu":["清江浦区"],"qingjiangpu":["清江浦区"],"hongzequ":["洪泽区"],"hongze":["洪泽区"],"lianshuixian":["涟水县"],"lianshui":["涟水县"],"xuyixian":["盱眙县"],"xuyi":["盱眙县"],"jinhuxian":["金湖县"],"jinhu":["金湖县"],"huaianjingjijishukaifaqu":["淮安经济技术开发区"],"huaianjingjijishukaifa":["淮安经济技术开发区"],"tinghuqu":["亭湖区"],"tinghu":["亭湖区"],"yandouqu":["盐都区"],"yandou":["盐都区"],"dafengqu":["大丰区"],"dafeng":["大丰区"],"xiangshuixian":["响水县"],"xiangshui":["响水县"],"binhaixian":["滨海县"],"binhai":["滨海县"],"funingxian":["阜宁县","富宁县"],"sheyangxian":["射阳县"],"sheyang":["射阳县"],"jianhuxian":["建湖县"],"jianhu":["建湖县"],"yanchengjingjijishukaifaqu":["盐城经济技术开发区"],"yanchengjingjijishukaifa":["盐城经济技术开发区"],"dongtaishi":["东台市"],"dongtai":["东台市"],"guanglingqu":["广陵区"],"hanjiangqu":["邗江区","涵江区"],"hanjiang":["邗江区","涵江区"],"jiangdouqu":["江都区"],"jiangdou":["江都区"],"baoyingxian":["宝应县"],"baoying":["宝应县"],"yangzhoujingjijishukaifaqu":["扬州经济技术开发区"],"yangzhoujingjijishukaifa":["扬州经济技术开发区"],"yizhengshi":["仪征市"],"yizheng":["仪征市"],"gaoyoushi":["高邮市"],"gaoyou":["高邮市"],"jingkouqu":["京口区"],"jingkou":["京口区"],"runzhouqu":["润州区"],"runzhou":["润州区"],"dantuqu":["丹徒区"],"dantu":["丹徒区"],"zhenjiangxinqu":["镇江新区"],"zhenjiangxin":["镇江新区"],"danyangshi":["丹阳市"],"danyang":["丹阳市"],"yangzhongshi":["扬中市"],"yangzhong":["扬中市"],"jurongshi":["句容市"],"jurong":["句容市"],"hailingqu":["海陵区"],"hailing":["海陵区"],"gaogangqu":["高港区"],"gaogang":["高港区"],"jiangyanqu":["姜堰区"],"jiangyan":["姜堰区"],"xinghuashi":["兴化市"],"xinghua":["兴化市"],"jingjiangshi":["靖江市"],"jingjiang":["靖江市"],"taixingshi":["泰兴市"],"taixing":["泰兴市"],"suchengqu":["宿城区"],"sucheng":["宿城区"],"suyuqu":["宿豫区"],"suyu":["宿豫区"],"shuyangxian":["沭阳县"],"shuyang":["沭阳县"],"siyangxian":["泗阳县"],"siyang":["泗阳县"],"sihongxian":["泗洪县"],"sihong":["泗洪县"],"suqianjingjijishukaifaqu":["宿迁经济技术开发区"],"suqianjingjijishukaifa":["宿迁经济技术开发区"],"shangchengqu":["上城区"],"shangcheng":["上城区","商城县"],"gongshuqu":["拱墅区"],"gongshu":["拱墅区"],"binjiangqu":["滨江区"],"binjiang":["滨江区"],"xiaoshanqu":["萧山区"],"xiaoshan":["萧山区"],"yuhangqu":["余杭区"],"yuhang":["余杭区"],"fuyangqu":["富阳区"],"linanqu":["临安区"],"linan":["临安区"],"linpingqu":["临平区"],"linping":["临平区"],"qiantangqu":["钱塘区"],"qiantang":["钱塘区"],"tongluxian":["桐庐县"],"tonglu":["桐庐县"],"chunanxian":["淳安县"],"chunan":["淳安县"],"jiandeshi":["建德市"],"jiande":["建德市"],"haishuqu":["海曙区"],"haishu":["海曙区"],"jiangbeiqu":["江北区"],"jiangbei":["江北区"],"beilunqu":["北仑区"],"beilun":["北仑区"],"zhenhaiqu":["镇海区"],"zhenhai":["镇海区"],"fenghuaqu":["奉化区"],"fenghua":["奉化区"],"xiangshanxian":["象山县"],"xiangshan":["象山县","相山区","象山区"],"ninghaixian":["宁海县"],"ninghai":["宁海县"],"yuyaoshi":["余姚市"],"yuyao":["余姚市"],"cixishi":["慈溪市"],"cixi":["慈溪市"],"longwanqu":["龙湾区"],"longwan":["龙湾区"],"ouhaiqu":["瓯海区"],"ouhai":["瓯海区"],"dongtouqu":["洞头区"],"dongtou":["洞头区"],"yongjiaxian":["永嘉县"],"yongjia":["永嘉县"],"pingyangxian":["平阳县"],"pingyang":["平阳县"],"cangnanxian":["苍南县"],"cangnan":["苍南县"],"wenchengxian":["文成县"],"wencheng":["文成县"],"taishunxian":["泰顺县"],"taishun":["泰顺县"],"ruianshi":["瑞安市"],"ruian":["瑞安市"],"leqingshi":["乐清市"],"leqing":["乐清市"],"longgangshi":["龙港市"],"nanhuqu":["南湖区"],"nanhu":["南湖区"],"xiuzhouqu":["秀洲区"],"xiuzhou":["秀洲区"],"jiashanxian":["嘉善县"],"jiashan":["嘉善县"],"haiyanxian":["海盐县","海晏县"],"haiyan":["海盐县","海晏县"],"hainingshi":["海宁市"],"haining":["海宁市"],"pinghushi":["平湖市"],"pinghu":["平湖市"],"tongxiangshi":["桐乡市"],"tongxiang":["桐乡市"],"wuxingqu":["吴兴区"],"wuxing":["吴兴区"],"nanxunqu":["南浔区"],"nanxun":["南浔区"],"deqingxian":["德清县","德庆县"],"deqing":["德清县","德庆县"],"changxingxian":["长兴县"],"changxing":["长兴县"],"anjixian":["安吉县"],"anji":["安吉县"],"yuechengqu":["越城区"],"yuecheng":["越城区"],"keqiaoqu":["柯桥区"],"keqiao":["柯桥区"],"shangyuqu":["上虞区"],"shangyu":["上虞区"],"xinchangxian":["新昌县"],"xinchang":["新昌县"],"zhujishi":["诸暨市"],"zhuji":["诸暨市"],"shengzhoushi":["嵊州市"],"shengzhou":["嵊州市"],"wuchengqu":["婺城区"],"wucheng":["婺城区","武城县"],"jindongqu":["金东区"],"jindong":["金东区"],"pujiangxian":["浦江县","蒲江县"],"pujiang":["浦江县","蒲江县"],"pananxian":["磐安县"],"panan":["磐安县"],"lanxishi":["兰溪市"],"yiwushi":["义乌市"],"yiwu":["义乌市","伊吾县"],"dongyangshi":["东阳市"],"dongyang":["东阳市"],"yongkangshi":["永康市"],"yongkang":["永康市"],"kechengqu":["柯城区"],"kecheng":["柯城区"],"qujiangqu":["衢江区","曲江区"],"qujiang":["衢江区","曲江区"],"changshanxian":["常山县"],"changshan":["常山县"],"kaihuaxian":["开化县"],"kaihua":["开化县"],"longyouxian":["龙游县"],"longyou":["龙游县"],"jiangshanshi":["江山市"],"jiangshan":["江山市"],"dinghaiqu":["定海区"],"dinghai":["定海区"],"daishanxian":["岱山县"],"daishan":["岱山县"],"shengsixian":["嵊泗县"],"shengsi":["嵊泗县"],"jiaojiangqu":["椒江区"],"jiaojiang":["椒江区"],"huangyanqu":["黄岩区"],"huangyan":["黄岩区"],"luqiaoqu":["路桥区"],"luqiao":["路桥区"],"sanmenxian":["三门县"],"sanmen":["三门县"],"tiantaixian":["天台县"],"tiantai":["天台县"],"xianjuxian":["仙居县"],"xianju":["仙居县"],"wenlingshi":["温岭市"],"wenling":["温岭市"],"linhaishi":["临海市"],"linhai":["临海市"],"yuhuanshi":["玉环市"],"yuhuan":["玉环市"],"liandouqu":["莲都区"],"liandou":["莲都区"],"qingtianxian":["青田县"],"qingtian":["青田县"],"jinyunxian":["缙云县"],"jinyun":["缙云县"],"suichangxian":["遂昌县"],"suichang":["遂昌县"],"songyangxian":["松阳县"],"songyang":["松阳县"],"yunhexian":["云和县"],"qingyuanxian":["庆元县"],"jingningshezuzizhixian":["景宁畲族自治县"],"jingningshezuzizhi":["景宁畲族自治县"],"longquanshi":["龙泉市"],"longquan":["龙泉市"],"yaohaiqu":["瑶海区"],"yaohai":["瑶海区"],"luyangqu":["庐阳区"],"luyang":["庐阳区"],"shushanqu":["蜀山区"],"shushan":["蜀山区"],"baohequ":["包河区"],"baohe":["包河区"],"changfengxian":["长丰县"],"changfeng":["长丰县"],"feidongxian":["肥东县"],"feidong":["肥东县"],"feixixian":["肥西县"],"feixi":["肥西县"],"lujiangxian":["庐江县"],"lujiang":["庐江县"],"hefeigaoxinjishuchanyekaifaqu":["合肥高新技术产业开发区"],"hefeigaoxinjishuchanyekaifa":["合肥高新技术产业开发区"],"hefeijingjijishukaifaqu":["合肥经济技术开发区"],"hefeijingjijishukaifa":["合肥经济技术开发区"],"hefeixinzhangaoxinjishuchanyekaifaqu":["合肥新站高新技术产业开发区"],"hefeixinzhangaoxinjishuchanyekaifa":["合肥新站高新技术产业开发区"],"chaohushi":["巢湖市"],"chaohu":["巢湖市"],"jinghuqu":["镜湖区"],"jinghu":["镜湖区"],"jiujiangqu":["鸠江区"],"yijiangqu":["弋江区"],"yijiang":["弋江区"],"wanzhiqu":["湾沚区"],"wanzhi":["湾沚区"],"fanchangqu":["繁昌区"],"fanchang":["繁昌区"],"nanlingxian":["南陵县"],"nanling":["南陵县"],"wuhujingjijishukaifaqu":["芜湖经济技术开发区"],"wuhujingjijishukaifa":["芜湖经济技术开发区"],"anhuiwuhusanshanjingjikaifaqu":["安徽芜湖三山经济开发区"],"anhuiwuhusanshanjingjikaifa":["安徽芜湖三山经济开发区"],"longzihuqu":["龙子湖区"],"longzihu":["龙子湖区"],"bangshanqu":["蚌山区"],"bangshan":["蚌山区"],"yuhuiqu":["禹会区"],"yuhui":["禹会区"],"huaishangqu":["淮上区"],"huaishang":["淮上区"],"huaiyuanxian":["怀远县"],"huaiyuan":["怀远县"],"wuhexian":["五河县"],"wuhe":["五河县"],"guzhenxian":["固镇县"],"guzhen":["固镇县"],"bengbushigaoxinjishukaifaqu":["蚌埠市高新技术开发区"],"bengbushigaoxinjishukaifa":["蚌埠市高新技术开发区"],"bengbushijingjikaifaqu":["蚌埠市经济开发区"],"bengbushijingjikaifa":["蚌埠市经济开发区"],"tianjiaanqu":["田家庵区"],"tianjiaan":["田家庵区"],"xiejiajiqu":["谢家集区"],"xiejiaji":["谢家集区"],"bagongshanqu":["八公山区"],"bagongshan":["八公山区"],"panjiqu":["潘集区"],"panji":["潘集区"],"fengtaixian":["凤台县"],"shouxian":["寿县"],"shou":["寿县"],"huashanqu":["花山区"],"huashan":["花山区"],"yushanqu":["雨山区"],"yushan":["雨山区","玉山县"],"bowangqu":["博望区"],"bowang":["博望区"],"dangtuxian":["当涂县"],"dangtu":["当涂县"],"hanshanxian":["含山县"],"hexian":["和县"],"he":["和县"],"dujiqu":["杜集区"],"duji":["杜集区"],"xiangshanqu":["相山区","象山区"],"lieshanqu":["烈山区"],"lieshan":["烈山区"],"suixixian":["濉溪县","遂溪县"],"suixi":["濉溪县","遂溪县"],"tongguanqu":["铜官区"],"tongguan":["铜官区","潼关县"],"yianqu":["义安区"],"zongyangxian":["枞阳县"],"zongyang":["枞阳县"],"yingjiangqu":["迎江区"],"yingjiang":["迎江区","盈江县"],"daguanqu":["大观区"],"daguan":["大观区","大关县"],"yixiuqu":["宜秀区"],"yixiu":["宜秀区"],"huainingxian":["怀宁县"],"huaining":["怀宁县"],"taihuxian":["太湖县"],"taihu":["太湖县"],"susongxian":["宿松县"],"susong":["宿松县"],"wangjiangxian":["望江县"],"wangjiang":["望江县"],"yuexixian":["岳西县","越西县"],"yuexi":["岳西县","越西县"],"anhuianqingjingjikaifaqu":["安徽安庆经济开发区"],"anhuianqingjingjikaifa":["安徽安庆经济开发区"],"tongchengshi":["桐城市"],"tongcheng":["桐城市","通城县"],"qianshanshi":["潜山市"],"tunxiqu":["屯溪区"],"tunxi":["屯溪区"],"huangshanqu":["黄山区"],"huizhouqu":["徽州区"],"xiuningxian":["休宁县"],"xiuning":["休宁县"],"qimenxian":["祁门县"],"qimen":["祁门县"],"langyaqu":["琅琊区"],"langya":["琅琊区"],"nanqiaoqu":["南谯区"],"nanqiao":["南谯区"],"laianxian":["来安县"],"laian":["来安县"],"quanjiaoxian":["全椒县"],"quanjiao":["全椒县"],"dingyuanxian":["定远县"],"dingyuan":["定远县"],"fengyangxian":["凤阳县"],"fengyang":["凤阳县"],"zhongxinsuchugaoxinjishuchanyekaifaqu":["中新苏滁高新技术产业开发区"],"zhongxinsuchugaoxinjishuchanyekaifa":["中新苏滁高新技术产业开发区"],"chuzhoujingjijishukaifaqu":["滁州经济技术开发区"],"chuzhoujingjijishukaifa":["滁州经济技术开发区"],"tianchangshi":["天长市"],"tianchang":["天长市"],"mingguangshi":["明光市"],"mingguang":["明光市"],"yingzhouqu":["颍州区"],"yingzhou":["颍州区"],"yingdongqu":["颍东区"],"yingdong":["颍东区"],"yingquanqu":["颍泉区"],"yingquan":["颍泉区"],"linquanxian":["临泉县"],"linquan":["临泉县"],"taihexian":["太和县","泰和县"],"funanxian":["阜南县"],"funan":["阜南县"],"yingshangxian":["颍上县"],"yingshang":["颍上县"],"fuyanghefeixiandaichanyeyuanqu":["阜阳合肥现代产业园区"],"fuyanghefeixiandaichanyeyuan":["阜阳合肥现代产业园区"],"fuyangjingjijishukaifaqu":["阜阳经济技术开发区"],"fuyangjingjijishukaifa":["阜阳经济技术开发区"],"jieshoushi":["界首市"],"jieshou":["界首市"],"yongqiaoqu":["埇桥区"],"yongqiao":["埇桥区"],"dangshanxian":["砀山县"],"dangshan":["砀山县"],"xiaoxian":["萧县"],"xiao":["萧县"],"lingbixian":["灵璧县"],"lingbi":["灵璧县"],"sixian":["泗县"],"si":["泗县"],"suzhoumaanshanxiandaichanyeyuanqu":["宿州马鞍山现代产业园区"],"suzhoumaanshanxiandaichanyeyuan":["宿州马鞍山现代产业园区"],"suzhoujingjijishukaifaqu":["宿州经济技术开发区"],"suzhoujingjijishukaifa":["宿州经济技术开发区"],"jinanqu":["金安区","晋安区"],"yuan":["裕安区"],"yejiqu":["叶集区"],"yeji":["叶集区"],"huoqiuxian":["霍邱县"],"huoqiu":["霍邱县"],"shuchengxian":["舒城县"],"shucheng":["舒城县"],"jinzhaixian":["金寨县"],"jinzhai":["金寨县"],"huoshanxian":["霍山县"],"huoshan":["霍山县"],"qiaochengqu":["谯城区"],"qiaocheng":["谯城区"],"woyangxian":["涡阳县"],"woyang":["涡阳县"],"mengchengxian":["蒙城县"],"mengcheng":["蒙城县"],"lixinxian":["利辛县"],"lixin":["利辛县"],"guichiqu":["贵池区"],"guichi":["贵池区"],"dongzhixian":["东至县"],"dongzhi":["东至县"],"shitaixian":["石台县"],"shitai":["石台县"],"qingyangxian":["青阳县"],"xuanzhouqu":["宣州区"],"xuanzhou":["宣州区"],"langxixian":["郎溪县"],"langxi":["郎溪县"],"jixixian":["绩溪县"],"jingdexian":["旌德县"],"jingde":["旌德县"],"xuanchengshijingjikaifaqu":["宣城市经济开发区"],"xuanchengshijingjikaifa":["宣城市经济开发区"],"ningguoshi":["宁国市"],"ningguo":["宁国市"],"guangdeshi":["广德市"],"guangde":["广德市"],"taijiangqu":["台江区"],"taijiang":["台江区","台江县"],"cangshanqu":["仓山区"],"cangshan":["仓山区"],"maweiqu":["马尾区"],"mawei":["马尾区"],"changlequ":["长乐区"],"changle":["长乐区","昌乐县"],"minhouxian":["闽侯县"],"minhou":["闽侯县"],"lianjiangxian":["连江县"],"lianjiang":["连江县","廉江市"],"luoyuanxian":["罗源县"],"luoyuan":["罗源县"],"minqingxian":["闽清县"],"minqing":["闽清县"],"yongtaixian":["永泰县"],"yongtai":["永泰县"],"pingtanxian":["平潭县"],"pingtan":["平潭县"],"fuqingshi":["福清市"],"fuqing":["福清市"],"simingqu":["思明区"],"siming":["思明区"],"haicangqu":["海沧区"],"haicang":["海沧区"],"huliqu":["湖里区"],"huli":["湖里区"],"jimeiqu":["集美区"],"jimei":["集美区"],"tonganqu":["同安区"],"tongan":["同安区"],"xianganqu":["翔安区"],"xiangan":["翔安区"],"chengxiangqu":["城厢区"],"chengxiang":["城厢区"],"lichengqu":["荔城区","鲤城区","历城区"],"xiuyuqu":["秀屿区"],"xiuyu":["秀屿区"],"xianyouxian":["仙游县"],"xianyou":["仙游县"],"sanyuanqu":["三元区"],"sanyuan":["三元区","三原县"],"shaxianqu":["沙县区"],"shaxian":["沙县区"],"mingxixian":["明溪县"],"mingxi":["明溪县"],"qingliuxian":["清流县"],"qingliu":["清流县"],"ninghuaxian":["宁化县"],"ninghua":["宁化县"],"datianxian":["大田县"],"datian":["大田县"],"youxixian":["尤溪县"],"youxi":["尤溪县"],"jianglexian":["将乐县"],"jiangle":["将乐县"],"tainingxian":["泰宁县"],"taining":["泰宁县"],"jianningxian":["建宁县"],"jianning":["建宁县"],"yonganshi":["永安市"],"yongan":["永安市"],"fengzequ":["丰泽区"],"fengze":["丰泽区"],"luojiangqu":["洛江区","罗江区"],"luojiang":["洛江区","罗江区"],"quangangqu":["泉港区"],"quangang":["泉港区"],"huianxian":["惠安县"],"huian":["惠安县"],"anxixian":["安溪县"],"anxi":["安溪县"],"yongchunxian":["永春县"],"yongchun":["永春县"],"dehuaxian":["德化县"],"dehua":["德化县"],"jinmenxian":["金门县"],"jinmen":["金门县"],"shishishi":["石狮市"],"shishi":["石狮市"],"jinjiangshi":["晋江市"],"jinjiang":["晋江市","锦江区"],"nananshi":["南安市"],"nanan":["南安市","南岸区"],"longwenqu":["龙文区"],"longwen":["龙文区"],"longhaiqu":["龙海区"],"longhai":["龙海区"],"changtaiqu":["长泰区"],"changtai":["长泰区"],"yunxiaoxian":["云霄县"],"yunxiao":["云霄县"],"zhangpuxian":["漳浦县"],"zhangpu":["漳浦县"],"zhaoanxian":["诏安县"],"zhaoan":["诏安县"],"dongshanxian":["东山县"],"nanjingxian":["南靖县"],"pinghexian":["平和县"],"pinghe":["平和县"],"huaanxian":["华安县"],"huaan":["华安县"],"yanpingqu":["延平区"],"yanping":["延平区"],"jianyangqu":["建阳区"],"jianyang":["建阳区","简阳市"],"shunchangxian":["顺昌县"],"shunchang":["顺昌县"],"puchengxian":["浦城县","蒲城县"],"pucheng":["浦城县","蒲城县"],"guangzexian":["光泽县"],"guangze":["光泽县"],"songxixian":["松溪县"],"songxi":["松溪县"],"zhenghexian":["政和县"],"zhenghe":["政和县"],"shaowushi":["邵武市"],"shaowu":["邵武市"],"wuyishanshi":["武夷山市"],"wuyishan":["武夷山市"],"jianoushi":["建瓯市"],"jianou":["建瓯市"],"xinluoqu":["新罗区"],"xinluo":["新罗区"],"yongdingqu":["永定区"],"yongding":["永定区"],"changtingxian":["长汀县"],"changting":["长汀县"],"shanghangxian":["上杭县"],"shanghang":["上杭县"],"wupingxian":["武平县"],"wuping":["武平县"],"lianchengxian":["连城县"],"liancheng":["连城县"],"zhangpingshi":["漳平市"],"zhangping":["漳平市"],"jiaochengqu":["蕉城区"],"xiapuxian":["霞浦县"],"xiapu":["霞浦县"],"gutianxian":["古田县"],"gutian":["古田县"],"pingnanxian":["屏南县","平南县"],"pingnan":["屏南县","平南县"],"shouningxian":["寿宁县"],"shouning":["寿宁县"],"zhouningxian":["周宁县"],"zhouning":["周宁县"],"zherongxian":["柘荣县"],"zherong":["柘荣县"],"fuanshi":["福安市"],"fuan":["福安市"],"fudingshi":["福鼎市"],"fuding":["福鼎市"],"donghuqu":["东湖区"],"donghu":["东湖区"],"qingyunpuqu":["青云谱区"],"qingyunpu":["青云谱区"],"qingshanhuqu":["青山湖区"],"qingshanhu":["青山湖区"],"xinjianqu":["新建区"],"xinjian":["新建区"],"honggutanqu":["红谷滩区"],"honggutan":["红谷滩区"],"nanchangxian":["南昌县"],"anyixian":["安义县"],"anyi":["安义县"],"jinxianxian":["进贤县"],"jinxian":["进贤县"],"changjiangqu":["昌江区"],"changjiang":["昌江区"],"zhushanqu":["珠山区"],"zhushan":["珠山区","竹山县"],"fuliangxian":["浮梁县"],"fuliang":["浮梁县"],"lepingshi":["乐平市"],"leping":["乐平市"],"anyuanqu":["安源区"],"anyuan":["安源区","安远县"],"xiangdongqu":["湘东区"],"xiangdong":["湘东区"],"lianhuaxian":["莲花县"],"lianhua":["莲花县"],"shanglixian":["上栗县"],"shangli":["上栗县"],"luxixian":["芦溪县","泸溪县","泸西县"],"luxi":["芦溪县","泸溪县","泸西县"],"lianxiqu":["濂溪区"],"lianxi":["濂溪区"],"xunyangqu":["浔阳区"],"xunyang":["浔阳区","旬阳市"],"chaisangqu":["柴桑区"],"chaisang":["柴桑区"],"wuningxian":["武宁县"],"wuning":["武宁县"],"xiushuixian":["修水县"],"xiushui":["修水县"],"yongxiuxian":["永修县"],"yongxiu":["永修县"],"deanxian":["德安县"],"dean":["德安县"],"douchangxian":["都昌县"],"douchang":["都昌县"],"hukouxian":["湖口县"],"hukou":["湖口县"],"pengzexian":["彭泽县"],"pengze":["彭泽县"],"ruichangshi":["瑞昌市"],"ruichang":["瑞昌市"],"gongqingchengshi":["共青城市"],"gongqingcheng":["共青城市"],"lushanshi":["庐山市"],"lushan":["庐山市","鲁山县","芦山县"],"yushuiqu":["渝水区"],"yushui":["渝水区"],"fenyixian":["分宜县"],"fenyi":["分宜县"],"yuehuqu":["月湖区"],"yuehu":["月湖区"],"yujiangqu":["余江区"],"yujiang":["余江区"],"guixishi":["贵溪市"],"guixi":["贵溪市"],"zhanggongqu":["章贡区"],"zhanggong":["章贡区"],"nankangqu":["南康区"],"nankang":["南康区"],"ganxianqu":["赣县区"],"ganxian":["赣县区"],"xinfengxian":["信丰县","新丰县"],"xinfeng":["信丰县","新丰县"],"dayuxian":["大余县"],"dayu":["大余县"],"shangyouxian":["上犹县"],"shangyou":["上犹县"],"chongyixian":["崇义县"],"chongyi":["崇义县"],"anyuanxian":["安远县"],"dingnanxian":["定南县"],"dingnan":["定南县"],"quannanxian":["全南县"],"quannan":["全南县"],"ningdouxian":["宁都县"],"ningdou":["宁都县"],"yudouxian":["于都县"],"yudou":["于都县"],"xingguoxian":["兴国县"],"xingguo":["兴国县"],"huichangxian":["会昌县"],"huichang":["会昌县"],"xunwuxian":["寻乌县"],"xunwu":["寻乌县"],"shichengxian":["石城县"],"shicheng":["石城县"],"ruijinshi":["瑞金市"],"ruijin":["瑞金市"],"jianxian":["吉安县"],"jishuixian":["吉水县"],"jishui":["吉水县"],"xiajiangxian":["峡江县"],"xiajiang":["峡江县"],"xinganxian":["新干县","兴安县"],"yongfengxian":["永丰县"],"yongfeng":["永丰县"],"suichuanxian":["遂川县"],"suichuan":["遂川县"],"wananxian":["万安县"],"wanan":["万安县"],"anfuxian":["安福县"],"anfu":["安福县"],"yongxinxian":["永新县"],"yongxin":["永新县"],"jinggangshanshi":["井冈山市"],"jinggangshan":["井冈山市"],"yuanzhouqu":["袁州区","原州区"],"yuanzhou":["袁州区","原州区"],"fengxinxian":["奉新县"],"fengxin":["奉新县"],"wanzaixian":["万载县"],"wanzai":["万载县"],"shanggaoxian":["上高县"],"shanggao":["上高县"],"yifengxian":["宜丰县"],"yifeng":["宜丰县"],"jinganxian":["靖安县"],"tongguxian":["铜鼓县"],"tonggu":["铜鼓县"],"zhangshushi":["樟树市"],"zhangshu":["樟树市"],"gaoanshi":["高安市"],"gaoan":["高安市"],"linchuanqu":["临川区"],"linchuan":["临川区"],"dongxiangqu":["东乡区"],"dongxiang":["东乡区"],"nanchengxian":["南城县"],"nancheng":["南城县"],"lichuanxian":["黎川县"],"lichuan":["黎川县","利川市"],"nanfengxian":["南丰县"],"nanfeng":["南丰县"],"chongrenxian":["崇仁县"],"chongren":["崇仁县"],"leanxian":["乐安县"],"lean":["乐安县"],"yihuangxian":["宜黄县"],"yihuang":["宜黄县"],"jinxixian":["金溪县"],"jinxi":["金溪县"],"zixixian":["资溪县"],"zixi":["资溪县"],"guangchangxian":["广昌县"],"guangchang":["广昌县"],"xinzhouqu":["信州区","新洲区"],"guangfengqu":["广丰区"],"guangfeng":["广丰区"],"guangxinqu":["广信区"],"guangxin":["广信区"],"yushanxian":["玉山县"],"hengfengxian":["横峰县"],"hengfeng":["横峰县"],"yiyangxian":["弋阳县","宜阳县"],"yuganxian":["余干县"],"yugan":["余干县"],"poyangxian":["鄱阳县"],"poyang":["鄱阳县"],"wannianxian":["万年县"],"wannian":["万年县"],"dexingshi":["德兴市"],"dexing":["德兴市"],"lixiaqu":["历下区"],"lixia":["历下区"],"shizhongqu":["市中区"],"shizhong":["市中区"],"tianqiaoqu":["天桥区"],"tianqiao":["天桥区"],"changqingqu":["长清区"],"changqing":["长清区"],"zhangqiuqu":["章丘区"],"zhangqiu":["章丘区"],"jiyangqu":["济阳区","吉阳区"],"jiyang":["济阳区","吉阳区"],"laiwuqu":["莱芜区"],"laiwu":["莱芜区"],"gangchengqu":["钢城区"],"gangcheng":["钢城区"],"pingyinxian":["平阴县"],"pingyin":["平阴县"],"shanghexian":["商河县"],"shanghe":["商河县"],"jinangaoxinjishuchanyekaifaqu":["济南高新技术产业开发区"],"jinangaoxinjishuchanyekaifa":["济南高新技术产业开发区"],"shinanqu":["市南区"],"shinan":["市南区"],"shibeiqu":["市北区"],"shibei":["市北区"],"huangdaoqu":["黄岛区"],"huangdao":["黄岛区"],"laoshanqu":["崂山区"],"laoshan":["崂山区"],"licangqu":["李沧区"],"licang":["李沧区"],"chengyangqu":["城阳区"],"chengyang":["城阳区"],"jimoqu":["即墨区"],"jimo":["即墨区"],"jiaozhoushi":["胶州市"],"jiaozhou":["胶州市"],"pingdushi":["平度市"],"pingdu":["平度市"],"laixishi":["莱西市"],"laixi":["莱西市"],"zichuanqu":["淄川区"],"zichuan":["淄川区"],"zhangdianqu":["张店区"],"zhangdian":["张店区"],"boshanqu":["博山区"],"boshan":["博山区"],"linziqu":["临淄区"],"linzi":["临淄区"],"zhoucunqu":["周村区"],"zhoucun":["周村区"],"huantaixian":["桓台县"],"huantai":["桓台县"],"gaoqingxian":["高青县"],"gaoqing":["高青县"],"yiyuanxian":["沂源县"],"yiyuan":["沂源县"],"xuechengqu":["薛城区"],"xuecheng":["薛城区"],"yichengqu":["峄城区","驿城区"],"taierzhuangqu":["台儿庄区"],"taierzhuang":["台儿庄区"],"shantingqu":["山亭区"],"shanting":["山亭区"],"tengzhoushi":["滕州市"],"tengzhou":["滕州市"],"dongyingqu":["东营区"],"hekouqu":["河口区"],"hekou":["河口区"],"kenliqu":["垦利区"],"kenli":["垦利区"],"lijinxian":["利津县"],"lijin":["利津县"],"guangraoxian":["广饶县"],"guangrao":["广饶县"],"dongyingjingjijishukaifaqu":["东营经济技术开发区"],"dongyingjingjijishukaifa":["东营经济技术开发区"],"dongyinggangjingjikaifaqu":["东营港经济开发区"],"dongyinggangjingjikaifa":["东营港经济开发区"],"zhifuqu":["芝罘区"],"zhifu":["芝罘区"],"fushanqu":["福山区"],"mupingqu":["牟平区"],"muping":["牟平区"],"laishanqu":["莱山区"],"laishan":["莱山区"],"penglaiqu":["蓬莱区"],"penglai":["蓬莱区"],"yantaigaoxinjishuchanyekaifaqu":["烟台高新技术产业开发区"],"yantaigaoxinjishuchanyekaifa":["烟台高新技术产业开发区"],"yantaijingjijishukaifaqu":["烟台经济技术开发区"],"yantaijingjijishukaifa":["烟台经济技术开发区"],"longkoushi":["龙口市"],"longkou":["龙口市"],"laiyangshi":["莱阳市"],"laiyang":["莱阳市"],"laizhoushi":["莱州市"],"laizhou":["莱州市"],"zhaoyuanshi":["招远市"],"qixiashi":["栖霞市"],"haiyangshi":["海阳市"],"haiyang":["海阳市"],"weichengqu":["潍城区","渭城区"],"weicheng":["潍城区","渭城区"],"hantingqu":["寒亭区"],"hanting":["寒亭区"],"fangziqu":["坊子区"],"fangzi":["坊子区"],"kuiwenqu":["奎文区"],"kuiwen":["奎文区"],"linquxian":["临朐县"],"linqu":["临朐县"],"changlexian":["昌乐县"],"weifangbinhaijingjijishukaifaqu":["潍坊滨海经济技术开发区"],"weifangbinhaijingjijishukaifa":["潍坊滨海经济技术开发区"],"qingzhoushi":["青州市"],"qingzhou":["青州市"],"zhuchengshi":["诸城市"],"zhucheng":["诸城市"],"shouguangshi":["寿光市"],"shouguang":["寿光市"],"anqiushi":["安丘市"],"anqiu":["安丘市"],"gaomishi":["高密市"],"gaomi":["高密市"],"changyishi":["昌邑市"],"renchengqu":["任城区"],"rencheng":["任城区"],"yanzhouqu":["兖州区"],"yanzhou":["兖州区"],"weishanxian":["微山县"],"weishan":["微山县"],"yutaixian":["鱼台县"],"yutai":["鱼台县"],"jinxiangxian":["金乡县"],"jinxiang":["金乡县"],"jiaxiangxian":["嘉祥县"],"jiaxiang":["嘉祥县"],"wenshangxian":["汶上县"],"wenshang":["汶上县"],"sishuixian":["泗水县"],"sishui":["泗水县"],"liangshanxian":["梁山县"],"liangshan":["梁山县"],"jininggaoxinjishuchanyekaifaqu":["济宁高新技术产业开发区"],"jininggaoxinjishuchanyekaifa":["济宁高新技术产业开发区"],"qufushi":["曲阜市"],"qufu":["曲阜市"],"zouchengshi":["邹城市"],"zoucheng":["邹城市"],"taishanqu":["泰山区"],"taishan":["泰山区","台山市"],"daiyuequ":["岱岳区"],"daiyue":["岱岳区"],"ningyangxian":["宁阳县"],"ningyang":["宁阳县"],"dongpingxian":["东平县"],"dongping":["东平县"],"xintaishi":["新泰市"],"xintai":["新泰市"],"feichengshi":["肥城市"],"feicheng":["肥城市"],"huancuiqu":["环翠区"],"huancui":["环翠区"],"wendengqu":["文登区"],"wendeng":["文登区"],"weihaihuojugaojishuchanyekaifaqu":["威海火炬高技术产业开发区"],"weihaihuojugaojishuchanyekaifa":["威海火炬高技术产业开发区"],"weihaijingjijishukaifaqu":["威海经济技术开发区"],"weihaijingjijishukaifa":["威海经济技术开发区"],"weihailingangjingjijishukaifaqu":["威海临港经济技术开发区"],"weihailingangjingjijishukaifa":["威海临港经济技术开发区"],"rongchengshi":["荣成市"],"rushanshi":["乳山市"],"rushan":["乳山市"],"donggangqu":["东港区"],"lanshanqu":["岚山区","兰山区"],"lanshan":["岚山区","兰山区","蓝山县"],"wulianxian":["五莲县"],"wulian":["五莲县"],"juxian":["莒县"],"ju":["莒县"],"rizhaojingjijishukaifaqu":["日照经济技术开发区"],"rizhaojingjijishukaifa":["日照经济技术开发区"],"luozhuangqu":["罗庄区"],"luozhuang":["罗庄区"],"yinanxian":["沂南县"],"yinan":["沂南县"],"tanchengxian":["郯城县"],"tancheng":["郯城县"],"yishuixian":["沂水县"],"yishui":["沂水县"],"lanlingxian":["兰陵县"],"lanling":["兰陵县"],"feixian":["费县"],"fei":["费县"],"pingyixian":["平邑县"],"pingyi":["平邑县"],"junanxian":["莒南县"],"junan":["莒南县"],"mengyinxian":["蒙阴县"],"mengyin":["蒙阴县"],"linshuxian":["临沭县"],"linshu":["临沭县"],"linyigaoxinjishuchanyekaifaqu":["临沂高新技术产业开发区"],"linyigaoxinjishuchanyekaifa":["临沂高新技术产业开发区"],"dechengqu":["德城区"],"decheng":["德城区"],"lingchengqu":["陵城区"],"lingcheng":["陵城区"],"qingyunxian":["庆云县"],"qingyun":["庆云县"],"qihexian":["齐河县"],"qihe":["齐河县"],"pingyuanxian":["平原县","平远县"],"pingyuan":["平原县","平远县"],"xiajinxian":["夏津县"],"xiajin":["夏津县"],"wuchengxian":["武城县"],"dezhoutianquxinqu":["德州天衢新区"],"dezhoutianquxin":["德州天衢新区"],"lelingshi":["乐陵市"],"leling":["乐陵市"],"yuchengshi":["禹城市"],"yucheng":["禹城市","虞城县","雨城区"],"dongchangfuqu":["东昌府区"],"dongchangfu":["东昌府区"],"chipingqu":["茌平区"],"chiping":["茌平区"],"yangguxian":["阳谷县"],"yanggu":["阳谷县"],"shenxian":["莘县"],"shen":["莘县"],"dongexian":["东阿县"],"donge":["东阿县"],"gaotangxian":["高唐县"],"gaotang":["高唐县"],"linqingshi":["临清市"],"linqing":["临清市"],"binchengqu":["滨城区"],"bincheng":["滨城区"],"zhanhuaqu":["沾化区"],"zhanhua":["沾化区"],"huiminxian":["惠民县"],"yangxinxian":["阳信县","阳新县"],"yangxin":["阳信县","阳新县"],"wudixian":["无棣县"],"wudi":["无棣县"],"boxingxian":["博兴县"],"boxing":["博兴县"],"zoupingshi":["邹平市"],"zouping":["邹平市"],"mudanqu":["牡丹区"],"mudan":["牡丹区"],"dingtaoqu":["定陶区"],"dingtao":["定陶区"],"caoxian":["曹县"],"cao":["曹县"],"danxian":["单县"],"dan":["单县"],"chengwuxian":["成武县"],"chengwu":["成武县"],"juyexian":["巨野县"],"juye":["巨野县"],"yunchengxian":["郓城县"],"juanchengxian":["鄄城县"],"juancheng":["鄄城县"],"dongmingxian":["东明县"],"dongming":["东明县"],"hezejingjijishukaifaqu":["菏泽经济技术开发区"],"hezejingjijishukaifa":["菏泽经济技术开发区"],"hezegaoxinjishukaifaqu":["菏泽高新技术开发区"],"hezegaoxinjishukaifa":["菏泽高新技术开发区"],"zhongyuanqu":["中原区"],"zhongyuan":["中原区"],"erqiqu":["二七区"],"erqi":["二七区"],"guanchenghuizuqu":["管城回族区"],"guanchenghuizu":["管城回族区"],"jinshuiqu":["金水区"],"jinshui":["金水区"],"shangjiequ":["上街区"],"shangjie":["上街区"],"huijiqu":["惠济区"],"huiji":["惠济区"],"zhongmuxian":["中牟县"],"zhongmu":["中牟县"],"zhengzhoujingjijishukaifaqu":["郑州经济技术开发区"],"zhengzhoujingjijishukaifa":["郑州经济技术开发区"],"zhengzhougaoxinjishuchanyekaifaqu":["郑州高新技术产业开发区"],"zhengzhougaoxinjishuchanyekaifa":["郑州高新技术产业开发区"],"zhengzhouhangkonggangjingjizongheshiyanqu":["郑州航空港经济综合实验区"],"zhengzhouhangkonggangjingjizongheshiyan":["郑州航空港经济综合实验区"],"gongyishi":["巩义市"],"gongyi":["巩义市"],"xingyangshi":["荥阳市"],"xingyang":["荥阳市"],"xinmishi":["新密市"],"xinmi":["新密市"],"xinzhengshi":["新郑市"],"xinzheng":["新郑市"],"dengfengshi":["登封市"],"dengfeng":["登封市"],"longtingqu":["龙亭区"],"longting":["龙亭区"],"shunhehuizuqu":["顺河回族区"],"shunhehuizu":["顺河回族区"],"yuwangtaiqu":["禹王台区"],"yuwangtai":["禹王台区"],"xiangfuqu":["祥符区"],"xiangfu":["祥符区"],"tongxuxian":["通许县"],"tongxu":["通许县"],"weishixian":["尉氏县"],"weishi":["尉氏县"],"lankaoxian":["兰考县"],"lankao":["兰考县"],"laochengqu":["老城区"],"laocheng":["老城区"],"xigongqu":["西工区"],"xigong":["西工区"],"chanhehuizuqu":["瀍河回族区"],"chanhehuizu":["瀍河回族区"],"jianxiqu":["涧西区"],"jianxi":["涧西区"],"yanshiqu":["偃师区"],"yanshi":["偃师区"],"mengjinqu":["孟津区"],"mengjin":["孟津区"],"luolongqu":["洛龙区"],"luolong":["洛龙区","洛隆县"],"xinanxian":["新安县"],"xinan":["新安县"],"luanchuanxian":["栾川县"],"luanchuan":["栾川县"],"songxian":["嵩县"],"song":["嵩县"],"ruyangxian":["汝阳县"],"ruyang":["汝阳县"],"luoningxian":["洛宁县"],"luoning":["洛宁县"],"yichuanxian":["伊川县","宜川县"],"yichuan":["伊川县","宜川县"],"luoyanggaoxinjishuchanyekaifaqu":["洛阳高新技术产业开发区"],"luoyanggaoxinjishuchanyekaifa":["洛阳高新技术产业开发区"],"weidongqu":["卫东区"],"weidong":["卫东区"],"shilongqu":["石龙区"],"shilong":["石龙区"],"zhanhequ":["湛河区"],"zhanhe":["湛河区"],"baofengxian":["宝丰县"],"baofeng":["宝丰县"],"yexian":["叶县"],"ye":["叶县"],"lushanxian":["鲁山县","芦山县"],"jiaxian":["郏县","佳县"],"jia":["郏县","佳县"],"pingdingshangaoxinjishuchanyekaifaqu":["平顶山高新技术产业开发区"],"pingdingshangaoxinjishuchanyekaifa":["平顶山高新技术产业开发区"],"pingdingshanshichengxiangyitihuashifanqu":["平顶山市城乡一体化示范区"],"pingdingshanshichengxiangyitihuashifan":["平顶山市城乡一体化示范区"],"wugangshi":["舞钢市","武冈市"],"wugang":["舞钢市","武冈市"],"ruzhoushi":["汝州市"],"ruzhou":["汝州市"],"wenfengqu":["文峰区"],"wenfeng":["文峰区"],"beiguanqu":["北关区"],"beiguan":["北关区"],"yindouqu":["殷都区"],"yindou":["殷都区"],"longanqu":["龙安区"],"longan":["龙安区","隆安县"],"anyangxian":["安阳县"],"tangyinxian":["汤阴县"],"tangyin":["汤阴县"],"huaxian":["滑县"],"hua":["滑县"],"neihuangxian":["内黄县"],"neihuang":["内黄县"],"anyanggaoxinjishuchanyekaifaqu":["安阳高新技术产业开发区"],"anyanggaoxinjishuchanyekaifa":["安阳高新技术产业开发区"],"linzhoushi":["林州市"],"linzhou":["林州市","林周县"],"heshanqu":["鹤山区","赫山区"],"heshan":["鹤山区","赫山区","鹤山市","合山市"],"shanchengqu":["山城区"],"shancheng":["山城区"],"qibinqu":["淇滨区"],"qibin":["淇滨区"],"junxian":["浚县"],"jun":["浚县"],"hebijingjijishukaifaqu":["鹤壁经济技术开发区"],"hebijingjijishukaifa":["鹤壁经济技术开发区"],"hongqiqu":["红旗区"],"hongqi":["红旗区"],"weibinqu":["卫滨区","渭滨区"],"weibin":["卫滨区","渭滨区"],"fengquanqu":["凤泉区"],"fengquan":["凤泉区"],"muyequ":["牧野区"],"muye":["牧野区"],"xinxiangxian":["新乡县"],"huojiaxian":["获嘉县"],"huojia":["获嘉县"],"yuanyangxian":["原阳县","元阳县"],"yuanyang":["原阳县","元阳县"],"yanjinxian":["延津县","盐津县"],"yanjin":["延津县","盐津县"],"fengqiuxian":["封丘县"],"fengqiu":["封丘县"],"xinxianggaoxinjishuchanyekaifaqu":["新乡高新技术产业开发区"],"xinxianggaoxinjishuchanyekaifa":["新乡高新技术产业开发区"],"xinxiangjingjijishukaifaqu":["新乡经济技术开发区"],"xinxiangjingjijishukaifa":["新乡经济技术开发区"],"xinxiangshipingyuanchengxiangyitihuashifanqu":["新乡市平原城乡一体化示范区"],"xinxiangshipingyuanchengxiangyitihuashifan":["新乡市平原城乡一体化示范区"],"weihuishi":["卫辉市"],"weihui":["卫辉市"],"huixianshi":["辉县市"],"huixian":["辉县市","徽县"],"changyuanshi":["长垣市"],"changyuan":["长垣市"],"jiefangqu":["解放区"],"jiefang":["解放区"],"zhongzhanqu":["中站区"],"zhongzhan":["中站区"],"macunqu":["马村区"],"macun":["马村区"],"shanyangqu":["山阳区"],"shanyang":["山阳区","山阳县"],"xiuwuxian":["修武县"],"xiuwu":["修武县"],"boaixian":["博爱县"],"boai":["博爱县"],"wuzhixian":["武陟县"],"wuzhi":["武陟县"],"wenxian":["温县","文县"],"wen":["温县","文县"],"jiaozuochengxiangyitihuashifanqu":["焦作城乡一体化示范区"],"jiaozuochengxiangyitihuashifan":["焦作城乡一体化示范区"],"qinyangshi":["沁阳市"],"qinyang":["沁阳市"],"mengzhoushi":["孟州市"],"mengzhou":["孟州市"],"hualongqu":["华龙区"],"hualong":["华龙区"],"qingfengxian":["清丰县"],"qingfeng":["清丰县"],"nanlexian":["南乐县"],"nanle":["南乐县"],"fanxian":["范县"],"fan":["范县"],"taiqianxian":["台前县"],"taiqian":["台前县"],"puyangxian":["濮阳县"],"henanpuyanggongyeyuanqu":["河南濮阳工业园区"],"henanpuyanggongyeyuan":["河南濮阳工业园区"],"puyangjingjijishukaifaqu":["濮阳经济技术开发区"],"puyangjingjijishukaifa":["濮阳经济技术开发区"],"weidouqu":["魏都区"],"weidou":["魏都区"],"jiananqu":["建安区"],"jianan":["建安区"],"yanlingxian":["鄢陵县","炎陵县"],"yanling":["鄢陵县","炎陵县"],"xiangchengxian":["襄城县","乡城县"],"xuchangjingjijishukaifaqu":["许昌经济技术开发区"],"xuchangjingjijishukaifa":["许昌经济技术开发区"],"yuzhoushi":["禹州市"],"yuzhou":["禹州市","玉州区"],"changgeshi":["长葛市"],"changge":["长葛市"],"yuanhuiqu":["源汇区"],"yuanhui":["源汇区"],"yanchengqu":["郾城区"],"zhaolingqu":["召陵区"],"zhaoling":["召陵区"],"wuyangxian":["舞阳县"],"wuyang":["舞阳县"],"linyingxian":["临颍县"],"linying":["临颍县"],"luohejingjijishukaifaqu":["漯河经济技术开发区"],"luohejingjijishukaifa":["漯河经济技术开发区"],"hubinqu":["湖滨区"],"hubin":["湖滨区"],"shanzhouqu":["陕州区"],"shanzhou":["陕州区"],"mianchixian":["渑池县"],"mianchi":["渑池县"],"lushixian":["卢氏县"],"lushi":["卢氏县"],"henansanmenxiajingjikaifaqu":["河南三门峡经济开发区"],"henansanmenxiajingjikaifa":["河南三门峡经济开发区"],"yimashi":["义马市"],"yima":["义马市"],"lingbaoshi":["灵宝市"],"lingbao":["灵宝市"],"wanchengqu":["宛城区"],"wancheng":["宛城区"],"wolongqu":["卧龙区"],"wolong":["卧龙区"],"nanzhaoxian":["南召县"],"nanzhao":["南召县"],"fangchengxian":["方城县"],"fangcheng":["方城县","防城区"],"xixiaxian":["西峡县"],"xixia":["西峡县","西夏区"],"zhenpingxian":["镇平县","镇坪县"],"zhenping":["镇平县","镇坪县"],"neixiangxian":["内乡县"],"neixiang":["内乡县"],"xichuanxian":["淅川县"],"xichuan":["淅川县"],"sheqixian":["社旗县"],"sheqi":["社旗县"],"tanghexian":["唐河县"],"tanghe":["唐河县"],"xinyexian":["新野县"],"xinye":["新野县"],"tongbaixian":["桐柏县"],"tongbai":["桐柏县"],"nanyanggaoxinjishuchanyekaifaqu":["南阳高新技术产业开发区"],"nanyanggaoxinjishuchanyekaifa":["南阳高新技术产业开发区"],"nanyangshichengxiangyitihuashifanqu":["南阳市城乡一体化示范区"],"nanyangshichengxiangyitihuashifan":["南阳市城乡一体化示范区"],"dengzhoushi":["邓州市"],"dengzhou":["邓州市"],"liangyuanqu":["梁园区"],"liangyuan":["梁园区"],"suiyangqu":["睢阳区"],"suiyang":["睢阳区","绥阳县"],"minquanxian":["民权县"],"minquan":["民权县"],"suixian":["睢县","随县"],"sui":["睢县","随县"],"ninglingxian":["宁陵县"],"ningling":["宁陵县"],"zhechengxian":["柘城县"],"zhecheng":["柘城县"],"yuchengxian":["虞城县"],"xiayixian":["夏邑县"],"xiayi":["夏邑县"],"yudongzonghewuliuchanyejujiqu":["豫东综合物流产业聚集区"],"yudongzonghewuliuchanyejuji":["豫东综合物流产业聚集区"],"henanshangqiujingjikaifaqu":["河南商丘经济开发区"],"henanshangqiujingjikaifa":["河南商丘经济开发区"],"yongchengshi":["永城市"],"yongcheng":["永城市"],"shihequ":["浉河区"],"shihe":["浉河区"],"pingqiaoqu":["平桥区"],"pingqiao":["平桥区"],"luoshanxian":["罗山县"],"luoshan":["罗山县"],"guangshanxian":["光山县"],"guangshan":["光山县"],"xinxian":["新县"],"xin":["新县"],"shangchengxian":["商城县"],"gushixian":["固始县"],"gushi":["固始县"],"huangchuanxian":["潢川县"],"huangchuan":["潢川县"],"huaibinxian":["淮滨县"],"huaibin":["淮滨县"],"xinyanggaoxinjishuchanyekaifaqu":["信阳高新技术产业开发区"],"xinyanggaoxinjishuchanyekaifa":["信阳高新技术产业开发区"],"chuanhuiqu":["川汇区"],"chuanhui":["川汇区"],"huaiyangqu":["淮阳区"],"huaiyang":["淮阳区"],"fugouxian":["扶沟县"],"fugou":["扶沟县"],"xihuaxian":["西华县"],"xihua":["西华县"],"shangshuixian":["商水县"],"shangshui":["商水县"],"shenqiuxian":["沈丘县"],"shenqiu":["沈丘县"],"danchengxian":["郸城县"],"dancheng":["郸城县"],"taikangxian":["太康县"],"taikang":["太康县"],"luyixian":["鹿邑县"],"luyi":["鹿邑县"],"zhoukoulingangkaifaqu":["周口临港开发区"],"zhoukoulingangkaifa":["周口临港开发区"],"xiangchengshi":["项城市"],"xipingxian":["西平县"],"xiping":["西平县"],"shangcaixian":["上蔡县"],"shangcai":["上蔡县"],"pingyuxian":["平舆县"],"pingyu":["平舆县"],"zhengyangxian":["正阳县"],"zhengyang":["正阳县"],"queshanxian":["确山县"],"queshan":["确山县"],"miyangxian":["泌阳县"],"miyang":["泌阳县"],"runanxian":["汝南县"],"runan":["汝南县"],"suipingxian":["遂平县"],"suiping":["遂平县"],"xincaixian":["新蔡县"],"xincai":["新蔡县"],"henanzhumadianjingjikaifaqu":["河南驻马店经济开发区"],"henanzhumadianjingjikaifa":["河南驻马店经济开发区"],"jiyuanshi":["济源市"],"jiyuan":["济源市"],"jianganqu":["江岸区"],"jiangan":["江岸区","江安县"],"jianghanqu":["江汉区"],"jianghan":["江汉区"],"qiaokouqu":["硚口区"],"qiaokou":["硚口区"],"hanyangqu":["汉阳区"],"hanyang":["汉阳区"],"wuchangqu":["武昌区"],"dongxihuqu":["东西湖区"],"dongxihu":["东西湖区"],"hannanqu":["汉南区"],"hannan":["汉南区"],"caidianqu":["蔡甸区"],"caidian":["蔡甸区"],"jiangxiaqu":["江夏区"],"jiangxia":["江夏区"],"huangbeiqu":["黄陂区"],"huangbei":["黄陂区"],"huangshigangqu":["黄石港区"],"huangshigang":["黄石港区"],"xisaishanqu":["西塞山区"],"xisaishan":["西塞山区"],"xialuqu":["下陆区"],"xialu":["下陆区"],"tieshanqu":["铁山区"],"tieshan":["铁山区"],"dayeshi":["大冶市"],"daye":["大冶市"],"maojianqu":["茅箭区"],"maojian":["茅箭区"],"zhangwanqu":["张湾区"],"zhangwan":["张湾区"],"yunyangqu":["郧阳区"],"yunyang":["郧阳区","云阳县"],"yunxixian":["郧西县"],"yunxi":["郧西县","云溪区"],"zhushanxian":["竹山县"],"zhuxixian":["竹溪县"],"zhuxi":["竹溪县"],"fangxian":["房县"],"fang":["房县"],"danjiangkoushi":["丹江口市"],"danjiangkou":["丹江口市"],"xilingqu":["西陵区"],"xiling":["西陵区"],"wujiagangqu":["伍家岗区"],"wujiagang":["伍家岗区"],"dianjunqu":["点军区"],"dianjun":["点军区"],"xiaotingqu":["猇亭区"],"xiaoting":["猇亭区"],"yilingqu":["夷陵区"],"yiling":["夷陵区"],"yuananxian":["远安县"],"yuanan":["远安县"],"xingshanxian":["兴山县"],"ziguixian":["秭归县"],"zigui":["秭归县"],"changyangtujiazuzizhixian":["长阳土家族自治县"],"changyangtujiazuzizhi":["长阳土家族自治县"],"wufengtujiazuzizhixian":["五峰土家族自治县"],"wufengtujiazuzizhi":["五峰土家族自治县"],"yidushi":["宜都市"],"yidou":["宜都市"],"dangyangshi":["当阳市"],"dangyang":["当阳市"],"zhijiangshi":["枝江市"],"zhijiang":["枝江市"],"fanchengqu":["樊城区"],"fancheng":["樊城区"],"xiangzhouqu":["襄州区","香洲区"],"xiangzhou":["襄州区","香洲区","象州县"],"nanzhangxian":["南漳县"],"nanzhang":["南漳县"],"baokangxian":["保康县"],"baokang":["保康县"],"laohekoushi":["老河口市"],"laohekou":["老河口市"],"zaoyangshi":["枣阳市"],"zaoyang":["枣阳市"],"yichengshi":["宜城市"],"liangzihuqu":["梁子湖区"],"liangzihu":["梁子湖区"],"huarongqu":["华容区"],"huarong":["华容区","华容县"],"echengqu":["鄂城区"],"echeng":["鄂城区"],"dongbaoqu":["东宝区"],"dongbao":["东宝区"],"duodaoqu":["掇刀区"],"duodao":["掇刀区"],"shayangxian":["沙洋县"],"shayang":["沙洋县"],"zhongxiangshi":["钟祥市"],"zhongxiang":["钟祥市"],"jingshanshi":["京山市"],"jingshan":["京山市"],"xiaonanqu":["孝南区"],"xiaonan":["孝南区"],"xiaochangxian":["孝昌县"],"xiaochang":["孝昌县"],"dawuxian":["大悟县"],"dawu":["大悟县"],"yunmengxian":["云梦县"],"yunmeng":["云梦县"],"yingchengshi":["应城市"],"yingcheng":["应城市"],"anlushi":["安陆市"],"anlu":["安陆市"],"hanchuanshi":["汉川市"],"hanchuan":["汉川市"],"shashiqu":["沙市区"],"shashi":["沙市区"],"jingzhouqu":["荆州区"],"gonganxian":["公安县"],"gongan":["公安县"],"jianglingxian":["江陵县"],"jiangling":["江陵县"],"jingzhoujingjijishukaifaqu":["荆州经济技术开发区"],"jingzhoujingjijishukaifa":["荆州经济技术开发区"],"shishoushi":["石首市"],"shishou":["石首市"],"honghushi":["洪湖市"],"honghu":["洪湖市"],"songzishi":["松滋市"],"songzi":["松滋市"],"jianlishi":["监利市"],"jianli":["监利市"],"huangzhouqu":["黄州区"],"huangzhou":["黄州区"],"tuanfengxian":["团风县"],"tuanfeng":["团风县"],"honganxian":["红安县"],"hongan":["红安县"],"luotianxian":["罗田县"],"luotian":["罗田县"],"yingshanxian":["英山县","营山县"],"yingshan":["英山县","营山县"],"xishuixian":["浠水县","习水县"],"xishui":["浠水县","习水县"],"qichunxian":["蕲春县"],"qichun":["蕲春县"],"huangmeixian":["黄梅县"],"huangmei":["黄梅县"],"longganhuguanliqu":["龙感湖管理区"],"longganhuguanli":["龙感湖管理区"],"machengshi":["麻城市"],"macheng":["麻城市"],"wuxueshi":["武穴市"],"wuxue":["武穴市"],"xiananqu":["咸安区"],"xianan":["咸安区"],"jiayuxian":["嘉鱼县"],"jiayu":["嘉鱼县"],"tongchengxian":["通城县"],"chongyangxian":["崇阳县"],"chongyang":["崇阳县"],"tongshanxian":["通山县"],"chibishi":["赤壁市"],"chibi":["赤壁市"],"cengdouqu":["曾都区"],"cengdou":["曾都区"],"guangshuishi":["广水市"],"guangshui":["广水市"],"enshishi":["恩施市"],"enshi":["恩施市"],"lichuanshi":["利川市"],"jianshixian":["建始县"],"badongxian":["巴东县"],"badong":["巴东县"],"xuanenxian":["宣恩县"],"xuanen":["宣恩县"],"xianfengxian":["咸丰县"],"xianfeng":["咸丰县"],"laifengxian":["来凤县"],"laifeng":["来凤县"],"hefengxian":["鹤峰县"],"hefeng":["鹤峰县"],"xiantaoshi":["仙桃市"],"xiantao":["仙桃市"],"qianjiangshi":["潜江市"],"qianjiang":["潜江市","黔江区"],"tianmenshi":["天门市"],"tianmen":["天门市"],"shennongjialinqu":["神农架林区"],"shennongjialin":["神农架林区"],"furongqu":["芙蓉区"],"furong":["芙蓉区"],"tianxinqu":["天心区"],"tianxin":["天心区"],"yueluqu":["岳麓区"],"yuelu":["岳麓区"],"kaifuqu":["开福区"],"kaifu":["开福区"],"wangchengqu":["望城区"],"wangcheng":["望城区"],"changshaxian":["长沙县"],"liuyangshi":["浏阳市"],"liuyang":["浏阳市"],"ningxiangshi":["宁乡市"],"ningxiang":["宁乡市"],"hetangqu":["荷塘区"],"hetang":["荷塘区"],"lusongqu":["芦淞区"],"lusong":["芦淞区"],"shifengqu":["石峰区"],"shifeng":["石峰区"],"tianyuanqu":["天元区"],"tianyuan":["天元区"],"lukouqu":["渌口区"],"lukou":["渌口区"],"youxian":["攸县","游仙区"],"you":["攸县"],"chalingxian":["茶陵县"],"chaling":["茶陵县"],"lilingshi":["醴陵市"],"liling":["醴陵市"],"yuhuqu":["雨湖区"],"yuhu":["雨湖区"],"yuetangqu":["岳塘区"],"yuetang":["岳塘区"],"xiangtanxian":["湘潭县"],"hunanxiangtangaoxinjishuchanyeyuanqu":["湖南湘潭高新技术产业园区"],"hunanxiangtangaoxinjishuchanyeyuan":["湖南湘潭高新技术产业园区"],"xiangtanzhaoshanshifanqu":["湘潭昭山示范区"],"xiangtanzhaoshanshifan":["湘潭昭山示范区"],"xiangtanjiuhuashifanqu":["湘潭九华示范区"],"xiangtanjiuhuashifan":["湘潭九华示范区"],"xiangxiangshi":["湘乡市"],"xiangxiang":["湘乡市"],"shaoshanshi":["韶山市"],"shaoshan":["韶山市"],"zhuhuiqu":["珠晖区"],"zhuhui":["珠晖区"],"yanfengqu":["雁峰区"],"yanfeng":["雁峰区"],"shiguqu":["石鼓区"],"shigu":["石鼓区"],"zhengxiangqu":["蒸湘区"],"zhengxiang":["蒸湘区"],"nanyuequ":["南岳区"],"nanyue":["南岳区"],"hengyangxian":["衡阳县"],"hengnanxian":["衡南县"],"hengnan":["衡南县"],"hengshanxian":["衡山县"],"hengdongxian":["衡东县"],"hengdong":["衡东县"],"qidongxian":["祁东县"],"hunanhengyangsongmujingjikaifaqu":["湖南衡阳松木经济开发区"],"hunanhengyangsongmujingjikaifa":["湖南衡阳松木经济开发区"],"hunanhengyanggaoxinjishuchanyeyuanqu":["湖南衡阳高新技术产业园区"],"hunanhengyanggaoxinjishuchanyeyuan":["湖南衡阳高新技术产业园区"],"leiyangshi":["耒阳市"],"leiyang":["耒阳市"],"changningshi":["常宁市"],"shuangqingqu":["双清区"],"shuangqing":["双清区"],"daxiangqu":["大祥区"],"daxiang":["大祥区"],"beitaqu":["北塔区"],"beita":["北塔区"],"xinshaoxian":["新邵县"],"xinshao":["新邵县"],"shaoyangxian":["邵阳县"],"longhuixian":["隆回县"],"longhui":["隆回县"],"dongkouxian":["洞口县"],"dongkou":["洞口县"],"xinningxian":["新宁县"],"xinning":["新宁县"],"chengbumiaozuzizhixian":["城步苗族自治县"],"chengbumiaozuzizhi":["城步苗族自治县"],"shaodongshi":["邵东市"],"shaodong":["邵东市"],"yueyanglouqu":["岳阳楼区"],"yueyanglou":["岳阳楼区"],"yunxiqu":["云溪区"],"junshanqu":["君山区"],"junshan":["君山区"],"yueyangxian":["岳阳县"],"huarongxian":["华容县"],"xiangyinxian":["湘阴县"],"xiangyin":["湘阴县"],"pingjiangxian":["平江县"],"pingjiang":["平江县"],"yueyangshiquyuanguanliqu":["岳阳市屈原管理区"],"yueyangshiquyuanguanli":["岳阳市屈原管理区"],"miluoshi":["汨罗市"],"miluo":["汨罗市"],"linxiangshi":["临湘市"],"linxiang":["临湘市","临翔区"],"wulingqu":["武陵区"],"wuling":["武陵区"],"dingchengqu":["鼎城区"],"dingcheng":["鼎城区"],"anxiangxian":["安乡县"],"anxiang":["安乡县"],"hanshouxian":["汉寿县"],"hanshou":["汉寿县"],"linlixian":["临澧县"],"linli":["临澧县"],"taoyuanxian":["桃源县"],"taoyuan":["桃源县"],"shimenxian":["石门县"],"shimen":["石门县"],"changdeshixidongtingguanliqu":["常德市西洞庭管理区"],"changdeshixidongtingguanli":["常德市西洞庭管理区"],"jinshishi":["津市市"],"jinshi":["津市市"],"wulingyuanqu":["武陵源区"],"wulingyuan":["武陵源区"],"cilixian":["慈利县"],"cili":["慈利县"],"sangzhixian":["桑植县"],"sangzhi":["桑植县"],"ziyangqu":["资阳区"],"nanxian":["南县"],"nan":["南县"],"taojiangxian":["桃江县"],"taojiang":["桃江县"],"anhuaxian":["安化县"],"anhua":["安化县"],"yiyangshidatonghuguanliqu":["益阳市大通湖管理区"],"yiyangshidatonghuguanli":["益阳市大通湖管理区"],"hunanyiyanggaoxinjishuchanyeyuanqu":["湖南益阳高新技术产业园区"],"hunanyiyanggaoxinjishuchanyeyuan":["湖南益阳高新技术产业园区"],"yuanjiangshi":["沅江市"],"yuanjiang":["沅江市"],"beihuqu":["北湖区"],"beihu":["北湖区"],"suxianqu":["苏仙区"],"suxian":["苏仙区"],"guiyangxian":["桂阳县"],"yizhangxian":["宜章县"],"yizhang":["宜章县"],"yongxingxian":["永兴县"],"yongxing":["永兴县"],"jiahexian":["嘉禾县"],"jiahe":["嘉禾县"],"linwuxian":["临武县"],"linwu":["临武县"],"ruchengxian":["汝城县"],"rucheng":["汝城县"],"guidongxian":["桂东县"],"guidong":["桂东县"],"anrenxian":["安仁县"],"anren":["安仁县"],"zixingshi":["资兴市"],"zixing":["资兴市"],"linglingqu":["零陵区"],"lingling":["零陵区"],"lengshuitanqu":["冷水滩区"],"lengshuitan":["冷水滩区"],"donganxian":["东安县"],"shuangpaixian":["双牌县"],"shuangpai":["双牌县"],"daoxian":["道县"],"dao":["道县"],"jiangyongxian":["江永县"],"jiangyong":["江永县"],"ningyuanxian":["宁远县"],"ningyuan":["宁远县"],"lanshanxian":["蓝山县"],"xintianxian":["新田县"],"xintian":["新田县"],"jianghuayaozuzizhixian":["江华瑶族自治县"],"jianghuayaozuzizhi":["江华瑶族自治县"],"yongzhoujingjijishukaifaqu":["永州经济技术开发区"],"yongzhoujingjijishukaifa":["永州经济技术开发区"],"yongzhoushihuilongxuguanliqu":["永州市回龙圩管理区"],"yongzhoushihuilongxuguanli":["永州市回龙圩管理区"],"qiyangshi":["祁阳市"],"qiyang":["祁阳市"],"hechengqu":["鹤城区"],"hecheng":["鹤城区"],"zhongfangxian":["中方县"],"zhongfang":["中方县"],"yuanlingxian":["沅陵县"],"yuanling":["沅陵县"],"chenxixian":["辰溪县"],"chenxi":["辰溪县"],"xupuxian":["溆浦县"],"xupu":["溆浦县"],"huitongxian":["会同县"],"huitong":["会同县"],"mayangmiaozuzizhixian":["麻阳苗族自治县"],"mayangmiaozuzizhi":["麻阳苗族自治县"],"xinhuangdongzuzizhixian":["新晃侗族自治县"],"xinhuangdongzuzizhi":["新晃侗族自治县"],"zhijiangdongzuzizhixian":["芷江侗族自治县"],"zhijiangdongzuzizhi":["芷江侗族自治县"],"jingzhoumiaozudongzuzizhixian":["靖州苗族侗族自治县"],"jingzhoumiaozudongzuzizhi":["靖州苗族侗族自治县"],"tongdaodongzuzizhixian":["通道侗族自治县"],"tongdaodongzuzizhi":["通道侗族自治县"],"huaihuashihongjiangguanliqu":["怀化市洪江管理区"],"huaihuashihongjiangguanli":["怀化市洪江管理区"],"hongjiangshi":["洪江市"],"hongjiang":["洪江市"],"louxingqu":["娄星区"],"louxing":["娄星区"],"shuangfengxian":["双峰县"],"shuangfeng":["双峰县"],"xinhuaxian":["新化县"],"lengshuijiangshi":["冷水江市"],"lengshuijiang":["冷水江市"],"lianyuanshi":["涟源市"],"lianyuan":["涟源市"],"jishoushi":["吉首市"],"jishou":["吉首市"],"fenghuangxian":["凤凰县"],"fenghuang":["凤凰县"],"huayuanxian":["花垣县"],"huayuan":["花垣县"],"baojingxian":["保靖县"],"baojing":["保靖县"],"guzhangxian":["古丈县"],"guzhang":["古丈县"],"yongshunxian":["永顺县"],"yongshun":["永顺县"],"longshanxian":["龙山县"],"liwanqu":["荔湾区"],"liwan":["荔湾区"],"yuexiuqu":["越秀区"],"yuexiu":["越秀区"],"haizhuqu":["海珠区"],"haizhu":["海珠区"],"tianhequ":["天河区"],"tianhe":["天河区"],"baiyunqu":["白云区"],"baiyun":["白云区"],"panyuqu":["番禺区"],"panyu":["番禺区"],"huadouqu":["花都区"],"huadou":["花都区"],"nanshaqu":["南沙区"],"nansha":["南沙区"],"conghuaqu":["从化区"],"conghua":["从化区"],"zengchengqu":["增城区"],"zengcheng":["增城区"],"zhenjiangqu":["浈江区"],"shixingxian":["始兴县"],"shixing":["始兴县"],"renhuaxian":["仁化县"],"renhua":["仁化县"],"wengyuanxian":["翁源县"],"wengyuan":["翁源县"],"ruyuanyaozuzizhixian":["乳源瑶族自治县"],"ruyuanyaozuzizhi":["乳源瑶族自治县"],"lechangshi":["乐昌市"],"lechang":["乐昌市"],"nanxiongshi":["南雄市"],"nanxiong":["南雄市"],"luohuqu":["罗湖区"],"luohu":["罗湖区"],"futianqu":["福田区"],"futian":["福田区"],"baoanqu":["宝安区"],"baoan":["宝安区"],"yantianqu":["盐田区"],"yantian":["盐田区"],"longhuaqu":["龙华区"],"guangmingqu":["光明区"],"guangming":["光明区"],"doumenqu":["斗门区"],"doumen":["斗门区"],"jinwanqu":["金湾区"],"jinwan":["金湾区"],"longhuqu":["龙湖区"],"longhu":["龙湖区"],"jinpingqu":["金平区"],"jinping":["金平区","锦屏县"],"haojiangqu":["濠江区"],"haojiang":["濠江区"],"chaonanqu":["潮南区"],"chaonan":["潮南区"],"chenghaiqu":["澄海区"],"chenghai":["澄海区"],"nanaoxian":["南澳县"],"nanao":["南澳县"],"chanchengqu":["禅城区"],"chancheng":["禅城区"],"nanhaiqu":["南海区"],"nanhai":["南海区"],"shundequ":["顺德区"],"shunde":["顺德区"],"sanshuiqu":["三水区"],"sanshui":["三水区"],"gaomingqu":["高明区"],"gaoming":["高明区"],"pengjiangqu":["蓬江区"],"pengjiang":["蓬江区"],"jianghaiqu":["江海区"],"jianghai":["江海区"],"xinhuiqu":["新会区"],"xinhui":["新会区"],"taishanshi":["台山市"],"kaipingshi":["开平市"],"heshanshi":["鹤山市","合山市"],"enpingshi":["恩平市"],"enping":["恩平市"],"chikanqu":["赤坎区"],"chikan":["赤坎区"],"xiashanqu":["霞山区"],"xiashan":["霞山区"],"potouqu":["坡头区"],"potou":["坡头区"],"mazhangqu":["麻章区"],"mazhang":["麻章区"],"xuwenxian":["徐闻县"],"xuwen":["徐闻县"],"lianjiangshi":["廉江市"],"leizhoushi":["雷州市"],"leizhou":["雷州市"],"wuchuanshi":["吴川市"],"maonanqu":["茂南区"],"maonan":["茂南区"],"dianbaiqu":["电白区"],"dianbai":["电白区"],"gaozhoushi":["高州市"],"gaozhou":["高州市"],"huazhoushi":["化州市"],"huazhou":["化州市","华州区"],"duanzhouqu":["端州区"],"duanzhou":["端州区"],"dinghuqu":["鼎湖区"],"dinghu":["鼎湖区"],"gaoyaoqu":["高要区"],"gaoyao":["高要区"],"guangningxian":["广宁县"],"guangning":["广宁县"],"huaijixian":["怀集县"],"huaiji":["怀集县"],"fengkaixian":["封开县"],"fengkai":["封开县"],"sihuishi":["四会市"],"sihui":["四会市"],"huichengqu":["惠城区"],"huicheng":["惠城区"],"huiyangqu":["惠阳区"],"huiyang":["惠阳区"],"boluoxian":["博罗县"],"boluo":["博罗县"],"huidongxian":["惠东县","会东县"],"huidong":["惠东县","会东县"],"longmenxian":["龙门县"],"longmen":["龙门县"],"meijiangqu":["梅江区"],"meijiang":["梅江区"],"meixianqu":["梅县区"],"meixian":["梅县区","眉县"],"dapuxian":["大埔县"],"dapu":["大埔县"],"fengshunxian":["丰顺县"],"fengshun":["丰顺县"],"wuhuaxian":["五华县"],"wuhua":["五华县","五华区"],"jiaolingxian":["蕉岭县"],"jiaoling":["蕉岭县"],"xingningshi":["兴宁市"],"xingning":["兴宁市","兴宁区"],"haifengxian":["海丰县"],"haifeng":["海丰县"],"luhexian":["陆河县"],"luhe":["陆河县"],"lufengshi":["陆丰市","禄丰市"],"lufeng":["陆丰市","禄丰市"],"yuanchengqu":["源城区"],"yuancheng":["源城区"],"zijinxian":["紫金县"],"zijin":["紫金县"],"longchuanxian":["龙川县","陇川县"],"longchuan":["龙川县","陇川县"],"lianpingxian":["连平县"],"lianping":["连平县"],"hepingxian":["和平县"],"dongyuanxian":["东源县"],"dongyuan":["东源县"],"jiangchengqu":["江城区"],"jiangcheng":["江城区"],"yangdongqu":["阳东区"],"yangdong":["阳东区"],"yangxixian":["阳西县"],"yangxi":["阳西县"],"yangchunshi":["阳春市"],"yangchun":["阳春市"],"qingchengqu":["清城区"],"qingcheng":["清城区","庆城县"],"qingxinqu":["清新区"],"qingxin":["清新区"],"fogangxian":["佛冈县"],"fogang":["佛冈县"],"yangshanxian":["阳山县"],"yangshan":["阳山县"],"lianshanzhuangzuyaozuzizhixian":["连山壮族瑶族自治县"],"lianshanzhuangzuyaozuzizhi":["连山壮族瑶族自治县"],"liannanyaozuzizhixian":["连南瑶族自治县"],"liannanyaozuzizhi":["连南瑶族自治县"],"yingdeshi":["英德市"],"yingde":["英德市"],"lianzhoushi":["连州市"],"lianzhou":["连州市"],"xiangqiaoqu":["湘桥区"],"xiangqiao":["湘桥区"],"chaoanqu":["潮安区"],"chaoan":["潮安区"],"raopingxian":["饶平县"],"raoping":["饶平县"],"rongchengqu":["榕城区"],"jiedongqu":["揭东区"],"jiedong":["揭东区"],"jiexixian":["揭西县"],"jiexi":["揭西县"],"huilaixian":["惠来县"],"huilai":["惠来县"],"puningshi":["普宁市"],"puning":["普宁市"],"yunchengqu":["云城区"],"yunanqu":["云安区"],"yunan":["云安区","郁南县"],"xinxingxian":["新兴县"],"yunanxian":["郁南县"],"luodingshi":["罗定市"],"luoding":["罗定市"],"xingningqu":["兴宁区"],"qingxiuqu":["青秀区"],"qingxiu":["青秀区"],"jiangnanqu":["江南区"],"jiangnan":["江南区"],"xixiangtangqu":["西乡塘区"],"xixiangtang":["西乡塘区"],"liangqingqu":["良庆区"],"liangqing":["良庆区"],"yongningqu":["邕宁区"],"yongning":["邕宁区","永宁县"],"wumingqu":["武鸣区"],"wuming":["武鸣区"],"longanxian":["隆安县"],"mashanxian":["马山县"],"shanglinxian":["上林县"],"shanglin":["上林县"],"binyangxian":["宾阳县"],"binyang":["宾阳县"],"hengzhoushi":["横州市"],"hengzhou":["横州市"],"chengzhongqu":["城中区"],"chengzhong":["城中区"],"yufengqu":["鱼峰区"],"yufeng":["鱼峰区"],"liunanqu":["柳南区"],"liunan":["柳南区"],"liubeiqu":["柳北区"],"liubei":["柳北区"],"liujiangqu":["柳江区"],"liujiang":["柳江区"],"liuchengxian":["柳城县"],"liucheng":["柳城县"],"luzhaixian":["鹿寨县"],"luzhai":["鹿寨县"],"ronganxian":["融安县"],"rongan":["融安县"],"rongshuimiaozuzizhixian":["融水苗族自治县"],"rongshuimiaozuzizhi":["融水苗族自治县"],"sanjiangdongzuzizhixian":["三江侗族自治县"],"sanjiangdongzuzizhi":["三江侗族自治县"],"xiufengqu":["秀峰区"],"xiufeng":["秀峰区"],"diecaiqu":["叠彩区"],"diecai":["叠彩区"],"qixingqu":["七星区"],"qixing":["七星区"],"yanshanqu":["雁山区"],"linguiqu":["临桂区"],"lingui":["临桂区"],"yangshuoxian":["阳朔县"],"yangshuo":["阳朔县"],"quanzhouxian":["全州县"],"yongfuxian":["永福县"],"yongfu":["永福县"],"guanyangxian":["灌阳县"],"guanyang":["灌阳县"],"longshenggezuzizhixian":["龙胜各族自治县"],"longshenggezuzizhi":["龙胜各族自治县"],"ziyuanxian":["资源县"],"ziyuan":["资源县"],"pinglexian":["平乐县"],"pingle":["平乐县"],"gongchengyaozuzizhixian":["恭城瑶族自治县"],"gongchengyaozuzizhi":["恭城瑶族自治县"],"lipushi":["荔浦市"],"lipu":["荔浦市"],"wanxiuqu":["万秀区"],"wanxiu":["万秀区"],"changzhouqu":["长洲区"],"longxuqu":["龙圩区"],"longxu":["龙圩区"],"cangwuxian":["苍梧县"],"cangwu":["苍梧县"],"tengxian":["藤县"],"teng":["藤县"],"mengshanxian":["蒙山县"],"mengshan":["蒙山县"],"cenxishi":["岑溪市"],"cenxi":["岑溪市"],"haichengqu":["海城区"],"yinhaiqu":["银海区"],"yinhai":["银海区"],"tieshangangqu":["铁山港区"],"tieshangang":["铁山港区"],"hepuxian":["合浦县"],"hepu":["合浦县"],"gangkouqu":["港口区"],"gangkou":["港口区"],"fangchengqu":["防城区"],"shangsixian":["上思县"],"shangsi":["上思县"],"dongxingshi":["东兴市"],"dongxing":["东兴市","东兴区"],"qinnanqu":["钦南区"],"qinnan":["钦南区"],"qinbeiqu":["钦北区"],"qinbei":["钦北区"],"lingshanxian":["灵山县"],"lingshan":["灵山县"],"pubeixian":["浦北县"],"pubei":["浦北县"],"gangbeiqu":["港北区"],"gangbei":["港北区"],"gangnanqu":["港南区"],"gangnan":["港南区"],"qintangqu":["覃塘区"],"qintang":["覃塘区"],"guipingshi":["桂平市"],"guiping":["桂平市"],"yuzhouqu":["玉州区"],"fumianqu":["福绵区"],"fumian":["福绵区"],"rongxian":["容县","荣县"],"rong":["容县","荣县"],"luchuanxian":["陆川县"],"luchuan":["陆川县"],"bobaixian":["博白县"],"bobai":["博白县"],"xingyexian":["兴业县"],"xingye":["兴业县"],"beiliushi":["北流市"],"beiliu":["北流市"],"youjiangqu":["右江区"],"youjiang":["右江区"],"tianyangqu":["田阳区"],"tianyang":["田阳区"],"tiandongxian":["田东县"],"tiandong":["田东县"],"debaoxian":["德保县"],"debao":["德保县"],"napoxian":["那坡县"],"napo":["那坡县"],"lingyunxian":["凌云县"],"lingyun":["凌云县"],"leyexian":["乐业县"],"leye":["乐业县"],"tianlinxian":["田林县"],"tianlin":["田林县"],"xilinxian":["西林县"],"xilin":["西林县"],"longlingezuzizhixian":["隆林各族自治县"],"longlingezuzizhi":["隆林各族自治县"],"jingxishi":["靖西市"],"jingxi":["靖西市"],"pingguoshi":["平果市"],"pingguo":["平果市"],"babuqu":["八步区"],"babu":["八步区"],"pingguiqu":["平桂区"],"pinggui":["平桂区"],"zhaopingxian":["昭平县"],"zhaoping":["昭平县"],"zhongshanxian":["钟山县"],"fuchuanyaozuzizhixian":["富川瑶族自治县"],"fuchuanyaozuzizhi":["富川瑶族自治县"],"jinchengjiangqu":["金城江区"],"jinchengjiang":["金城江区"],"yizhouqu":["宜州区","伊州区"],"yizhou":["宜州区","伊州区"],"nandanxian":["南丹县"],"nandan":["南丹县"],"tianexian":["天峨县"],"tiane":["天峨县"],"fengshanxian":["凤山县"],"fengshan":["凤山县"],"donglanxian":["东兰县"],"donglan":["东兰县"],"luochengmulaozuzizhixian":["罗城仫佬族自治县"],"luochengmulaozuzizhi":["罗城仫佬族自治县"],"huanjiangmaonanzuzizhixian":["环江毛南族自治县"],"huanjiangmaonanzuzizhi":["环江毛南族自治县"],"bamayaozuzizhixian":["巴马瑶族自治县"],"bamayaozuzizhi":["巴马瑶族自治县"],"douanyaozuzizhixian":["都安瑶族自治县"],"douanyaozuzizhi":["都安瑶族自治县"],"dahuayaozuzizhixian":["大化瑶族自治县"],"dahuayaozuzizhi":["大化瑶族自治县"],"xingbinqu":["兴宾区"],"xingbin":["兴宾区"],"xinchengxian":["忻城县"],"xiangzhouxian":["象州县"],"wuxuanxian":["武宣县"],"wuxuan":["武宣县"],"jinxiuyaozuzizhixian":["金秀瑶族自治县"],"jinxiuyaozuzizhi":["金秀瑶族自治县"],"jiangzhouqu":["江州区"],"jiangzhou":["江州区"],"fusuixian":["扶绥县"],"fusui":["扶绥县"],"ningmingxian":["宁明县"],"ningming":["宁明县"],"longzhouxian":["龙州县"],"longzhou":["龙州县"],"daxinxian":["大新县"],"daxin":["大新县"],"tiandengxian":["天等县"],"tiandeng":["天等县"],"xiuyingqu":["秀英区"],"xiuying":["秀英区"],"qiongshanqu":["琼山区"],"qiongshan":["琼山区"],"meilanqu":["美兰区"],"meilan":["美兰区"],"haitangqu":["海棠区"],"haitang":["海棠区"],"tianyaqu":["天涯区"],"tianya":["天涯区"],"yazhouqu":["崖州区"],"yazhou":["崖州区"],"xishaqundao":["西沙群岛"],"nanshaqundao":["南沙群岛"],"zhongshaqundaodedaojiaojiqihaiyu":["中沙群岛的岛礁及其海域"],"wuzhishanshi":["五指山市"],"wuzhishan":["五指山市"],"qionghaishi":["琼海市"],"qionghai":["琼海市"],"wenchangshi":["文昌市"],"wenchang":["文昌市"],"wanningshi":["万宁市"],"wanning":["万宁市"],"dongfangshi":["东方市"],"dongfang":["东方市"],"dinganxian":["定安县"],"dingan":["定安县"],"tunchangxian":["屯昌县"],"tunchang":["屯昌县"],"chengmaixian":["澄迈县"],"chengmai":["澄迈县"],"lingaoxian":["临高县"],"lingao":["临高县"],"baishalizuzizhixian":["白沙黎族自治县"],"baishalizuzizhi":["白沙黎族自治县"],"changjianglizuzizhixian":["昌江黎族自治县"],"changjianglizuzizhi":["昌江黎族自治县"],"ledonglizuzizhixian":["乐东黎族自治县"],"ledonglizuzizhi":["乐东黎族自治县"],"lingshuilizuzizhixian":["陵水黎族自治县"],"lingshuilizuzizhi":["陵水黎族自治县"],"baotinglizumiaozuzizhixian":["保亭黎族苗族自治县"],"baotinglizumiaozuzizhi":["保亭黎族苗族自治县"],"qiongzhonglizumiaozuzizhixian":["琼中黎族苗族自治县"],"qiongzhonglizumiaozuzizhi":["琼中黎族苗族自治县"],"wanzhouqu":["万州区"],"wanzhou":["万州区"],"fulingqu":["涪陵区"],"fuling":["涪陵区"],"yuzhongqu":["渝中区"],"yuzhong":["渝中区","榆中县"],"dadukouqu":["大渡口区"],"dadukou":["大渡口区"],"shapingbaqu":["沙坪坝区"],"shapingba":["沙坪坝区"],"jiulongpoqu":["九龙坡区"],"jiulongpo":["九龙坡区"],"nananqu":["南岸区"],"beibeiqu":["北碚区"],"beibei":["北碚区"],"qijiangqu":["綦江区"],"qijiang":["綦江区"],"dazuqu":["大足区"],"dazu":["大足区"],"yubeiqu":["渝北区"],"yubei":["渝北区"],"bananqu":["巴南区"],"banan":["巴南区"],"qianjiangqu":["黔江区"],"changshouqu":["长寿区"],"changshou":["长寿区"],"jiangjinqu":["江津区"],"jiangjin":["江津区"],"hechuanqu":["合川区"],"hechuan":["合川区"],"yongchuanqu":["永川区"],"yongchuan":["永川区"],"nanchuanqu":["南川区"],"nanchuan":["南川区"],"bishanqu":["璧山区"],"bishan":["璧山区"],"tongliangqu":["铜梁区"],"tongliang":["铜梁区"],"tongnanqu":["潼南区"],"tongnan":["潼南区"],"rongchangqu":["荣昌区"],"rongchang":["荣昌区"],"kaizhouqu":["开州区"],"kaizhou":["开州区"],"liangpingqu":["梁平区"],"liangping":["梁平区"],"wulongqu":["武隆区"],"wulong":["武隆区"],"chengkouxian":["城口县"],"chengkou":["城口县"],"fengdouxian":["丰都县"],"fengdou":["丰都县"],"dianjiangxian":["垫江县"],"dianjiang":["垫江县"],"zhongxian":["忠县"],"zhong":["忠县"],"yunyangxian":["云阳县"],"fengjiexian":["奉节县"],"fengjie":["奉节县"],"wushanxian":["巫山县","武山县"],"wushan":["巫山县","武山县"],"wuxixian":["巫溪县"],"shizhutujiazuzizhixian":["石柱土家族自治县"],"shizhutujiazuzizhi":["石柱土家族自治县"],"xiushantujiazumiaozuzizhixian":["秀山土家族苗族自治县"],"xiushantujiazumiaozuzizhi":["秀山土家族苗族自治县"],"youyangtujiazumiaozuzizhixian":["酉阳土家族苗族自治县"],"youyangtujiazumiaozuzizhi":["酉阳土家族苗族自治县"],"pengshuimiaozutujiazuzizhixian":["彭水苗族土家族自治县"],"pengshuimiaozutujiazuzizhi":["彭水苗族土家族自治县"],"jinjiangqu":["锦江区"],"qingyangqu":["青羊区"],"jinniuqu":["金牛区"],"jinniu":["金牛区"],"wuhouqu":["武侯区"],"wuhou":["武侯区"],"chenghuaqu":["成华区"],"chenghua":["成华区"],"longquanyiqu":["龙泉驿区"],"longquanyi":["龙泉驿区"],"qingbaijiangqu":["青白江区"],"qingbaijiang":["青白江区"],"wenjiangqu":["温江区"],"wenjiang":["温江区"],"shuangliuqu":["双流区"],"shuangliu":["双流区"],"pidouqu":["郫都区"],"pidou":["郫都区"],"xinjinqu":["新津区"],"xinjin":["新津区"],"jintangxian":["金堂县"],"jintang":["金堂县"],"dayixian":["大邑县"],"dayi":["大邑县"],"dujiangyanshi":["都江堰市"],"dujiangyan":["都江堰市"],"pengzhoushi":["彭州市"],"pengzhou":["彭州市"],"qionglaishi":["邛崃市"],"qionglai":["邛崃市"],"chongzhoushi":["崇州市"],"chongzhou":["崇州市"],"jianyangshi":["简阳市"],"ziliujingqu":["自流井区"],"ziliujing":["自流井区"],"gongjingqu":["贡井区"],"gongjing":["贡井区"],"daanqu":["大安区"],"yantanqu":["沿滩区"],"yantan":["沿滩区"],"dongqu":["东区"],"dong":["东区"],"xiqu":["西区"],"renhequ":["仁和区"],"renhe":["仁和区"],"miyixian":["米易县"],"miyi":["米易县"],"yanbianxian":["盐边县"],"yanbian":["盐边县"],"jiangyangqu":["江阳区"],"jiangyang":["江阳区"],"naxiqu":["纳溪区"],"naxi":["纳溪区"],"longmatanqu":["龙马潭区"],"longmatan":["龙马潭区"],"luxian":["泸县"],"lu":["泸县"],"hejiangxian":["合江县"],"hejiang":["合江县"],"xuyongxian":["叙永县"],"xuyong":["叙永县"],"gulinxian":["古蔺县"],"gulin":["古蔺县"],"jingyangqu":["旌阳区"],"jingyang":["旌阳区","泾阳县"],"zhongjiangxian":["中江县"],"zhongjiang":["中江县"],"guanghanshi":["广汉市"],"guanghan":["广汉市"],"shenfangshi":["什邡市"],"shenfang":["什邡市"],"mianzhushi":["绵竹市"],"mianzhu":["绵竹市"],"fuchengqu":["涪城区"],"youxianqu":["游仙区"],"anzhouqu":["安州区"],"anzhou":["安州区"],"santaixian":["三台县"],"santai":["三台县"],"yantingxian":["盐亭县"],"yanting":["盐亭县"],"zitongxian":["梓潼县"],"zitong":["梓潼县"],"beichuanqiangzuzizhixian":["北川羌族自治县"],"beichuanqiangzuzizhi":["北川羌族自治县"],"pingwuxian":["平武县"],"pingwu":["平武县"],"jiangyoushi":["江油市"],"jiangyou":["江油市"],"lizhouqu":["利州区"],"lizhou":["利州区"],"zhaohuaqu":["昭化区"],"zhaohua":["昭化区"],"chaotianqu":["朝天区"],"chaotian":["朝天区"],"wangcangxian":["旺苍县"],"wangcang":["旺苍县"],"qingchuanxian":["青川县"],"qingchuan":["青川县"],"jiangexian":["剑阁县"],"jiange":["剑阁县"],"cangxixian":["苍溪县"],"cangxi":["苍溪县"],"chuanshanqu":["船山区"],"chuanshan":["船山区"],"anjuqu":["安居区"],"anju":["安居区"],"pengxixian":["蓬溪县"],"pengxi":["蓬溪县"],"dayingxian":["大英县"],"daying":["大英县"],"shehongshi":["射洪市"],"shehong":["射洪市"],"dongxingqu":["东兴区"],"weiyuanxian":["威远县","渭源县"],"weiyuan":["威远县","渭源县"],"zizhongxian":["资中县"],"zizhong":["资中县"],"longchangshi":["隆昌市"],"longchang":["隆昌市"],"shawanqu":["沙湾区"],"shawan":["沙湾区","沙湾市"],"wutongqiaoqu":["五通桥区"],"wutongqiao":["五通桥区"],"jinkouhequ":["金口河区"],"jinkouhe":["金口河区"],"qianweixian":["犍为县"],"qianwei":["犍为县"],"jingyanxian":["井研县"],"jingyan":["井研县"],"jiajiangxian":["夹江县"],"jiajiang":["夹江县"],"muchuanxian":["沐川县"],"muchuan":["沐川县"],"ebianyizuzizhixian":["峨边彝族自治县"],"ebianyizuzizhi":["峨边彝族自治县"],"mabianyizuzizhixian":["马边彝族自治县"],"mabianyizuzizhi":["马边彝族自治县"],"emeishanshi":["峨眉山市"],"emeishan":["峨眉山市"],"shunqingqu":["顺庆区"],"shunqing":["顺庆区"],"gaopingqu":["高坪区"],"jialingqu":["嘉陵区"],"jialing":["嘉陵区"],"nanbuxian":["南部县"],"nanbu":["南部县"],"penganxian":["蓬安县"],"pengan":["蓬安县"],"yilongxian":["仪陇县"],"yilong":["仪陇县"],"xichongxian":["西充县"],"xichong":["西充县"],"langzhongshi":["阆中市"],"langzhong":["阆中市"],"dongpoqu":["东坡区"],"dongpo":["东坡区"],"pengshanqu":["彭山区"],"pengshan":["彭山区"],"renshouxian":["仁寿县"],"renshou":["仁寿县"],"hongyaxian":["洪雅县"],"hongya":["洪雅县"],"danlengxian":["丹棱县"],"danleng":["丹棱县"],"qingshenxian":["青神县"],"qingshen":["青神县"],"cuipingqu":["翠屏区"],"cuiping":["翠屏区"],"nanxiqu":["南溪区"],"nanxi":["南溪区"],"xuzhouqu":["叙州区"],"jianganxian":["江安县"],"changningxian":["长宁县","昌宁县"],"gaoxian":["高县"],"gao":["高县"],"gongxian":["珙县"],"gong":["珙县"],"yunlianxian":["筠连县"],"yunlian":["筠连县"],"xingwenxian":["兴文县"],"xingwen":["兴文县"],"guanganqu":["广安区"],"qianfengqu":["前锋区"],"qianfeng":["前锋区"],"yuechixian":["岳池县"],"yuechi":["岳池县"],"wushengxian":["武胜县"],"wusheng":["武胜县"],"linshuixian":["邻水县"],"linshui":["邻水县"],"huayingshi":["华蓥市"],"huaying":["华蓥市"],"tongchuanqu":["通川区"],"dachuanqu":["达川区"],"dachuan":["达川区"],"xuanhanxian":["宣汉县"],"xuanhan":["宣汉县"],"kaijiangxian":["开江县"],"kaijiang":["开江县"],"dazhuxian":["大竹县"],"dazhu":["大竹县"],"quxian":["渠县"],"qu":["渠县"],"wanyuanshi":["万源市"],"wanyuan":["万源市"],"yuchengqu":["雨城区"],"yingjingxian":["荥经县"],"yingjing":["荥经县"],"hanyuanxian":["汉源县"],"hanyuan":["汉源县"],"shimianxian":["石棉县"],"shimian":["石棉县"],"tianquanxian":["天全县"],"tianquan":["天全县"],"baoxingxian":["宝兴县"],"baoxing":["宝兴县"],"bazhouqu":["巴州区"],"enyangqu":["恩阳区"],"enyang":["恩阳区"],"tongjiangxian":["通江县"],"nanjiangxian":["南江县"],"nanjiang":["南江县"],"pingchangxian":["平昌县"],"pingchang":["平昌县"],"yanjiangqu":["雁江区"],"yanjiang":["雁江区"],"anyuexian":["安岳县"],"anyue":["安岳县"],"lezhixian":["乐至县"],"lezhi":["乐至县"],"maerkangshi":["马尔康市"],"maerkang":["马尔康市"],"wenchuanxian":["汶川县"],"wenchuan":["汶川县"],"maoxian":["茂县"],"mao":["茂县"],"songpanxian":["松潘县"],"songpan":["松潘县"],"jiuzhaigouxian":["九寨沟县"],"jiuzhaigou":["九寨沟县"],"jinchuanxian":["金川县"],"jinchuan":["金川县","金川区"],"xiaojinxian":["小金县"],"xiaojin":["小金县"],"heishuixian":["黑水县"],"heishui":["黑水县"],"rangtangxian":["壤塘县"],"rangtang":["壤塘县"],"abaxian":["阿坝县"],"aba":["阿坝县"],"ruoergaixian":["若尔盖县"],"ruoergai":["若尔盖县"],"hongyuanxian":["红原县"],"hongyuan":["红原县"],"kangdingshi":["康定市"],"kangding":["康定市"],"ludingxian":["泸定县"],"luding":["泸定县"],"danbaxian":["丹巴县"],"danba":["丹巴县"],"jiulongxian":["九龙县"],"jiulong":["九龙县"],"yajiangxian":["雅江县"],"yajiang":["雅江县"],"daofuxian":["道孚县"],"daofu":["道孚县"],"luhuoxian":["炉霍县"],"luhuo":["炉霍县"],"ganzixian":["甘孜县"],"ganzi":["甘孜县"],"xinlongxian":["新龙县"],"xinlong":["新龙县"],"degexian":["德格县"],"dege":["德格县"],"baiyuxian":["白玉县"],"baiyu":["白玉县"],"shiquxian":["石渠县"],"shiqu":["石渠县"],"sedaxian":["色达县"],"seda":["色达县"],"litangxian":["理塘县"],"litang":["理塘县"],"batangxian":["巴塘县"],"batang":["巴塘县"],"daochengxian":["稻城县"],"daocheng":["稻城县"],"derongxian":["得荣县"],"derong":["得荣县"],"xichangshi":["西昌市"],"xichang":["西昌市"],"huilishi":["会理市"],"huili":["会理市"],"mulizangzuzizhixian":["木里藏族自治县"],"mulizangzuzizhi":["木里藏族自治县"],"yanyuanxian":["盐源县"],"yanyuan":["盐源县"],"dechangxian":["德昌县"],"dechang":["德昌县"],"ningnanxian":["宁南县"],"ningnan":["宁南县"],"pugexian":["普格县"],"puge":["普格县"],"butuoxian":["布拖县"],"butuo":["布拖县"],"jinyangxian":["金阳县"],"jinyang":["金阳县"],"zhaojuexian":["昭觉县"],"zhaojue":["昭觉县"],"xidexian":["喜德县"],"xide":["喜德县"],"mianningxian":["冕宁县"],"mianning":["冕宁县"],"ganluoxian":["甘洛县"],"ganluo":["甘洛县"],"meiguxian":["美姑县"],"meigu":["美姑县"],"leiboxian":["雷波县"],"leibo":["雷波县"],"nanmingqu":["南明区"],"nanming":["南明区"],"yunyanqu":["云岩区"],"yunyan":["云岩区"],"huaxiqu":["花溪区"],"huaxi":["花溪区"],"wudangqu":["乌当区"],"wudang":["乌当区"],"guanshanhuqu":["观山湖区"],"guanshanhu":["观山湖区"],"kaiyangxian":["开阳县"],"kaiyang":["开阳县"],"xiuwenxian":["修文县"],"xiuwen":["修文县"],"qingzhenshi":["清镇市"],"qingzhen":["清镇市"],"liuzhitequ":["六枝特区"],"liuzhite":["六枝特区"],"shuichengqu":["水城区"],"shuicheng":["水城区"],"panzhoushi":["盘州市"],"panzhou":["盘州市"],"honghuagangqu":["红花岗区"],"honghuagang":["红花岗区"],"huichuanqu":["汇川区"],"huichuan":["汇川区"],"bozhouqu":["播州区"],"tongzixian":["桐梓县"],"tongzi":["桐梓县"],"suiyangxian":["绥阳县"],"zhenganxian":["正安县"],"zhengan":["正安县"],"daozhengelaozumiaozuzizhixian":["道真仡佬族苗族自治县"],"daozhengelaozumiaozuzizhi":["道真仡佬族苗族自治县"],"wuchuangelaozumiaozuzizhixian":["务川仡佬族苗族自治县"],"wuchuangelaozumiaozuzizhi":["务川仡佬族苗族自治县"],"fenggangxian":["凤冈县"],"fenggang":["凤冈县"],"meitanxian":["湄潭县"],"meitan":["湄潭县"],"yuqingxian":["余庆县"],"yuqing":["余庆县"],"chishuishi":["赤水市"],"chishui":["赤水市"],"renhuaishi":["仁怀市"],"renhuai":["仁怀市"],"xixiuqu":["西秀区"],"xixiu":["西秀区"],"pingbaqu":["平坝区"],"pingba":["平坝区"],"pudingxian":["普定县"],"puding":["普定县"],"zhenningbuyizumiaozuzizhixian":["镇宁布依族苗族自治县"],"zhenningbuyizumiaozuzizhi":["镇宁布依族苗族自治县"],"guanlingbuyizumiaozuzizhixian":["关岭布依族苗族自治县"],"guanlingbuyizumiaozuzizhi":["关岭布依族苗族自治县"],"ziyunmiaozubuyizuzizhixian":["紫云苗族布依族自治县"],"ziyunmiaozubuyizuzizhi":["紫云苗族布依族自治县"],"qixingguanqu":["七星关区"],"qixingguan":["七星关区"],"dafangxian":["大方县"],"dafang":["大方县"],"jinshaxian":["金沙县"],"jinsha":["金沙县"],"zhijinxian":["织金县"],"zhijin":["织金县"],"nayongxian":["纳雍县"],"nayong":["纳雍县"],"weiningyizuhuizumiaozuzizhixian":["威宁彝族回族苗族自治县"],"weiningyizuhuizumiaozuzizhi":["威宁彝族回族苗族自治县"],"hezhangxian":["赫章县"],"hezhang":["赫章县"],"qianxishi":["黔西市"],"bijiangqu":["碧江区"],"bijiang":["碧江区"],"wanshanqu":["万山区"],"wanshan":["万山区"],"jiangkouxian":["江口县"],"jiangkou":["江口县"],"yupingdongzuzizhixian":["玉屏侗族自治县"],"yupingdongzuzizhi":["玉屏侗族自治县"],"shiqianxian":["石阡县"],"shiqian":["石阡县"],"sinanxian":["思南县"],"sinan":["思南县"],"yinjiangtujiazumiaozuzizhixian":["印江土家族苗族自治县"],"yinjiangtujiazumiaozuzizhi":["印江土家族苗族自治县"],"dejiangxian":["德江县"],"dejiang":["德江县"],"yanhetujiazuzizhixian":["沿河土家族自治县"],"yanhetujiazuzizhi":["沿河土家族自治县"],"songtaomiaozuzizhixian":["松桃苗族自治县"],"songtaomiaozuzizhi":["松桃苗族自治县"],"xingyishi":["兴义市"],"xingyi":["兴义市"],"xingrenshi":["兴仁市"],"xingren":["兴仁市"],"puanxian":["普安县"],"puan":["普安县"],"qinglongxian":["晴隆县"],"qinglong":["晴隆县"],"zhenfengxian":["贞丰县"],"zhenfeng":["贞丰县"],"wangmoxian":["望谟县"],"wangmo":["望谟县"],"cehengxian":["册亨县"],"ceheng":["册亨县"],"anlongxian":["安龙县"],"anlong":["安龙县"],"kailishi":["凯里市"],"kaili":["凯里市"],"huangpingxian":["黄平县"],"huangping":["黄平县"],"shibingxian":["施秉县"],"shibing":["施秉县"],"sansuixian":["三穗县"],"sansui":["三穗县"],"zhenyuanxian":["镇远县","镇原县"],"zhenyuan":["镇远县","镇原县"],"cengongxian":["岑巩县"],"cengong":["岑巩县"],"tianzhuxian":["天柱县"],"tianzhu":["天柱县"],"jinpingxian":["锦屏县"],"jianhexian":["剑河县"],"jianhe":["剑河县"],"taijiangxian":["台江县"],"lipingxian":["黎平县"],"liping":["黎平县"],"rongjiangxian":["榕江县"],"rongjiang":["榕江县"],"congjiangxian":["从江县"],"congjiang":["从江县"],"leishanxian":["雷山县"],"leishan":["雷山县"],"majiangxian":["麻江县"],"majiang":["麻江县"],"danzhaixian":["丹寨县"],"danzhai":["丹寨县"],"douyunshi":["都匀市"],"douyun":["都匀市"],"fuquanshi":["福泉市"],"fuquan":["福泉市"],"liboxian":["荔波县"],"libo":["荔波县"],"guidingxian":["贵定县"],"guiding":["贵定县"],"wenganxian":["瓮安县"],"wengan":["瓮安县"],"dushanxian":["独山县"],"dushan":["独山县"],"pingtangxian":["平塘县"],"pingtang":["平塘县"],"luodianxian":["罗甸县"],"luodian":["罗甸县"],"changshunxian":["长顺县"],"changshun":["长顺县"],"longlixian":["龙里县"],"longli":["龙里县"],"huishuixian":["惠水县"],"huishui":["惠水县"],"sandoushuizuzizhixian":["三都水族自治县"],"sandoushuizuzizhi":["三都水族自治县"],"wuhuaqu":["五华区"],"panlongqu":["盘龙区"],"panlong":["盘龙区"],"guanduqu":["官渡区"],"guandu":["官渡区"],"dongchuanqu":["东川区"],"dongchuan":["东川区"],"chenggongqu":["呈贡区"],"chenggong":["呈贡区"],"jinningqu":["晋宁区"],"jinning":["晋宁区"],"fuminxian":["富民县"],"fumin":["富民县"],"yiliangxian":["宜良县","彝良县"],"yiliang":["宜良县","彝良县"],"shilinyizuzizhixian":["石林彝族自治县"],"shilinyizuzizhi":["石林彝族自治县"],"songmingxian":["嵩明县"],"songming":["嵩明县"],"luquanyizumiaozuzizhixian":["禄劝彝族苗族自治县"],"luquanyizumiaozuzizhi":["禄劝彝族苗族自治县"],"xundianhuizuyizuzizhixian":["寻甸回族彝族自治县"],"xundianhuizuyizuzizhi":["寻甸回族彝族自治县"],"anningshi":["安宁市"],"anning":["安宁市","安宁区"],"qilinqu":["麒麟区"],"qilin":["麒麟区"],"zhanyiqu":["沾益区"],"zhanyi":["沾益区"],"malongqu":["马龙区"],"malong":["马龙区"],"luliangxian":["陆良县"],"luliang":["陆良县"],"shizongxian":["师宗县"],"shizong":["师宗县"],"luopingxian":["罗平县"],"luoping":["罗平县"],"fuyuanxian":["富源县"],"huizexian":["会泽县"],"huize":["会泽县"],"xuanweishi":["宣威市"],"xuanwei":["宣威市"],"hongtaqu":["红塔区"],"hongta":["红塔区"],"jiangchuanqu":["江川区"],"jiangchuan":["江川区"],"tonghaixian":["通海县"],"tonghai":["通海县"],"huaningxian":["华宁县"],"huaning":["华宁县"],"yimenxian":["易门县"],"yimen":["易门县"],"eshanyizuzizhixian":["峨山彝族自治县"],"eshanyizuzizhi":["峨山彝族自治县"],"xinpingyizudaizuzizhixian":["新平彝族傣族自治县"],"xinpingyizudaizuzizhi":["新平彝族傣族自治县"],"yuanjianghanizuyizudaizuzizhixian":["元江哈尼族彝族傣族自治县"],"yuanjianghanizuyizudaizuzizhi":["元江哈尼族彝族傣族自治县"],"chengjiangshi":["澄江市"],"chengjiang":["澄江市"],"longyangqu":["隆阳区"],"longyang":["隆阳区"],"shidianxian":["施甸县"],"shidian":["施甸县"],"longlingxian":["龙陵县"],"longling":["龙陵县"],"tengchongshi":["腾冲市"],"tengchong":["腾冲市"],"zhaoyangqu":["昭阳区"],"zhaoyang":["昭阳区"],"ludianxian":["鲁甸县"],"ludian":["鲁甸县"],"qiaojiaxian":["巧家县"],"qiaojia":["巧家县"],"daguanxian":["大关县"],"yongshanxian":["永善县"],"yongshan":["永善县"],"suijiangxian":["绥江县"],"suijiang":["绥江县"],"zhenxiongxian":["镇雄县"],"zhenxiong":["镇雄县"],"weixinxian":["威信县"],"weixin":["威信县"],"shuifushi":["水富市"],"shuifu":["水富市"],"guchengqu":["古城区"],"yulongnaxizuzizhixian":["玉龙纳西族自治县"],"yulongnaxizuzizhi":["玉龙纳西族自治县"],"yongshengxian":["永胜县"],"yongsheng":["永胜县"],"huapingxian":["华坪县"],"huaping":["华坪县"],"ninglangyizuzizhixian":["宁蒗彝族自治县"],"ninglangyizuzizhi":["宁蒗彝族自治县"],"simaoqu":["思茅区"],"simao":["思茅区"],"ningerhanizuyizuzizhixian":["宁洱哈尼族彝族自治县"],"ningerhanizuyizuzizhi":["宁洱哈尼族彝族自治县"],"mojianghanizuzizhixian":["墨江哈尼族自治县"],"mojianghanizuzizhi":["墨江哈尼族自治县"],"jingdongyizuzizhixian":["景东彝族自治县"],"jingdongyizuzizhi":["景东彝族自治县"],"jinggudaizuyizuzizhixian":["景谷傣族彝族自治县"],"jinggudaizuyizuzizhi":["景谷傣族彝族自治县"],"zhenyuanyizuhanizulahuzuzizhixian":["镇沅彝族哈尼族拉祜族自治县"],"zhenyuanyizuhanizulahuzuzizhi":["镇沅彝族哈尼族拉祜族自治县"],"jiangchenghanizuyizuzizhixian":["江城哈尼族彝族自治县"],"jiangchenghanizuyizuzizhi":["江城哈尼族彝族自治县"],"mengliandaizulahuzuwazuzizhixian":["孟连傣族拉祜族佤族自治县"],"mengliandaizulahuzuwazuzizhi":["孟连傣族拉祜族佤族自治县"],"lancanglahuzuzizhixian":["澜沧拉祜族自治县"],"lancanglahuzuzizhi":["澜沧拉祜族自治县"],"ximengwazuzizhixian":["西盟佤族自治县"],"ximengwazuzizhi":["西盟佤族自治县"],"linxiangqu":["临翔区"],"fengqingxian":["凤庆县"],"fengqing":["凤庆县"],"yunxian":["云县"],"yun":["云县"],"yongdexian":["永德县"],"yongde":["永德县"],"zhenkangxian":["镇康县"],"zhenkang":["镇康县"],"shuangjianglahuzuwazubulangzudaizuzizhixian":["双江拉祜族佤族布朗族傣族自治县"],"shuangjianglahuzuwazubulangzudaizuzizhi":["双江拉祜族佤族布朗族傣族自治县"],"gengmadaizuwazuzizhixian":["耿马傣族佤族自治县"],"gengmadaizuwazuzizhi":["耿马傣族佤族自治县"],"cangyuanwazuzizhixian":["沧源佤族自治县"],"cangyuanwazuzizhi":["沧源佤族自治县"],"chuxiongshi":["楚雄市"],"chuxiong":["楚雄市"],"shuangbaixian":["双柏县"],"shuangbai":["双柏县"],"mudingxian":["牟定县"],"muding":["牟定县"],"nanhuaxian":["南华县"],"nanhua":["南华县"],"yaoanxian":["姚安县"],"yaoan":["姚安县"],"dayaoxian":["大姚县"],"dayao":["大姚县"],"yongrenxian":["永仁县"],"yongren":["永仁县"],"yuanmouxian":["元谋县"],"yuanmou":["元谋县"],"wudingxian":["武定县"],"wuding":["武定县"],"gejiushi":["个旧市"],"gejiu":["个旧市"],"mengzishi":["蒙自市"],"mengzi":["蒙自市"],"mileshi":["弥勒市"],"mile":["弥勒市"],"pingbianmiaozuzizhixian":["屏边苗族自治县"],"pingbianmiaozuzizhi":["屏边苗族自治县"],"jianshuixian":["建水县"],"jianshui":["建水县"],"shipingxian":["石屏县"],"shiping":["石屏县"],"honghexian":["红河县"],"honghe":["红河县"],"jinpingmiaozuyaozudaizuzizhixian":["金平苗族瑶族傣族自治县"],"jinpingmiaozuyaozudaizuzizhi":["金平苗族瑶族傣族自治县"],"hekouyaozuzizhixian":["河口瑶族自治县"],"hekouyaozuzizhi":["河口瑶族自治县"],"wenshanshi":["文山市"],"wenshan":["文山市"],"xichouxian":["西畴县"],"xichou":["西畴县"],"malipoxian":["麻栗坡县"],"malipo":["麻栗坡县"],"maguanxian":["马关县"],"maguan":["马关县"],"qiubeixian":["丘北县"],"qiubei":["丘北县"],"guangnanxian":["广南县"],"guangnan":["广南县"],"jinghongshi":["景洪市"],"jinghong":["景洪市"],"menghaixian":["勐海县"],"menghai":["勐海县"],"menglaxian":["勐腊县"],"mengla":["勐腊县"],"dalishi":["大理市"],"dali":["大理市","大荔县"],"yangbiyizuzizhixian":["漾濞彝族自治县"],"yangbiyizuzizhi":["漾濞彝族自治县"],"xiangyunxian":["祥云县"],"xiangyun":["祥云县"],"binchuanxian":["宾川县"],"binchuan":["宾川县"],"miduxian":["弥渡县"],"midu":["弥渡县"],"nanjianyizuzizhixian":["南涧彝族自治县"],"nanjianyizuzizhi":["南涧彝族自治县"],"weishanyizuhuizuzizhixian":["巍山彝族回族自治县"],"weishanyizuhuizuzizhi":["巍山彝族回族自治县"],"yongpingxian":["永平县"],"yongping":["永平县"],"yunlongxian":["云龙县"],"eryuanxian":["洱源县"],"eryuan":["洱源县"],"jianchuanxian":["剑川县"],"jianchuan":["剑川县"],"heqingxian":["鹤庆县"],"heqing":["鹤庆县"],"ruilishi":["瑞丽市"],"ruili":["瑞丽市"],"mangshi":["芒市"],"mang":["芒市"],"lianghexian":["梁河县"],"lianghe":["梁河县"],"yingjiangxian":["盈江县"],"lushuishi":["泸水市"],"lushui":["泸水市"],"fugongxian":["福贡县"],"fugong":["福贡县"],"gongshandulongzunuzuzizhixian":["贡山独龙族怒族自治县"],"gongshandulongzunuzuzizhi":["贡山独龙族怒族自治县"],"lanpingbaizupumizuzizhixian":["兰坪白族普米族自治县"],"lanpingbaizupumizuzizhi":["兰坪白族普米族自治县"],"xianggelilashi":["香格里拉市"],"xianggelila":["香格里拉市"],"deqinxian":["德钦县"],"deqin":["德钦县"],"weixilisuzuzizhixian":["维西傈僳族自治县"],"weixilisuzuzizhi":["维西傈僳族自治县"],"chengguanqu":["城关区"],"chengguan":["城关区"],"duilongdeqingqu":["堆龙德庆区"],"duilongdeqing":["堆龙德庆区"],"daziqu":["达孜区"],"dazi":["达孜区"],"linzhouxian":["林周县"],"dangxiongxian":["当雄县"],"dangxiong":["当雄县"],"nimuxian":["尼木县"],"nimu":["尼木县"],"qushuixian":["曲水县"],"qushui":["曲水县"],"mozhugongkaxian":["墨竹工卡县"],"mozhugongka":["墨竹工卡县"],"geermuzangqinggongyeyuanqu":["格尔木藏青工业园区"],"geermuzangqinggongyeyuan":["格尔木藏青工业园区"],"lasajingjijishukaifaqu":["拉萨经济技术开发区"],"lasajingjijishukaifa":["拉萨经济技术开发区"],"dazigongyeyuanqu":["达孜工业园区"],"dazigongyeyuan":["达孜工业园区"],"sangzhuziqu":["桑珠孜区"],"sangzhuzi":["桑珠孜区"],"nanmulinxian":["南木林县"],"nanmulin":["南木林县"],"jiangzixian":["江孜县"],"jiangzi":["江孜县"],"dingrixian":["定日县"],"dingri":["定日县"],"sajiaxian":["萨迦县"],"sajia":["萨迦县"],"lazixian":["拉孜县"],"lazi":["拉孜县"],"angrenxian":["昂仁县"],"angren":["昂仁县"],"xietongmenxian":["谢通门县"],"xietongmen":["谢通门县"],"bailangxian":["白朗县"],"bailang":["白朗县"],"renbuxian":["仁布县"],"renbu":["仁布县"],"kangmaxian":["康马县"],"kangma":["康马县"],"dingjiexian":["定结县"],"dingjie":["定结县"],"zhongbaxian":["仲巴县"],"zhongba":["仲巴县"],"yadongxian":["亚东县"],"yadong":["亚东县"],"jilongxian":["吉隆县"],"jilong":["吉隆县"],"nielamuxian":["聂拉木县"],"nielamu":["聂拉木县"],"sagaxian":["萨嘎县"],"saga":["萨嘎县"],"gangbaxian":["岗巴县"],"gangba":["岗巴县"],"karuoqu":["卡若区"],"karuo":["卡若区"],"jiangdaxian":["江达县"],"jiangda":["江达县"],"gongjuexian":["贡觉县"],"gongjue":["贡觉县"],"leiwuqixian":["类乌齐县"],"leiwuqi":["类乌齐县"],"dingqingxian":["丁青县"],"dingqing":["丁青县"],"chayaxian":["察雅县"],"chaya":["察雅县"],"basuxian":["八宿县"],"basu":["八宿县"],"zuogongxian":["左贡县"],"zuogong":["左贡县"],"mangkangxian":["芒康县"],"mangkang":["芒康县"],"luolongxian":["洛隆县"],"bianbaxian":["边坝县"],"bianba":["边坝县"],"bayiqu":["巴宜区"],"bayi":["巴宜区"],"gongbujiangdaxian":["工布江达县"],"gongbujiangda":["工布江达县"],"motuoxian":["墨脱县"],"motuo":["墨脱县"],"bomixian":["波密县"],"bomi":["波密县"],"chayuxian":["察隅县"],"chayu":["察隅县"],"langxian":["朗县"],"lang":["朗县"],"milinshi":["米林市"],"milin":["米林市"],"naidongqu":["乃东区"],"naidong":["乃东区"],"zhanangxian":["扎囊县"],"zhanang":["扎囊县"],"gonggaxian":["贡嘎县"],"gongga":["贡嘎县"],"sangrixian":["桑日县"],"sangri":["桑日县"],"qiongjiexian":["琼结县"],"qiongjie":["琼结县"],"qusongxian":["曲松县"],"qusong":["曲松县"],"cuomeixian":["措美县"],"cuomei":["措美县"],"luozhaxian":["洛扎县"],"luozha":["洛扎县"],"jiachaxian":["加查县"],"jiacha":["加查县"],"longzixian":["隆子县"],"longzi":["隆子县"],"langkazixian":["浪卡子县"],"langkazi":["浪卡子县"],"cuonashi":["错那市"],"cuona":["错那市"],"seniqu":["色尼区"],"seni":["色尼区"],"jialixian":["嘉黎县"],"jiali":["嘉黎县"],"biruxian":["比如县"],"biru":["比如县"],"nierongxian":["聂荣县"],"nierong":["聂荣县"],"anduoxian":["安多县"],"anduo":["安多县"],"shenzhaxian":["申扎县"],"shenzha":["申扎县"],"suoxian":["索县"],"suo":["索县"],"bangexian":["班戈县"],"bange":["班戈县"],"baqingxian":["巴青县"],"baqing":["巴青县"],"nimaxian":["尼玛县"],"nima":["尼玛县"],"shuanghuxian":["双湖县"],"shuanghu":["双湖县"],"pulanxian":["普兰县"],"pulan":["普兰县"],"zhadaxian":["札达县"],"zhada":["札达县"],"gaerxian":["噶尔县"],"gaer":["噶尔县"],"rituxian":["日土县"],"ritu":["日土县"],"gejixian":["革吉县"],"geji":["革吉县"],"gaizexian":["改则县"],"gaize":["改则县"],"cuoqinxian":["措勤县"],"cuoqin":["措勤县"],"lianhuqu":["莲湖区"],"lianhu":["莲湖区"],"baqiaoqu":["灞桥区"],"baqiao":["灞桥区"],"weiyangqu":["未央区"],"weiyang":["未央区"],"yantaqu":["雁塔区"],"yanta":["雁塔区"],"yanliangqu":["阎良区"],"yanliang":["阎良区"],"lintongqu":["临潼区"],"lintong":["临潼区"],"gaolingqu":["高陵区"],"gaoling":["高陵区"],"huyiqu":["鄠邑区"],"huyi":["鄠邑区"],"lantianxian":["蓝田县"],"lantian":["蓝田县"],"zhouzhixian":["周至县"],"zhouzhi":["周至县"],"wangyiqu":["王益区"],"wangyi":["王益区"],"yintaiqu":["印台区"],"yintai":["印台区"],"yaozhouqu":["耀州区"],"yaozhou":["耀州区"],"yijunxian":["宜君县"],"yijun":["宜君县"],"jintaiqu":["金台区"],"jintai":["金台区"],"chencangqu":["陈仓区"],"chencang":["陈仓区"],"fengxiangqu":["凤翔区"],"fengxiang":["凤翔区"],"qishanxian":["岐山县"],"qishan":["岐山县"],"fufengxian":["扶风县"],"fufeng":["扶风县"],"mei":["眉县"],"longxian":["陇县"],"long":["陇县"],"qianyangxian":["千阳县"],"qianyang":["千阳县"],"linyouxian":["麟游县"],"linyou":["麟游县"],"taibaixian":["太白县"],"taibai":["太白县"],"qindouqu":["秦都区"],"qindou":["秦都区"],"yanglingqu":["杨陵区"],"yangling":["杨陵区"],"sanyuanxian":["三原县"],"jingyangxian":["泾阳县"],"qianxian":["乾县"],"qian":["乾县"],"liquanxian":["礼泉县"],"liquan":["礼泉县"],"yongshouxian":["永寿县"],"yongshou":["永寿县"],"changwuxian":["长武县"],"changwu":["长武县"],"xunyixian":["旬邑县"],"xunyi":["旬邑县"],"chunhuaxian":["淳化县"],"chunhua":["淳化县"],"wugongxian":["武功县"],"wugong":["武功县"],"xingpingshi":["兴平市"],"xingping":["兴平市"],"linweiqu":["临渭区"],"linwei":["临渭区"],"huazhouqu":["华州区"],"tongguanxian":["潼关县"],"dalixian":["大荔县"],"heyangxian":["合阳县"],"heyang":["合阳县"],"chengchengxian":["澄城县"],"chengcheng":["澄城县"],"baishuixian":["白水县"],"baishui":["白水县"],"hanchengshi":["韩城市"],"hancheng":["韩城市"],"huayinshi":["华阴市"],"huayin":["华阴市"],"baotaqu":["宝塔区"],"baota":["宝塔区"],"ansaiqu":["安塞区"],"ansai":["安塞区"],"yanchangxian":["延长县"],"yanchang":["延长县"],"yanchuanxian":["延川县"],"yanchuan":["延川县"],"zhidanxian":["志丹县"],"zhidan":["志丹县"],"wuqixian":["吴起县"],"wuqi":["吴起县"],"ganquanxian":["甘泉县"],"ganquan":["甘泉县"],"fuxian":["富县"],"fu":["富县"],"luochuanxian":["洛川县"],"luochuan":["洛川县"],"huanglongxian":["黄龙县"],"huanglong":["黄龙县"],"huanglingxian":["黄陵县"],"huangling":["黄陵县"],"zichangshi":["子长市"],"zichang":["子长市"],"hantaiqu":["汉台区"],"hantai":["汉台区"],"nanzhengqu":["南郑区"],"nanzheng":["南郑区"],"chengguxian":["城固县"],"chenggu":["城固县"],"yangxian":["洋县"],"yang":["洋县"],"xixiangxian":["西乡县"],"xixiang":["西乡县"],"mianxian":["勉县"],"mian":["勉县"],"ningqiangxian":["宁强县"],"ningqiang":["宁强县"],"zhenbaxian":["镇巴县"],"zhenba":["镇巴县"],"liubaxian":["留坝县"],"liuba":["留坝县"],"fopingxian":["佛坪县"],"foping":["佛坪县"],"yuyangqu":["榆阳区"],"yuyang":["榆阳区"],"fuguxian":["府谷县"],"fugu":["府谷县"],"jingbianxian":["靖边县"],"jingbian":["靖边县"],"dingbianxian":["定边县"],"dingbian":["定边县"],"suidexian":["绥德县"],"suide":["绥德县"],"mizhixian":["米脂县"],"mizhi":["米脂县"],"wubaoxian":["吴堡县"],"wubao":["吴堡县"],"qingjianxian":["清涧县"],"qingjian":["清涧县"],"zizhouxian":["子洲县"],"zizhou":["子洲县"],"shenmushi":["神木市"],"shenmu":["神木市"],"hanbinqu":["汉滨区"],"hanbin":["汉滨区"],"hanyinxian":["汉阴县"],"hanyin":["汉阴县"],"shiquanxian":["石泉县"],"shiquan":["石泉县"],"ningshanxian":["宁陕县"],"ningshan":["宁陕县"],"ziyangxian":["紫阳县"],"langaoxian":["岚皋县"],"langao":["岚皋县"],"pinglixian":["平利县"],"pingli":["平利县"],"baihexian":["白河县"],"baihe":["白河县"],"xunyangshi":["旬阳市"],"shangzhouqu":["商州区"],"shangzhou":["商州区"],"luonanxian":["洛南县"],"luonan":["洛南县"],"danfengxian":["丹凤县"],"danfeng":["丹凤县"],"shangnanxian":["商南县"],"shangnan":["商南县"],"shanyangxian":["山阳县"],"zhenanxian":["镇安县"],"zhashuixian":["柞水县"],"zhashui":["柞水县"],"qilihequ":["七里河区"],"qilihe":["七里河区"],"xiguqu":["西固区"],"xigu":["西固区"],"anningqu":["安宁区"],"hongguqu":["红古区"],"honggu":["红古区"],"yongdengxian":["永登县"],"yongdeng":["永登县"],"gaolanxian":["皋兰县"],"gaolan":["皋兰县"],"yuzhongxian":["榆中县"],"lanzhouxinqu":["兰州新区"],"lanzhouxin":["兰州新区"],"jinchuanqu":["金川区"],"yongchangxian":["永昌县"],"yongchang":["永昌县"],"baiyinqu":["白银区"],"pingchuanqu":["平川区"],"pingchuan":["平川区"],"jingyuanxian":["靖远县","泾源县"],"jingyuan":["靖远县","泾源县"],"huiningxian":["会宁县"],"huining":["会宁县"],"jingtaixian":["景泰县"],"jingtai":["景泰县"],"qinzhouqu":["秦州区"],"maijiqu":["麦积区"],"maiji":["麦积区"],"qingshuixian":["清水县"],"qingshui":["清水县"],"qinanxian":["秦安县"],"qinan":["秦安县"],"ganguxian":["甘谷县"],"gangu":["甘谷县"],"zhangjiachuanhuizuzizhixian":["张家川回族自治县"],"zhangjiachuanhuizuzizhi":["张家川回族自治县"],"liangzhouqu":["凉州区"],"liangzhou":["凉州区"],"minqinxian":["民勤县"],"minqin":["民勤县"],"gulangxian":["古浪县"],"gulang":["古浪县"],"tianzhuzangzuzizhixian":["天祝藏族自治县"],"tianzhuzangzuzizhi":["天祝藏族自治县"],"ganzhouqu":["甘州区"],"sunanyuguzuzizhixian":["肃南裕固族自治县"],"sunanyuguzuzizhi":["肃南裕固族自治县"],"minyuexian":["民乐县"],"minyue":["民乐县"],"linzexian":["临泽县"],"linze":["临泽县"],"gaotaixian":["高台县"],"gaotai":["高台县"],"shandanxian":["山丹县"],"shandan":["山丹县"],"kongtongqu":["崆峒区"],"kongtong":["崆峒区"],"jingchuanxian":["泾川县"],"jingchuan":["泾川县"],"lingtaixian":["灵台县"],"lingtai":["灵台县"],"chongxinxian":["崇信县"],"chongxin":["崇信县"],"zhuanglangxian":["庄浪县"],"zhuanglang":["庄浪县"],"jingningxian":["静宁县"],"jingning":["静宁县"],"huatingshi":["华亭市"],"huating":["华亭市"],"suzhouqu":["肃州区"],"jintaxian":["金塔县"],"jinta":["金塔县"],"guazhouxian":["瓜州县"],"guazhou":["瓜州县"],"subeimengguzuzizhixian":["肃北蒙古族自治县"],"subeimengguzuzizhi":["肃北蒙古族自治县"],"akesaihasakezuzizhixian":["阿克塞哈萨克族自治县"],"akesaihasakezuzizhi":["阿克塞哈萨克族自治县"],"yumenshi":["玉门市"],"yumen":["玉门市"],"dunhuangshi":["敦煌市"],"dunhuang":["敦煌市"],"xifengqu":["西峰区"],"qingchengxian":["庆城县"],"huanxian":["环县"],"huan":["环县"],"huachixian":["华池县"],"huachi":["华池县"],"heshuixian":["合水县"],"heshui":["合水县"],"zhengningxian":["正宁县"],"zhengning":["正宁县"],"ningxian":["宁县"],"ning":["宁县"],"andingqu":["安定区"],"anding":["安定区"],"tongweixian":["通渭县"],"tongwei":["通渭县"],"longxixian":["陇西县"],"longxi":["陇西县"],"lintaoxian":["临洮县"],"lintao":["临洮县"],"zhangxian":["漳县"],"zhang":["漳县"],"minxian":["岷县"],"min":["岷县"],"wudouqu":["武都区"],"wudou":["武都区"],"chengxian":["成县"],"dangchangxian":["宕昌县"],"dangchang":["宕昌县"],"kangxian":["康县"],"kang":["康县"],"xihexian":["西和县"],"hui":["徽县"],"liangdangxian":["两当县"],"liangdang":["两当县"],"linxiashi":["临夏市"],"linxia":["临夏市","临夏县"],"linxiaxian":["临夏县"],"kanglexian":["康乐县"],"kangle":["康乐县"],"yongjingxian":["永靖县"],"yongjing":["永靖县"],"guanghexian":["广河县"],"guanghe":["广河县"],"hezhengxian":["和政县"],"hezheng":["和政县"],"dongxiangzuzizhixian":["东乡族自治县"],"dongxiangzuzizhi":["东乡族自治县"],"jishishanbaoanzudongxiangzusalazuzizhixian":["积石山保安族东乡族撒拉族自治县"],"jishishanbaoanzudongxiangzusalazuzizhi":["积石山保安族东乡族撒拉族自治县"],"hezuoshi":["合作市"],"hezuo":["合作市"],"lintanxian":["临潭县"],"lintan":["临潭县"],"zhuonixian":["卓尼县"],"zhuoni":["卓尼县"],"zhouquxian":["舟曲县"],"zhouqu":["舟曲县"],"diebuxian":["迭部县"],"diebu":["迭部县"],"maquxian":["玛曲县"],"maqu":["玛曲县"],"luquxian":["碌曲县"],"luqu":["碌曲县"],"xiahexian":["夏河县"],"xiahe":["夏河县"],"chengdongqu":["城东区"],"chengdong":["城东区"],"chengxiqu":["城西区"],"chengxi":["城西区"],"chengbeiqu":["城北区"],"chengbei":["城北区"],"huangzhongqu":["湟中区"],"huangzhong":["湟中区"],"datonghuizutuzuzizhixian":["大通回族土族自治县"],"datonghuizutuzuzizhi":["大通回族土族自治县"],"huangyuanxian":["湟源县"],"huangyuan":["湟源县"],"ledouqu":["乐都区"],"ledou":["乐都区"],"pinganqu":["平安区"],"pingan":["平安区"],"minhehuizutuzuzizhixian":["民和回族土族自治县"],"minhehuizutuzuzizhi":["民和回族土族自治县"],"huzhutuzuzizhixian":["互助土族自治县"],"huzhutuzuzizhi":["互助土族自治县"],"hualonghuizuzizhixian":["化隆回族自治县"],"hualonghuizuzizhi":["化隆回族自治县"],"xunhuasalazuzizhixian":["循化撒拉族自治县"],"xunhuasalazuzizhi":["循化撒拉族自治县"],"menyuanhuizuzizhixian":["门源回族自治县"],"menyuanhuizuzizhi":["门源回族自治县"],"qilianxian":["祁连县"],"qilian":["祁连县"],"gangchaxian":["刚察县"],"gangcha":["刚察县"],"jianzhaxian":["尖扎县"],"jianzha":["尖扎县"],"zekuxian":["泽库县"],"zeku":["泽库县"],"henanmengguzuzizhixian":["河南蒙古族自治县"],"henanmengguzuzizhi":["河南蒙古族自治县"],"gonghexian":["共和县"],"gonghe":["共和县"],"tongdexian":["同德县"],"tongde":["同德县"],"guidexian":["贵德县"],"guide":["贵德县"],"xinghaixian":["兴海县"],"xinghai":["兴海县"],"guinanxian":["贵南县"],"guinan":["贵南县"],"maqinxian":["玛沁县"],"maqin":["玛沁县"],"banmaxian":["班玛县"],"banma":["班玛县"],"gandexian":["甘德县"],"gande":["甘德县"],"darixian":["达日县"],"dari":["达日县"],"jiuzhixian":["久治县"],"jiuzhi":["久治县"],"maduoxian":["玛多县"],"maduo":["玛多县"],"zaduoxian":["杂多县"],"zaduo":["杂多县"],"chengduoxian":["称多县"],"chengduo":["称多县"],"zhiduoxian":["治多县"],"zhiduo":["治多县"],"nangqianxian":["囊谦县"],"nangqian":["囊谦县"],"qumalaixian":["曲麻莱县"],"qumalai":["曲麻莱县"],"geermushi":["格尔木市"],"geermu":["格尔木市"],"delinghashi":["德令哈市"],"delingha":["德令哈市"],"mangyashi":["茫崖市"],"mangya":["茫崖市"],"wulanxian":["乌兰县"],"wulan":["乌兰县"],"doulanxian":["都兰县"],"doulan":["都兰县"],"tianjunxian":["天峻县"],"tianjun":["天峻县"],"dachaidanxingzhengweiyuanhui":["大柴旦行政委员会"],"xingqingqu":["兴庆区"],"xingqing":["兴庆区"],"xixiaqu":["西夏区"],"jinfengqu":["金凤区"],"jinfeng":["金凤区"],"yongningxian":["永宁县"],"helanxian":["贺兰县"],"helan":["贺兰县"],"lingwushi":["灵武市"],"lingwu":["灵武市"],"dawukouqu":["大武口区"],"dawukou":["大武口区"],"huinongqu":["惠农区"],"huinong":["惠农区"],"pingluoxian":["平罗县"],"pingluo":["平罗县"],"litongqu":["利通区"],"litong":["利通区"],"hongsibaoqu":["红寺堡区"],"hongsibao":["红寺堡区"],"yanchixian":["盐池县"],"yanchi":["盐池县"],"tongxinxian":["同心县"],"tongxin":["同心县"],"qingtongxiashi":["青铜峡市"],"qingtongxia":["青铜峡市"],"xijixian":["西吉县"],"xiji":["西吉县"],"longdexian":["隆德县"],"longde":["隆德县"],"pengyangxian":["彭阳县"],"pengyang":["彭阳县"],"shapotouqu":["沙坡头区"],"shapotou":["沙坡头区"],"zhongningxian":["中宁县"],"zhongning":["中宁县"],"haiyuanxian":["海原县"],"haiyuan":["海原县"],"tianshanqu":["天山区"],"tianshan":["天山区"],"shayibakequ":["沙依巴克区"],"shayibake":["沙依巴克区"],"xinshiqu":["新市区"],"xinshi":["新市区"],"shuimogouqu":["水磨沟区"],"shuimogou":["水磨沟区"],"toutunhequ":["头屯河区"],"toutunhe":["头屯河区"],"dabanchengqu":["达坂城区"],"dabancheng":["达坂城区"],"midongqu":["米东区"],"midong":["米东区"],"wulumuqixian":["乌鲁木齐县"],"dushanziqu":["独山子区"],"dushanzi":["独山子区"],"kelamayiqu":["克拉玛依区"],"baijiantanqu":["白碱滩区"],"baijiantan":["白碱滩区"],"wuerhequ":["乌尔禾区"],"wuerhe":["乌尔禾区"],"gaochangqu":["高昌区"],"gaochang":["高昌区"],"shanshanxian":["鄯善县"],"shanshan":["鄯善县"],"tuokexunxian":["托克逊县"],"tuokexun":["托克逊县"],"balikunhasakezizhixian":["巴里坤哈萨克自治县"],"balikunhasakezizhi":["巴里坤哈萨克自治县"],"yiwuxian":["伊吾县"],"changjishi":["昌吉市"],"changji":["昌吉市"],"fukangshi":["阜康市"],"fukang":["阜康市"],"hutubixian":["呼图壁县"],"hutubi":["呼图壁县"],"manasixian":["玛纳斯县"],"manasi":["玛纳斯县"],"qitaixian":["奇台县"],"qitai":["奇台县"],"jimusaerxian":["吉木萨尔县"],"jimusaer":["吉木萨尔县"],"muleihasakezizhixian":["木垒哈萨克自治县"],"muleihasakezizhi":["木垒哈萨克自治县"],"boleshi":["博乐市"],"bole":["博乐市"],"alashankoushi":["阿拉山口市"],"alashankou":["阿拉山口市"],"jinghexian":["精河县"],"jinghe":["精河县"],"wenquanxian":["温泉县"],"wenquan":["温泉县"],"kuerleshi":["库尔勒市"],"kuerle":["库尔勒市"],"luntaixian":["轮台县"],"luntai":["轮台县"],"weilixian":["尉犁县"],"weili":["尉犁县"],"ruoqiangxian":["若羌县"],"ruoqiang":["若羌县"],"qiemoxian":["且末县"],"qiemo":["且末县"],"yanqihuizuzizhixian":["焉耆回族自治县"],"yanqihuizuzizhi":["焉耆回族自治县"],"hejingxian":["和静县"],"hejing":["和静县"],"heshuoxian":["和硕县"],"heshuo":["和硕县"],"bohuxian":["博湖县"],"bohu":["博湖县"],"akesushi":["阿克苏市"],"kucheshi":["库车市"],"kuche":["库车市"],"wensuxian":["温宿县"],"wensu":["温宿县"],"shayaxian":["沙雅县"],"shaya":["沙雅县"],"baichengxian":["拜城县"],"wushenxian":["乌什县"],"awatixian":["阿瓦提县"],"awati":["阿瓦提县"],"kepingxian":["柯坪县"],"keping":["柯坪县"],"atushenshi":["阿图什市"],"atushen":["阿图什市"],"aketaoxian":["阿克陶县"],"aketao":["阿克陶县"],"aheqixian":["阿合奇县"],"aheqi":["阿合奇县"],"wuqiaxian":["乌恰县"],"wuqia":["乌恰县"],"kashenshi":["喀什市"],"shufuxian":["疏附县"],"shufu":["疏附县"],"shulexian":["疏勒县"],"shule":["疏勒县"],"yingjishaxian":["英吉沙县"],"yingjisha":["英吉沙县"],"zepuxian":["泽普县"],"zepu":["泽普县"],"shachexian":["莎车县"],"shache":["莎车县"],"yechengxian":["叶城县"],"yecheng":["叶城县"],"maigaitixian":["麦盖提县"],"maigaiti":["麦盖提县"],"yuepuhuxian":["岳普湖县"],"yuepuhu":["岳普湖县"],"jiashixian":["伽师县"],"jiashi":["伽师县"],"bachuxian":["巴楚县"],"bachu":["巴楚县"],"tashenkuergantajikezizhixian":["塔什库尔干塔吉克自治县"],"tashenkuergantajikezizhi":["塔什库尔干塔吉克自治县"],"hetianshi":["和田市"],"hetianxian":["和田县"],"moyuxian":["墨玉县"],"moyu":["墨玉县"],"pishanxian":["皮山县"],"pishan":["皮山县"],"luopuxian":["洛浦县"],"luopu":["洛浦县"],"celexian":["策勒县"],"cele":["策勒县"],"minfengxian":["民丰县"],"minfeng":["民丰县"],"yiningshi":["伊宁市"],"yining":["伊宁市","伊宁县"],"kuitunshi":["奎屯市"],"kuitun":["奎屯市"],"huoerguosishi":["霍尔果斯市"],"huoerguosi":["霍尔果斯市"],"yiningxian":["伊宁县"],"chabuchaerxibozizhixian":["察布查尔锡伯自治县"],"chabuchaerxibozizhi":["察布查尔锡伯自治县"],"huochengxian":["霍城县"],"huocheng":["霍城县"],"gongliuxian":["巩留县"],"gongliu":["巩留县"],"xinyuanxian":["新源县"],"xinyuan":["新源县"],"zhaosuxian":["昭苏县"],"zhaosu":["昭苏县"],"tekesixian":["特克斯县"],"tekesi":["特克斯县"],"nilekexian":["尼勒克县"],"nileke":["尼勒克县"],"tachengshi":["塔城市"],"wusushi":["乌苏市"],"wusu":["乌苏市"],"shawanshi":["沙湾市"],"eminxian":["额敏县"],"emin":["额敏县"],"tuolixian":["托里县"],"tuoli":["托里县"],"yuminxian":["裕民县"],"yumin":["裕民县"],"hebukesaiermengguzizhixian":["和布克赛尔蒙古自治县"],"hebukesaiermengguzizhi":["和布克赛尔蒙古自治县"],"aletaishi":["阿勒泰市"],"buerjinxian":["布尔津县"],"buerjin":["布尔津县"],"fuyunxian":["富蕴县"],"fuyun":["富蕴县"],"fuhaixian":["福海县"],"fuhai":["福海县"],"habahexian":["哈巴河县"],"habahe":["哈巴河县"],"jimunaixian":["吉木乃县"],"jimunai":["吉木乃县"],"shihezishi":["石河子市"],"shihezi":["石河子市"],"alaershi":["阿拉尔市"],"alaer":["阿拉尔市"],"tumushukeshi":["图木舒克市"],"tumushuke":["图木舒克市"],"wujiaqushi":["五家渠市"],"wujiaqu":["五家渠市"],"beitunshi":["北屯市"],"beitun":["北屯市"],"tiemenguanshi":["铁门关市"],"tiemenguan":["铁门关市"],"shuangheshi":["双河市"],"shuanghe":["双河市"],"kekedalashi":["可克达拉市"],"kekedala":["可克达拉市"],"kunyushi":["昆玉市"],"kunyu":["昆玉市"],"huyangheshi":["胡杨河市"],"huyanghe":["胡杨河市"],"xinxingshi":["新星市"],"baiyangshi":["白杨市"],"baiyang":["白杨市"]};
  const suggest=()=>{const q=input()?.value.trim();if(!q||!/^[a-zA-Z \-]+$/.test(q)){$('#osk-suggest').innerHTML='';return;}const seq=++suggestSeq;clearTimeout(suggestTimer);suggestTimer=setTimeout(async()=>{
    try{
      // Some county-level names are only indexed with spaced romanisation (Xi Xian), not as one
      // word. Try the typed form first, then a split before the 县/城 suffix, and merge.
      const qs=[q],low=q.toLowerCase();
      if(low.endsWith('xian')&&low.length>4){const pre=q.slice(0,-4).trim();if(pre)qs.push(pre+' xian');}
      if(low.endsWith('cheng')&&low.length>5){const pre=q.slice(0,-5).trim();if(pre)qs.push(pre+' cheng');}
      const out=[];
      for(const qq of qs){
        const res=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(qq)+'&count=8&language=zh&format=json',{cache:'no-store'});
        if(seq!==suggestSeq)return;
        const data=await res.json();
        for(const pl of (data.results||[])){if(!out.some(x=>x.name===pl.name&&Math.abs(x.latitude-pl.latitude)<0.01))out.push(pl);}
      }
      const row=$('#osk-suggest');if(!row)return;
      const locals=[],seen=new Set();for(const [py,arr] of Object.entries(PINYIN_ZH)){if(!py.startsWith(low)||low.length<3)continue;for(const name of (Array.isArray(arr)?arr:[arr])){if(seen.has(name)||out.some(x=>x.name===name||x.name===name+'市'))continue;seen.add(name);locals.push([py,name]);if(locals.length>=8)break;}if(locals.length>=8)break;}
      const localHtml=locals.map(([py,name])=>'<button type="button" class="osk-city" data-local="'+py+'" data-name="'+name+'">'+name+'</button>').join('');
      row.innerHTML=out.slice(0,10).map(pl=>{const zh0=PINYIN_ZH[String(pl.name).toLowerCase().replace(/[^a-z]/g,'')];const zh=Array.isArray(zh0)?zh0[0]:zh0;const label=(zh||pl.name)+(pl.admin1?' · '+pl.admin1:'');return '<button type="button" class="osk-city" data-place="'+encodeURIComponent(JSON.stringify({name:zh||pl.name,latitude:pl.latitude,longitude:pl.longitude}))+'">'+label+'</button>';}).join('')+localHtml||(q.length>2?'<span class="osk-hint">没找到，试试加空格分词（如 xi xian）</span>':'');
    }catch{}
  },350);};  const applyPlace=(place)=>{settings.location={name:place.name,latitude:place.latitude,longitude:place.longitude};settings.autoWeather=true;weatherData=null;sunTimes=null;autoNightState=null;weatherError=null;weatherFailures=0;clearTimeout(weatherRetryTimer);weatherRetryTimer=0;weatherRequest++;persist();applyWeather();renderWeather();const el3=input();if(el3)el3.value=place.name;fetchWeather(true);};
  host.addEventListener('click',e=>{const cand=e.target.closest('[data-place]');if(cand){try{applyPlace(JSON.parse(decodeURIComponent(cand.dataset.place)));}catch{}host.classList.add('hidden');return;}},true);
  host.addEventListener('click',e=>{
    const key=e.target.closest('[data-key]');
    if(key){if(key.dataset.key==='back'){const el=input();el.value=el.value.slice(0,-1);el.dispatchEvent(new Event('input',{bubbles:true}));}else put(key.dataset.key);suggest();return;}
    const toggle=e.target.closest('#osk-mode-toggle');
    if(toggle){const on=toggle.getAttribute('aria-pressed')==='true';toggle.setAttribute('aria-pressed',String(!on));toggle.textContent=on?'拼音':'中文';$('#osk-alpha').hidden=!on;$('#osk-hanzi').hidden=on;return;}
    const localBtn=e.target.closest('[data-local]');
    if(localBtn){const py=localBtn.dataset.local,zh=localBtn.dataset.name||py;(async()=>{const qs=[zh,py,py.endsWith('xian')?py.slice(0,-4)+' xian':null].filter(Boolean);for(const qq of qs){try{const res=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(qq)+'&count=3&language=zh&format=json',{cache:'no-store'});const data=await res.json();const pl=(data.results||[])[0];if(pl){applyPlace({name:zh,latitude:pl.latitude,longitude:pl.longitude});host.classList.add('hidden');return;}}catch{}}toast('这个地名暂时没有坐标数据，试试附近的市');host.classList.add('hidden');})();return;}
    if(e.target.closest('#osk-close'))host.classList.add('hidden');
  });
  // The keyboard closes on its own terms only: × or a click outside it. Typing never kicks it away.
  document.addEventListener('click',e=>{if(host.classList.contains('hidden'))return;if(host.contains(e.target)||e.target===input()||e.target.closest('#city-manual'))return;host.classList.add('hidden');});
  document.addEventListener('focusin',e=>{if(e.target!==input())return;host.classList.remove('hidden');const ir=input().getBoundingClientRect(),pr=document.querySelector('#panel').getBoundingClientRect();host.style.transform='none';host.style.left=Math.max(pr.left+4,Math.min(ir.left+ir.width/2-252,pr.right-508))+'px';host.style.bottom=Math.max(pr.top+4,Math.min(innerHeight-ir.top+50,pr.bottom-210))+'px';});
}
// Tapping is the fast path in a wallpaper: a grid of common cities picks the weather in one
// tap, and the keyboard only appears when a city outside the grid is wanted.
// Province -> city -> district cascade: three small grids beat one giant list, and the
// confirm step matches exactly what the person picked instead of a typed guess.
const REGIONS={
  '北京':{cities:['北京市','东城区','西城区','朝阳区','海淀区','丰台区','石景山区','通州区','昌平区','大兴区','顺义区','房山区']},
  '上海':{cities:['上海市','黄浦区','徐汇区','长宁区','静安区','普陀区','虹口区','杨浦区','浦东新区','闵行区','宝山区','嘉定区','松江区','青浦区']},
  '天津':{cities:['天津市','和平区','河东区','河西区','南开区','河北区','红桥区','东丽区','西青区','津南区','北辰区','武清区','滨海新区']},
  '重庆':{cities:['重庆市','渝中区','江北区','南岸区','九龙坡区','沙坪坝区','大渡口区','渝北区','巴南区','北碚区','万州区','涪陵区']},
  '广东':{cities:['广州市','深圳市','珠海市','汕头市','佛山市','韶关市','湛江市','肇庆市','江门市','茂名市','惠州市','梅州市','汕尾市','河源市','阳江市','清远市','东莞市','中山市','潮州市','揭阳市','云浮市']},
  '浙江':{cities:['杭州市','宁波市','温州市','嘉兴市','湖州市','绍兴市','金华市','衢州市','舟山市','台州市','丽水市']},
  '江苏':{cities:['南京市','无锡市','徐州市','常州市','苏州市','南通市','连云港市','淮安市','盐城市','扬州市','镇江市','泰州市','宿迁市']},
  '四川':{cities:['成都市','自贡市','攀枝花市','泸州市','德阳市','绵阳市','广元市','遂宁市','内江市','乐山市','南充市','眉山市','宜宾市','广安市','达州市','雅安市','巴中市']},
  '湖北':{cities:['武汉市','黄石市','十堰市','宜昌市','襄阳市','鄂州市','荆门市','孝感市','荆州市','黄冈市','咸宁市','随州市','恩施州']},
  '湖南':{cities:['长沙市','株洲市','湘潭市','衡阳市','邵阳市','岳阳市','常德市','张家界市','益阳市','郴州市','永州市','怀化市','娄底市']},
  '山东':{cities:['济南市','青岛市','淄博市','枣庄市','东营市','烟台市','潍坊市','济宁市','泰安市','威海市','日照市','临沂市','德州市','聊城市','滨州市','菏泽市']},
  '河南':{cities:['郑州市','开封市','洛阳市','平顶山市','安阳市','鹤壁市','新乡市','焦作市','濮阳市','许昌市','漯河市','三门峡市','南阳市','商丘市','信阳市','周口市','驻马店市']},
  '福建':{cities:['福州市','厦门市','莆田市','三明市','泉州市','漳州市','南平市','龙岩市','宁德市']},
  '安徽':{cities:['合肥市','芜湖市','蚌埠市','淮南市','马鞍山市','淮北市','铜陵市','安庆市','黄山市','滁州市','阜阳市','宿州市','六安市','亳州市','池州市','宣城市']},
  '江西':{cities:['南昌市','景德镇市','萍乡市','九江市','新余市','鹰潭市','赣州市','吉安市','宜春市','抚州市','上饶市']},
  '河北':{cities:['石家庄市','唐山市','秦皇岛市','邯郸市','邢台市','保定市','张家口市','承德市','沧州市','廊坊市','衡水市']},
  '山西':{cities:['太原市','大同市','阳泉市','长治市','晋城市','朔州市','晋中市','运城市','忻州市','临汾市','吕梁市']},
  '辽宁':{cities:['沈阳市','大连市','鞍山市','抚顺市','本溪市','丹东市','锦州市','营口市','阜新市','辽阳市','盘锦市','铁岭市','朝阳市','葫芦岛市']},
  '吉林':{cities:['长春市','吉林市','四平市','辽源市','通化市','白山市','松原市','白城市','延边州']},
  '黑龙江':{cities:['哈尔滨市','齐齐哈尔市','鸡西市','鹤岗市','双鸭山市','大庆市','伊春市','佳木斯市','七台河市','牡丹江市','黑河市','绥化市']},
  '陕西':{cities:['西安市','铜川市','宝鸡市','咸阳市','渭南市','延安市','汉中市','榆林市','安康市','商洛市']},
  '甘肃':{cities:['兰州市','嘉峪关市','金昌市','白银市','天水市','武威市','张掖市','平凉市','酒泉市','庆阳市','定西市','陇南市']},
  '青海':{cities:['西宁市','海东市']},
  '云南':{cities:['昆明市','曲靖市','玉溪市','保山市','昭通市','丽江市','普洱市','临沧市']},
  '贵州':{cities:['贵阳市','六盘水市','遵义市','安顺市','毕节市','铜仁市']},
  '广西':{cities:['南宁市','柳州市','桂林市','梧州市','北海市','防城港市','钦州市','贵港市','玉林市','百色市','贺州市','河池市','来宾市','崇左市']},
  '海南':{cities:['海口市','三亚市','三沙市','儋州市']},
  '内蒙古':{cities:['呼和浩特市','包头市','乌海市','赤峰市','通辽市','鄂尔多斯市','呼伦贝尔市','巴彦淖尔市','乌兰察布市']},
  '新疆':{cities:['乌鲁木齐市','克拉玛依市','吐鲁番市','哈密市']},
  '西藏':{cities:['拉萨市','日喀则市','昌都市','林芝市','山南市','那曲市']},
  '宁夏':{cities:['银川市','石嘴山市','吴忠市','固原市','中卫市']},
  '香港':{cities:['香港岛','九龙','新界']},
  '澳门':{cities:['澳门半岛','氹仔','路环']},
  '台湾':{cities:['台北市','新北市','桃园市','台中市','台南市','高雄市']},
};
const PROVINCES=Object.keys(REGIONS);
const REGIONS_DIST={"杭州市":["上城区","拱墅区","西湖区","滨江区","萧山区","余杭区","富阳区","临安区","临平区","钱塘区"],"宁波市":["海曙区","江北区","北仑区","镇海区","鄞州区","奉化区","余姚市","慈溪市"],"温州市":["鹿城区","龙湾区","瓯海区","洞头区","永嘉县","平阳县","苍南县","瑞安市","乐清市"],"南京市":["玄武区","秦淮区","建邺区","鼓楼区","栖霞区","雨花台区","江宁区","浦口区","六合区","溧水区","高淳区"],"苏州市":["姑苏区","虎丘区","吴中区","相城区","吴江区","常熟市","张家港市","昆山市","太仓市"],"广州市":["越秀区","海珠区","荔湾区","天河区","白云区","黄埔区","番禺区","花都区","南沙区","从化区","增城区"],"深圳市":["罗湖区","福田区","南山区","宝安区","龙岗区","盐田区","龙华区","坪山区","光明区","大鹏新区"],"珠海市":["香洲区","斗门区","金湾区"],"佛山市":["禅城区","南海区","顺德区","三水区","高明区"],"东莞市":["莞城街道","东城街道","南城街道","万江街道","松山湖"],"中山市":["石岐街道","东区街道","西区街道","南区街道"],"成都市":["锦江区","青羊区","金牛区","武侯区","成华区","龙泉驿区","青白江区","新都区","温江区","双流区","郫都区"],"武汉市":["江岸区","江汉区","硚口区","汉阳区","武昌区","青山区","洪山区","东西湖区","蔡甸区","江夏区","黄陂区","新洲区"],"长沙市":["芙蓉区","天心区","岳麓区","开福区","雨花区","望城区","长沙县"],"济南市":["历下区","市中区","槐荫区","天桥区","历城区","长清区","章丘区","济阳区"],"青岛市":["市南区","市北区","黄岛区","崂山区","李沧区","城阳区","即墨区"],"郑州市":["中原区","二七区","金水区","上街区","惠济区","中牟县","巩义市","新郑市"],"西安市":["新城区","碑林区","莲湖区","灞桥区","未央区","雁塔区","阎良区","临潼区","长安区","高陵区"],"福州市":["鼓楼区","台江区","仓山区","马尾区","晋安区","长乐区"],"合肥市":["瑶海区","庐阳区","蜀山区","包河区","长丰县","肥东县","肥西县","庐江县"],"南昌市":["东湖区","西湖区","青云谱区","青山湖区","新建区","红谷滩区"],"石家庄市":["长安区","桥西区","新华区","井陉矿区","裕华区","藁城区","鹿泉区","栾城区"],"太原市":["小店区","迎泽区","杏花岭区","尖草坪区","万柏林区","晋源区"],"沈阳市":["和平区","沈河区","大东区","皇姑区","铁西区","苏家屯区","浑南区","于洪区"],"大连市":["中山区","西岗区","沙河口区","甘井子区","旅顺口区","金州区","普兰店区"],"长春市":["南关区","宽城区","朝阳区","二道区","绿园区","双阳区"],"哈尔滨市":["道里区","南岗区","道外区","平房区","松北区","香坊区","呼兰区","阿城区"],"南宁市":["兴宁区","青秀区","江南区","西乡塘区","良庆区","邕宁区","武鸣区"],"海口市":["秀英区","龙华区","琼山区","美兰区"],"贵阳市":["南明区","云岩区","花溪区","乌当区","白云区","观山湖区"],"昆明市":["五华区","盘龙区","官渡区","西山区","东川区","呈贡区"],"拉萨市":["城关区","堆龙德庆区","达孜区"],"兰州市":["城关区","七里河区","西固区","安宁区","红古区"],"西宁市":["城东区","城中区","城西区","城北区"],"银川市":["兴庆区","西夏区","金凤区"],"乌鲁木齐市":["天山区","沙依巴克区","新市区","水磨沟区","头屯河区","米东区"],"台北市":["中正区","大同区","中山区","松山区","大安区","信义区"]};
let cascadeStep=0,cascadeProvince='',cascadeCity='',cascadeDistrict='',cityListOpen=false;
function renderCityCascade(){
  const results=$('#city-results');if(!results)return;
  const listHtml=(items,extraClass)=>'<div class="city-list '+(extraClass||'')+'">'+items.map((it,i)=>'<div role="button" tabindex="0" class="city-item'+(i===0?' selected':'')+'" data-idx="'+i+'">'+it.label+'</div>').join('')+'</div>';
  if(cascadeStep===0){
    results.innerHTML='<div class="city-crumb">选择省份 · 按住拖动或滚轮 <button type="button" id="city-list-toggle" class="city-list-toggle">展开 ▾</button></div><div class="city-list-wrap'+(cityListOpen?' open':'')+'">'+listHtml(PROVINCES.map(p=>({label:p}))).slice(0)+'<div class="city-nav"><button type="button" id="cascade-next" class="city-manual">下一步 →</button></div></div>';
    const items=results.querySelectorAll('.city-item');
    items.forEach((b,i)=>b.addEventListener('click',()=>{items.forEach(x=>x.classList.remove('selected'));b.classList.add('selected');cascadeProvince=PROVINCES[i];}));
    $('#cascade-next').addEventListener('click',()=>{if(!cascadeProvince){const first=results.querySelector('.city-item.selected');if(first)cascadeProvince=PROVINCES[Number(first.dataset.idx)];}if(cascadeProvince){cascadeStep=1;renderCityCascade();}});
    return;
  }
  if(cascadeStep===1){
    const cities=REGIONS[cascadeProvince].cities;
    results.innerHTML='<div class="city-crumb">已选：'+cascadeProvince+' · 选择城市 · 拖动或滚轮 <button type="button" id="city-list-toggle" class="city-list-toggle">展开 ▾</button></div><div class="city-list-wrap'+(cityListOpen?' open':'')+'">'+listHtml(cities.map(ct=>({label:ct}))).slice(0)+'<div class="city-nav"><button type="button" id="cascade-back" class="city-manual">← 上一步</button><button type="button" id="cascade-next" class="city-manual">下一步 →</button></div></div>';
    const items=results.querySelectorAll('.city-item');
    items.forEach((b,i)=>b.addEventListener('click',()=>{items.forEach(x=>x.classList.remove('selected'));b.classList.add('selected');cascadeCity=cities[i];}));
    $('#cascade-back').addEventListener('click',()=>{cascadeStep=0;cascadeProvince='';cascadeCity='';renderCityCascade();});
    $('#cascade-next').addEventListener('click',()=>{if(!cascadeCity){const first=results.querySelector('.city-item.selected');if(first)cascadeCity=cities[Number(first.dataset.idx)];}if(cascadeCity){cascadeStep=2;renderCityCascade();}});
    return;
  }
  const districts=REGIONS_DIST[cascadeCity];
  if(districts){
    results.innerHTML='<div class="city-crumb">已选：'+cascadeProvince+' · '+cascadeCity+' · 选择区县 <button type="button" id="city-list-toggle" class="city-list-toggle">展开 ▾</button></div><div class="city-list-wrap'+(cityListOpen?' open':'')+'">'+listHtml(districts.map(d=>({label:d}))).slice(0)+'<div class="city-nav"><button type="button" id="cascade-confirm" class="city-manual">直接查询该市</button><button type="button" id="cascade-back" class="city-manual">← 上一步</button></div></div>';
    const items=results.querySelectorAll('.city-item');
    items.forEach((b,i)=>b.addEventListener('click',()=>{items.forEach(x=>x.classList.remove('selected'));b.classList.add('selected');cascadeDistrict=districts[i];}));
    $('#cascade-confirm').addEventListener('click',()=>{const el=$('#city-input');el.value=cascadeCity;searchCity(new Event('submit',{cancelable:true,bubbles:true}));});
    $('#cascade-back').addEventListener('click',()=>{cascadeStep=1;renderCityCascade();});
    return;
  }
  results.innerHTML='<div class="city-crumb">已选：'+cascadeProvince+' · '+(cascadeCity||'')+'</div>'+listHtml([{label:cascadeCity||'未选择'}]).slice(0)+'<div class="city-nav"><button type="button" id="cascade-confirm" class="city-manual">确认查询</button><button type="button" id="cascade-back" class="city-manual">← 上一步</button></div>';
  $('#cascade-confirm').addEventListener('click',()=>{const el=$('#city-input');const municipality=['北京','上海','天津','重庆'].includes(cascadeProvince)&&/区$|县$/.test(cascadeCity||'');el.value=municipality?cascadeProvince:cascadeCity||cascadeProvince;searchCity(new Event('submit',{cancelable:true,bubbles:true}));});
  $('#cascade-back').addEventListener('click',()=>{cascadeStep=1;renderCityCascade();});
  const tgl=$('#city-list-toggle');if(tgl)tgl.addEventListener('click',()=>{const w=document.querySelector('.city-list-wrap');if(!w)return;w.classList.toggle('open');tgl.textContent=w.classList.contains('open')?'收起 ▴':'展开 ▾';});
}
async function searchCity(e){
  e.preventDefault();
  const query=$('#city-input').value.trim().replace(/市$/,'');if(!query)return;
  const results=$('#city-results'),button=$('#city-form button');
  // Only the newest search may write into the list or re-arm the button: an older request still
  // unwinding must not print its failure over the newer one, or hand back a button mid-flight.
  citySearchController?.abort();
  const controller=cancellable();citySearchController=controller;
  const current=()=>citySearchController===controller;
  let timedOut=false;
  const timeout=setTimeout(()=>{timedOut=true;controller.abort();},CITY_TIMEOUT);
  button.disabled=true;button.textContent='查询中';
  results.textContent='正在寻找城市…';
  try{
    const response=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=zh&format=json`,{signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw Object.assign(Error(`http ${response.status}`),{status:response.status});
    const data=await response.json();
    if(!current()||!results.isConnected)return;
    while(results.firstChild)results.removeChild(results.firstChild);
    if(!data.results?.length){results.textContent='没有找到这个城市，试试城市拼音或英文名称。';return;}
    for(const place of data.results){
      const b=document.createElement('button');
      b.className='city-result';
      b.textContent=`${place.name} · ${place.admin1||''} ${place.country||''}`;
      b.addEventListener('click',()=>{settings.location={name:place.name,latitude:place.latitude,longitude:place.longitude};settings.autoWeather=true;weatherData=null;sunTimes=null;autoNightState=null;weatherError=null;weatherFailures=0;clearTimeout(weatherRetryTimer);weatherRetryTimer=0;weatherRequest++;persist();applyWeather();renderWeather();fetchWeather(true);});
      results.append(b);
    }
  }catch(error){
    if(!current()||!results.isConnected)return;
    results.textContent=timedOut?'查询超时了，网络似乎不太通畅，稍后再试一次。':error?.status===429?'查询太频繁了，等一会儿再试。':'城市查询失败，请检查网络后重试。仍可使用上方的手动天气。';
  }finally{
    clearTimeout(timeout);
    if(current()&&button.isConnected){button.disabled=false;button.textContent='查询';}
  }
}
// One call to the service, with the things that can go wrong told apart: no answer, a refused request,
// a full quota, or a body that arrives without the fields we need.
async function weatherCall(location){
  const response=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,weather_code,wind_speed_10m,precipitation,snowfall&daily=sunrise,sunset&forecast_days=2&timezone=auto`,{signal:timeoutSignal(WEATHER_TIMEOUT),cache:'no-store'});
  if(!response.ok){
    // The service explains itself in the body ("Latitude must be in range of -90 to 90"); keeping the
    // first line turns a mystery failure into something the panel can name.
    let reason='';
    try{reason=(await response.text()).slice(0,120);}catch{}
    throw Object.assign(Error(`http ${response.status}`),{status:response.status,reason});
  }
  const data=await response.json();
  if(!Number.isFinite(data?.current?.temperature_2m)||!Number.isFinite(data?.current?.weather_code)||!data?.current?.time)throw Error('shape');
  return data;
}
async function fetchWeather(force=false){
  if(!settings.autoWeather||!settings.location)return false;
  // The quarter-hour beat, a failure timer and a window waking up can land in the same second; asking
  // twice spends quota and invites the service's rate limit. A forced call (the retry button) may cut in.
  if(weatherInFlight&&!force)return false;
  const request=++weatherRequest,location={...settings.location};
  weatherLoading=true;weatherInFlight=true;updateWeatherInfo();
  let kind='network';
  try{
    for(let attempt=0;attempt<3;attempt++){
      if(request!==weatherRequest)return false;
      if(!settings.autoWeather){weatherLoading=false;weatherAttempt=0;return false;}
      // A second and third try can take half a minute between them; saying which one is running is the
      // difference between "still working" and "stuck".
      weatherAttempt=attempt+1;
      if(attempt>0)updateWeatherInfo();
      try{
        const data=await weatherCall(location);
        if(request!==weatherRequest){return false;}
        if(!settings.autoWeather){weatherLoading=false;weatherAttempt=0;return false;}
        weatherLoading=false;weatherAttempt=0;
        // Data in hand is a success even if drawing it goes wrong: a throwing renderer must not be
        // reported as a network failure, or the pond retries a call that already worked.
        try{applyWeatherData(data,location);if(activePanel==='weather')renderWeather();}
        catch(error){console.warn('天气已取回，界面更新时出错',error);}
        return true;
      }catch(error){
        if(request!==weatherRequest){return false;}
        if(!settings.autoWeather){weatherLoading=false;weatherAttempt=0;return false;}
        kind=weatherKind(error);
        if(error?.reason)console.info('天气服务回绝了这次请求：',error.reason);
        // A full quota or a refused request only gets worse for asking again; a cold socket, a cropped
        // answer or a dropped packet all deserve the next try.
        if(kind==='busy'||kind==='bad'||kind==='data')break;
        if(attempt<2)await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));
      }
    }
    if(request!==weatherRequest)return false;
    weatherLoading=false;weatherAttempt=0;
    weatherError=kind;weatherFailures++;
    const note=$('#weather-note');
    if(note)note.textContent='天气同步失败 · 保留当前天气';
    updateWeatherInfo();
    if(weatherFailures===1)toast(kind==='timeout'?'天气服务没应答，先留着当前天气，稍后自动重试':kind==='bad'?'这次天气查询没被接受，换一个城市再试试':'实时天气暂不可用，已保留当前天气，稍后自动重试');
    // The quarter-hour poll stays as the heartbeat; this only brings the next beat forward while the
    // network is sulking, and the wait stretches so a long outage is not hammered. A refused query is
    // the exception: asking the same question again cannot change the answer.
    clearTimeout(weatherRetryTimer);
    weatherRetryTimer=kind==='bad'?0:setTimeout(()=>{weatherRetryTimer=0;fetchWeather();},WEATHER_RETRY[Math.min(weatherFailures-1,WEATHER_RETRY.length-1)]);
    return false;
  }finally{
    weatherInFlight=false;
    // Turning the switch off aborts the loop without going through the failure path.
    if(!settings.autoWeather){weatherLoading=false;weatherAttempt=0;}
  }
}
// A failed sync should not wait for the next timer: the moment the network comes back, or the window
// is looked at again after a sleep, the sky is worth one more try. The freshness gate keeps a busy
// alt-tab from turning into a request per focus.
function weatherWake(minGap=0){
  if(!settings.autoWeather||!settings.location||document.hidden)return false;
  if(minGap&&weatherUpdatedAt&&Date.now()-weatherUpdatedAt<minGap)return false;
  weatherFailures=0;weatherError=null;
  clearTimeout(weatherRetryTimer);weatherRetryTimer=0;
  fetchWeather();
  return true;
}
hydrateSky();
const weatherTimer=setInterval(fetchWeather,15*60*1000);if(settings.autoWeather)fetchWeather();
addEventListener('online',()=>weatherWake(0));
// A wake from sleep can leave the bed layer empty (style reset without a script re-run):
// put the spring bed back the moment the page is visible again.
addEventListener('visibilitychange',()=>{if(document.hidden)return;const bed=document.querySelector('.pond-bed');if(bed&&!bed.classList.contains('hi')&&window.POND_IMAGE)setBedSharp(window.POND_IMAGE);});
addEventListener('focus',()=>weatherWake(WEATHER_FRESH));
addEventListener('pageshow',event=>{if(event.persisted)weatherWake(WEATHER_FRESH);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)weatherWake(WEATHER_FRESH);});
function renderSettings(){$('#panel-content').innerHTML=`<p class="description">把这方小天地，调成你喜欢的模样。</p><div class="setting-row"><div>游动速度<small>慢一点，也是一种生活</small></div><input id="swim-speed" type="range" aria-label="游动速度" min="0.3" max="2" step="0.1" value="${settings.speed}"/></div>${[['turtles','小乌龟','种类、名字与数量可在「我的乌龟」中配置'],['crabs','小螃蟹','在池边石头上横着走，一有动静就钻进水里'],['butterflies','蝴蝶与蜻蜓','春夏秋随季节出现，冬季隐藏；夏夜萤火点点'],['names','显示锦鲤名字','在水面认出你的每一位朋友'],['chat','好友对话','两尾常在一处的鱼靠近时，会小声聊上一句']].map(([k,n,d])=>`<div class="setting-row"><div>${n}<small>${d}</small></div><input data-setting="${k}" type="checkbox" aria-label="${n}" ${settings[k]?'checked':''}/></div>`).join('')}<div class="setting-row"><div>画面品质<small>节能模式限制至 30 帧</small></div><div class="setting-options" role="group" aria-label="画面品质"><button type="button" data-quality="high" aria-pressed="${settings.quality==='high'}">细腻 · 60 帧</button><button type="button" data-quality="eco" aria-pressed="${settings.quality==='eco'}">节能 · 30 帧</button></div></div><h3>声音</h3><div class="setting-row"><div>总音量<small>卡片顶部的声音图标可随时开关全部声音</small></div><input id="volume" type="range" aria-label="总音量" min="0" max="1" step="0.05" value="${settings.volume}"/></div>${[['water','waterVol','池水轻漾','轻柔池水作背景，音量可以单独调整'],['weatherSound','weatherVol','四季环境音','春听鸟鸣，夏听蝉鸣，秋听叶响，冬听轻风；雨雪随天气变化']].map(([k,v,n,d])=>`<div class="setting-row"><div>${n}<small>${d}</small></div><div class="sound-ctl"><input data-vol="${v}" type="range" aria-label="${n}音量" min="0" max="1" step="0.05" value="${settings[v]}"/><input data-sound="${k}" type="checkbox" aria-label="${n}" ${settings[k]?'checked':''}/></div></div>`).join('')}<div class="setting-row"><div>互动水声<small>投喂、吞食与轻点水面的声音</small></div><input data-sound="sfx" type="checkbox" aria-label="互动水声" ${settings.sfx?'checked':''}/></div>${window.PondHost?`<div class="setting-row"><div>手机动态壁纸<small id="wallpaper-note">${PondHost.isWallpaperActive()?'池塘已在桌面上 · 轻点桌面空白处投喂':'把池塘设为手机桌面背景'}${PondHost.wallpaperStatus?.()?`<br>壁纸状态：${PondHost.wallpaperStatus().replace(/[<>&]/g,'')}`:''}</small></div><button id="set-wallpaper" class="secondary">设为壁纸</button></div>`:''}`;const layoutRow=`<div class="setting-row"><div>显示布局<small>底图方向：自动适配在竖屏窗口里旋转，双屏独立保持横向</small></div><div class="setting-options" role="group" aria-label="显示布局"><button type="button" data-layout="auto" aria-pressed="${settings.displayMode==='auto'}">自动适配</button><button type="button" data-layout="dual" aria-pressed="${settings.displayMode==='dual'}">双屏独立</button><button type="button" data-layout="portrait" aria-pressed="${settings.displayMode==='portrait'}">竖屏适配</button></div></div>`;
const screenRow=desktopHost?`<div class="setting-row"><div>屏幕显示<small>单屏只在主屏显示池塘；多屏每块屏幕各自一个池塘；共用把所有屏幕拼成一个池塘</small></div><select id="screen-mode" aria-label="屏幕显示"><option value="single" ${settings.screenMode==='single'?'selected':''}>单屏幕显示</option><option value="multi" ${settings.screenMode==='multi'?'selected':''}>多屏幕显示</option><option value="shared" ${settings.screenMode==='shared'?'selected':''}>多屏共用显示</option></select></div>`:'';
$('#panel-content').insertAdjacentHTML('afterbegin',screenRow+layoutRow);
  const turtleRow=$('[data-setting="turtles"]').closest('.setting-row');const manageTurtles=document.createElement('button');manageTurtles.type='button';manageTurtles.className='edit-fish';manageTurtles.textContent='管理乌龟 →';manageTurtles.addEventListener('click',()=>openPanel('turtles'));turtleRow.append(manageTurtles);
document.querySelectorAll('[data-layout]').forEach(btn=>btn.addEventListener('click',()=>{settings.displayMode=btn.dataset.layout;document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));resize();persist();toast(btn.dataset.layout==='dual'?'已切换为双屏独立布局':btn.dataset.layout==='portrait'?'已切换为竖屏适配':'已切换为自动适配');}));
$('#screen-mode')?.addEventListener('change',e=>{settings.screenMode=e.target.value;settings.screenModeSet=true;persist();toast(e.target.value==='single'?'只在主屏幕显示池塘':e.target.value==='shared'?'所有屏幕拼成一个池塘':'每块屏幕各自显示池塘');});
;$('#set-wallpaper')?.addEventListener('click',()=>PondHost.setWallpaper());$('#swim-speed').addEventListener('input',e=>{settings.speed=Number(e.target.value);scheduleSave();});document.querySelectorAll('[data-setting]').forEach(input=>input.addEventListener('change',()=>{settings[input.dataset.setting]=input.checked;persist();}));document.querySelectorAll('[data-quality]').forEach(btn=>btn.addEventListener('click',()=>{settings.quality=btn.dataset.quality;document.querySelectorAll('[data-quality]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));resize();persist();}));const hint=()=>{if(!sound.active)toast('点击右上角声音按钮即可试听');};document.querySelectorAll('[data-sound]').forEach(input=>input.addEventListener('change',()=>{settings[input.dataset.sound]=input.checked;sound.configure(settings);persist();hint();}));document.querySelectorAll('[data-vol]').forEach(input=>input.addEventListener('input',()=>{settings[input.dataset.vol]=Number(input.value);sound.configure(settings);scheduleSave();}));$('#volume').addEventListener('input',e=>{settings.volume=Number(e.target.value);sound.configure(settings);scheduleSave();});}
function setZen(value){zen=value;document.body.classList.toggle('zen',zen);document.querySelectorAll('.ui').forEach(el=>el.inert=zen);$('#exit-zen').hidden=!zen;$('#zen-button')?.setAttribute('aria-label',zen?'退出沉浸模式':'进入沉浸模式');armCardIdle();}
$('#zen-button').addEventListener('click',()=>setZen(true));
// Esc leaves the immersive view here too. On the desktop wallpaper the page has no keyboard focus, so the
// host repeats the key through the same control hook below.
addEventListener('keydown',e=>{if(e.key==='Escape'&&zen&&!panelOpen)setZen(false);});$('#exit-zen').addEventListener('click',()=>{setZen(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;if(e.key==='Escape'&&panelOpen){closePanel();return;}if(e.key.toLowerCase()==='h'&&!panelOpen)setZen(!zen);});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)setZen(false);});
// Sound and immersive are small icons along the card's top edge, next to the fold button.
function updateSoundButton(on){
  const b=$('#sound-button');
  if(!b)return;
  b.dataset.icon=on?'sound':'sound-off';
  b.innerHTML=icon(on?'sound':'sound-off');
  b.setAttribute('aria-pressed',on);
  b.setAttribute('aria-label',on?'关闭声音':'开启声音');
  b.classList.toggle('active',on);
}
let soundSyncing=false;
// Follow the saved sound setting. The desktop wallpaper's pages carry no controls of their own (the corner card is
// hidden in wallpaper mode and taps on the desktop become food), so this is the only way they can ever play sound.
function syncAudioVisibility(){if(sound.context&&sound.active){if(panelMode||paused||document.hidden)sound.context.suspend().catch(()=>{});else sound.context.resume().catch(()=>{});}}
async function syncSound(){
  if(panelMode){updateSoundButton(settings.soundOn);return false;}
  if(soundSyncing)return sound.active;soundSyncing=true;
  try{const on=await sound.setActive(settings.soundOn);syncAudioVisibility();updateSoundButton(on);return on;}catch{return false;}finally{soundSyncing=false;}
}
async function toggleSound(){try{settings.soundOn=!settings.soundOn;const on=panelMode?settings.soundOn:await sound.setActive(settings.soundOn);syncAudioVisibility();updateSoundButton(on);toast(on?'声音已开启，可在设置里分别调节池水和四季环境音':'声音已关闭');persist();}catch{toast('当前浏览器无法播放声音');}}
$('#sound-button').addEventListener('click',toggleSound);
// The panel window's size button asks the host to grow or shrink the window.
$('#panel-expand')?.addEventListener('click',e=>{
  const b=e.currentTarget,big=b.dataset.big!=='1';
  b.dataset.big=big?'1':'0';
  b.dataset.icon=big?'collapse':'expand';
  b.innerHTML=icon(big?'collapse':'expand');
  b.setAttribute('aria-label',big?'还原面板':'缩放面板');
  try{window.chrome?.webview?.postMessage('panel-expand');}catch{}
});
if(settings.soundOn)syncSound();
document.addEventListener('visibilitychange',()=>{last=0;nextFrameAt=0;syncAudioVisibility();if(document.hidden)persist();else if(renderer||panelMode&&previewCanvas)ensureFrame();armCardIdle();});
addEventListener('pagehide',event=>{persist();if(!event.persisted)disposePage();});
function disposePage(){
  if(appDisposed)return;appDisposed=true;seasonRequest++;backgroundWarmGeneration++;
  cancelAnimationFrame(frameHandle);cancelAnimationFrame(resizeHandle);frameStarted=false;
  renderer?.dispose?.();renderer=null;scene=null;bedImage=null;
  backgroundCache.clear();backgroundSizes.clear();for(const mask of backgroundMasks.values())mask.width=mask.height=1;backgroundMasks.clear();
  spriteCache.clear();turtlePreviewSprites.clear();previewSprite=null;previewCanvas=null;previewFish=null;previewTurtle=null;labels.width=labels.height=1;
  clearInterval(clockTimer);clearInterval(weatherTimer);clearTimeout(weatherRetryTimer);clearTimeout(persistTimer);clearTimeout(cardIdleTimer);clearTimeout(tipTimer);clearTimeout(arriveTimer);clearTimeout(toastTimer);
  citySearchController?.abort();sound.context?.close?.().catch(()=>{});
}
function setPausedState(value){paused=!!value;last=0;nextFrameAt=0;syncAudioVisibility();if(!paused&&(renderer||panelMode&&previewCanvas))ensureFrame();}
// For a host app (the macOS menu-bar item, the Windows tray): switch weather, night or sound, pause the pond, read the current state.
window.pondControl={
  set(o={}){if(has(SEASONS,o.season))selectSeason(o.season);if(['sunny','cloudy','rain','snow'].includes(o.weather)){settings.weather=o.weather;settings.autoWeather=false;weatherRequest++;}if(typeof o.night==='boolean')settings.night=o.night;if(typeof o.feedMode==='boolean')setFeedMode(o.feedMode);if(typeof o.soundOn==='boolean'){settings.soundOn=o.soundOn;syncSound();}if(typeof o.zen==='boolean')setZen(o.zen);if(typeof o.find==='string'&&scene)scene.highlight={id:o.find,until:scene.time+5};applyWeather();persist();if(activePanel==='weather')renderWeather();return this.state();},
  pause(value){setPausedState(value);return this.state();},
  state(){return{season:settings.season,weather:settings.weather,night:settings.night,autoWeather:settings.autoWeather,feedMode,soundOn:panelMode?settings.soundOn:sound.active,paused};}
};
window.__pondReady=true;
window.dispatchEvent(new Event('pond-ready'));
// Startup probe: record which beds the embedded copy actually provided, so a WE boot after a crash
// shows whether the artwork or the renderer was the weak link.
try{
  const probe={season:settings.season,protocol:location.protocol,
    embedded:Object.keys(window.POND_IMAGES||{}),springEmbedded:!!window.POND_IMAGE,
    beds:SEASONS&&Object.entries(SEASONS).map(([k,s])=>`${k}:${s.image.split('/').pop()}`)};
  localStorage.setItem('moyu.last-boot',JSON.stringify(probe));
}catch{}
// The Windows host reports a tap in raw device px: once the wallpaper window lives inside the desktop,
// its own DPI reading no longer matches what the page renders at, so the page converts with the real one.
window.pondTapDevice=(x,y,controlsOnly)=>{const d=devicePixelRatio||1;window.pondTap(x/d,y/d,controlsOnly);};
window.pondHoldDevice=(x,y)=>{const d=devicePixelRatio||1;window.pondHold(x/d,y/d);};
window.pondDoubleTapDevice=(x,y)=>{const d=devicePixelRatio||1;window.pondDoubleTap(x/d,y/d);};
// The desktop wallpaper only passes a press and a release, so holding still and double-tapping are
// recognised by the host and forwarded here. (Dragging and right-clicking belong to the desktop itself:
// they select icons and open its own menu, and taking them would break that.)
window.pondHold=(x,y)=>{if(!summonLureAt(x,y))scatterFeed(x,y);};
window.pondDoubleTap=(x,y)=>{
  // While feeding, a quick second tap is just another handful — people tap the water over and over on
  // purpose, and that must not read as "frighten the fish". Watching mode keeps the double-tap fright.
  if(feedMode)feedAt(x,y);else scareBurst(x,y);
};
// A tap on the live wallpaper (CSS px): the interactive window's 投喂 switch decides between
// dropping food and startling the koi, matching a tap on the pond itself. When food is already
// piling up, a tap in 投喂 mode also falls back to a ripple rather than adding more.
// On the Windows corner wallpaper the tap is first offered to the card's controls: a plain button
// (投喂/声音/沉浸) acts on the spot, and a panel button opens its panel right here on the desktop,
// the same panel the interactive window shows — no second window.
// The Windows host also passes on a tap that landed through a see-through window lying over the card (a
// desktop clock or date widget). That one is meant for the controls it can still be seen under, so it stops
// there: it never reads as food dropped through somebody else's window.
window.pondTap=(x,y,controlsOnly)=>{
  if(!scene)return;
  // A tap on the desktop is a sign of use too: it keeps the corner card from folding while someone plays.
  cardAwake();
  if(cornerMode){
    const hit=document.elementFromPoint(x,y),control=hit?.closest('button');
    if(control){
      // The host opens the panel in its own small window, above the desktop icons. In a plain browser
      // there is no host, so the panel opens in the page instead.
      if(control.dataset.panel){
        if(window.chrome?.webview){try{window.chrome.webview.postMessage('panel:'+control.dataset.panel);}catch{}}
        else openPanel(control.dataset.panel);
      }
      else control.click();
      return;
    }
    if(controlsOnly)return;
  }
  if(scene.touchSeasons(x,y)){if(sound.active)sound.tap();return;}
  if(lanternAt(x,y))return;
  if(!simulation.isWater(x,y,4))return;
  if(feedMode&&simulation.food.length<=160)feedAt(x,y);else{scene.startle(x,y);scene.drop(x,y,9*scene.scale,.9);simulation.scare(x,y,170*scene.scale);if(sound.active)sound.tap();}
};

// Wallpaper Engine web wallpaper lifecycle and editable properties.
window.wallpaperPropertyListener={applyGeneralProperties(properties){if(properties.fps)hostFps=clamp(Number(properties.fps)||60,1,144);},applyUserProperties(properties){const propsFirst=!window.__wePropsSeen;window.__wePropsSeen=true;if(properties.weather&&['sunny','cloudy','rain','snow'].includes(properties.weather.value)){settings.weather=properties.weather.value;if(!propsFirst)settings.autoWeather=false;weatherRequest++;if(settings.autoWeather&&settings.location)fetchWeather(true);}if(properties.speed)settings.speed=clamp(Number(properties.speed.value)||1,.3,2);if(properties.showui)setZen(!properties.showui.value);for(const [p,k] of [['water','water'],['weathersound','weatherSound']])if(properties[p])settings[k]=!!properties[p].value;if(properties.rainamount)settings.rainAmount=clamp(Number(properties.rainamount.value)||0,0,1);if(properties.snowamount)settings.snowAmount=clamp(Number(properties.snowamount.value)||0,0,1);for(const [p,k] of [['watervolume','waterVol'],['weathervolume','weatherVol']])if(properties[p])settings[k]=clamp(Number(properties[p].value)||0,0,1);if(properties.volume)settings.volume=clamp(Number(properties.volume.value)||0,0,1);applyWeather();if(properties.sound&&!!properties.sound.value!==sound.active)toggleSound();},setPaused:setPausedState};
