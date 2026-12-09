/* Plays the app in a phone-sized headless browser: every mode, real swipes, pause, the lessons, results,
   Copy CSV and Import, every style, and takes screenshots. Serve the folder on :8780 first.
   node test/ui.js [width] [height] [textScale]   (needs Playwright) */
const {chromium}=require(process.env.PW||'playwright');
const fs=require('fs'),path=require('path');
const W=+(process.argv[2]||360),H=+(process.argv[3]||740),TS=+(process.argv[4]||100),OUT=process.env.OUT||'/tmp/shots',URL='http://localhost:8780/index.html';
fs.mkdirSync(OUT,{recursive:true});
const botSrc=fs.readFileSync(path.join(__dirname,'bot.js'),'utf8');
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://localhost:8780'});
  const pg=await ctx.newPage();const errs=[];let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
  pg.on('pageerror',e=>errs.push('pageerror: '+e.message));pg.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load/.test(m.text()))errs.push('console: '+m.text())});
  if(TS!==100)await pg.addInitScript(ts=>{document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=`html{-webkit-text-size-adjust:${ts}%;text-size-adjust:${ts}%}`;document.head.appendChild(s)})},TS);
  await pg.addInitScript(()=>{try{localStorage.setItem('gb-sound-v1',JSON.stringify({sfx:true,music:false}))}catch(e){}});
  await pg.goto(URL);await pg.waitForTimeout(700);await pg.addScriptTag({content:botSrc});
  const tag=`${W}x${H}-${TS}`,shot=async n=>{await pg.screenshot({path:`${OUT}/${tag}-${n}.png`})};
  const tap=async sel=>{const el=await pg.$(sel);if(!el)throw new Error('no '+sel);await el.scrollIntoViewIfNeeded();const bb=await el.boundingBox();await pg.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);await pg.waitForTimeout(120)};
  // layout: nothing sticks out sideways, labels not cut off
  const fits=async where=>{const bad=await pg.evaluate(()=>{const bad=[];
    document.querySelectorAll('section:not([hidden]) *, .modal:not([hidden]) *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('#board,.tabs,.ccard,textarea'))return;if(r.right>innerWidth+1||r.left<-1)bad.push('offscreen: '+(e.id||e.className||e.tagName)+' '+Math.round(r.left)+'..'+Math.round(r.right))});
    document.querySelectorAll('.mcard b,.mcard .best,.hud b,.hud span,.chipset button,.big,.tile b,.res3 b').forEach(e=>{if(e.offsetParent&&e.scrollWidth>e.clientWidth+2)bad.push('clipped: '+e.textContent.slice(0,30)+' '+e.scrollWidth+'/'+e.clientWidth+' '+getComputedStyle(e).fontSize)});
    const hud=document.querySelector('.hud');if(hud&&hud.offsetParent){const r=hud.getBoundingClientRect();if(r.height>70)bad.push('HUD too tall '+r.height)}
    return[...new Set(bad)].slice(0,8)});ok(!bad.length,where+' layout: '+bad.join(' | '))};
  await shot('home');await fits('home');
  // board size: how big are the maze squares?
  // ---- Classic with real swipes ----
  await tap('.mcard[data-m=classic]');await shot('setup');await fits('setup');
  await tap('#suStart');await pg.waitForTimeout(2600);
  const ts=await pg.evaluate(()=>__dr.geom().ts);console.log('maze square size',ts.toFixed(1)+'px');ok(ts>=17,'maze squares big enough: '+ts);
  const swipe=async(dx,dy)=>{const x=W/2,y=H/2;await pg.mouse.move(x,y);await pg.mouse.down();for(let i=1;i<=6;i++)await pg.mouse.move(x+dx*i/6,y+dy*i/6);await pg.mouse.up()};
  await swipe(-80,0);await pg.waitForTimeout(400);
  let st=await pg.evaluate(()=>({dir:__gb.G.player.dir,x:__gb.G.player.x}));ok(st.dir===3,'swipe left steers left ('+JSON.stringify(st)+')');
  await swipe(80,0);await pg.waitForTimeout(400);
  st=await pg.evaluate(()=>({dir:__gb.G.player.dir}));ok(st.dir===1,'swipe right reverses ('+JSON.stringify(st)+')');
  await pg.waitForTimeout(1500);await shot('classic');await fits('game');
  // fps while playing
  const fps=await pg.evaluate(()=>new Promise(r=>{let n=0;const t0=performance.now();const f=t=>{n++;if(t-t0<2000)requestAnimationFrame(f);else r(n/((t-t0)/1000))};requestAnimationFrame(f)}));
  console.log('fps',fps.toFixed(1));ok(fps>50,'smooth: '+fps.toFixed(1)+' fps');
  // pause menu
  await tap('#gPause');await shot('pause');await fits('pause');ok(await pg.evaluate(()=>__gb.paused),'paused');
  await tap('#mClose');ok(!(await pg.evaluate(()=>__gb.paused)),'resumed');
  // fast-forward with the robot until the game ends
  const ff=async(maxSecs,stopAt)=>pg.evaluate(([maxSecs,stopAt])=>{const G=__gb.G;let t=0;const dt=1/120;
    while(G&&!G.over&&t<maxSecs){if(G.phase==='play'&&Math.round(t*120)%6===0){const d=gbBot(G,true);if(d>=0)GB.steer(G,d)}GB.update(G,dt);t+=dt;if(stopAt&&G.level>=stopAt)break}
    return{t,over:G.over,score:G.score,level:G.level,phase:G.phase}},[maxSecs,stopAt||0]);
  let r=await ff(60,2);console.log('classic level 2 after',r.t.toFixed(0)+'s');
  await pg.waitForTimeout(300);await shot('classic-l2');
  r=await ff(900);ok(r.over,'classic ends');await pg.waitForTimeout(1800);
  ok(await pg.isVisible('#endM'),'end sheet shows');await shot('end');await fits('end');
  await tap('#endHome');
  // ---- every other mode, and the styles ----
  for(const [m,style] of [['wild','neon'],['daily','dawn'],['blitz','bold'],['dark','night']]){
    await pg.evaluate(s=>{OPT.style=s;saveOPT();applyStyle()},style);
    await tap(`.mcard[data-m=${m}]`);await tap('#suStart');await pg.waitForTimeout(2600);
    await ff(8);await pg.waitForTimeout(200);await shot(m+'-'+style);await fits(m);
    if(m==='blitz')ok(await pg.evaluate(()=>document.getElementById('gV2').textContent.includes(':')),'blitz shows the clock');
    r=await ff(900);ok(r.over,m+' ends');await pg.waitForTimeout(1800);ok(await pg.isVisible('#endM'),m+' end sheet');
    if(m==='daily')ok(/streak/i.test(await pg.textContent('#endNote')),'daily end note mentions the streak');
    await tap('#endHome');
  }
  await pg.evaluate(()=>{OPT.style='night';saveOPT();applyStyle()});
  // ---- leaving and resuming a game ----
  await tap('.mcard[data-m=wild]');await tap('#suStart');await pg.waitForTimeout(2600);await pg.evaluate(()=>{__gb.G.lives=50});await ff(20);
  await tap('#gHome');const sc=await pg.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('gb-save-wild'))).score);
  ok(/progress/.test(await pg.textContent('.mcard[data-m=wild]')),'home shows the game in progress');
  await tap('.mcard[data-m=wild]');ok(await pg.isVisible('#suResume'),'resume offered');await tap('#suResume');await pg.waitForTimeout(300);
  const sc2=await pg.evaluate(()=>__gb.G.score);ok(sc2===sc,'resumed with the same score '+sc+' / '+sc2);
  await pg.evaluate(()=>window.__back());ok(await pg.isVisible('#menu'),'back button pauses');await pg.evaluate(()=>window.__back());
  await tap('#gHome');
  // ---- lessons ----
  await tap('#hLearn');await shot('learn');await fits('learn');
  for(const k of ['move','moon','tunnel']){
    if(!(await pg.isVisible('#learn')))await tap('#hLearn');
    await tap(`.lesson[data-k=${k}]`);await pg.waitForTimeout(2600);if(k==='move')await shot('lesson');
    r=await ff(300);await pg.waitForTimeout(400);ok(await pg.isVisible('#endM')&&/Well done/.test(await pg.textContent('#endT')),'lesson '+k+' completes');
    await tap('#endHome');
  }
  // critters guide
  await tap('#hCrit');await pg.waitForTimeout(200);await shot('critters');await fits('critters');await tap('#hlClose');
  // ---- results, CSV, import ----
  await tap('#hStats');await pg.waitForTimeout(200);await shot('results');await fits('results');
  for(const f of ['classic','daily','blitz']){await tap(`.tabs button[data-f=${f}]`);await fits('results '+f)}
  await shot('results-blitz');
  await tap('#copyBtn');await pg.waitForTimeout(300);
  const csv=await pg.evaluate(()=>navigator.clipboard.readText());const lines=csv.trim().split('\n');
  const n0=await pg.evaluate(()=>__gb.RES.size);ok(lines.length===n0+1,'CSV has every game ('+(lines.length-1)+' of '+n0+')');
  await pg.evaluate(()=>{__gb.RES.clear();localStorage.setItem('gb-results-v1','[]')});
  await tap('#impBtn');await pg.fill('#impTxt',csv);await tap('#impGo');
  const n1=await pg.evaluate(()=>__gb.RES.size);ok(n1===n0,'import brings back every game ('+n1+' of '+n0+')');
  await tap('#impGo');ok(/Nothing new/.test(await pg.textContent('#impMsg')),'importing twice adds nothing');
  await tap('#closeStats');
  // style sheet
  await tap('#hStyle');await shot('style');await fits('style');await tap('#styDone');
  await shot('home-after');
  ok(!errs.length,'no errors: '+errs.join(' | '));
  console.log(tag,fails?fails+' FAILED':'all passed');await b.close();process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e);process.exit(2)});
