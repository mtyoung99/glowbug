/* Screens: home, setup, the game loop and controls, pause menu, end of game, style, lessons, results. */
'use strict';
const ORDER=['classic','wild','daily','blitz','dark'];
const M_=COACH.MODES;
let view='home',G=null,TS=1,paused=false,raf=0,lastT=0,acc=0,lesson=null,gameOpts=null,endShown=false;
const DR=DRAW.make($('board'));
const RKEY='gb-results-v1',RES=new Map(),deleting=new Set();
const saveKey=m=>'gb-save-'+m;

/* ---------- small helpers ---------- */
const buzz=ms=>{if(!PLAY.vib)return;try{if(window.GlowbugApp&&window.GlowbugApp.vibrate)window.GlowbugApp.vibrate(ms);else if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}};
function keepAwake(on){try{if(window.GlowbugApp&&window.GlowbugApp.keepAwake){window.GlowbugApp.keepAwake(!!on);return}}catch(e){}
  try{if(on&&navigator.wakeLock&&!keepAwake.lock)navigator.wakeLock.request('screen').then(l=>{keepAwake.lock=l;l.addEventListener('release',()=>keepAwake.lock=null)}).catch(()=>{});else if(!on&&keepAwake.lock){keepAwake.lock.release().catch(()=>{});keepAwake.lock=null}}catch(e){}}
function show(v){view=v;BACKDROP.hold(v==='game'); // the liquid holds still while you play, so the maze stays smooth
  {const t=textScale();if(Math.abs(t-TS)>.02){TS=t;document.documentElement.style.setProperty('--ts',TS)}}['home','game','stats'].forEach(id=>$(id).hidden=id!==v);if(v==='home'){SND.scene('menu');startHeroArt()}else stopHeroArt();try{window.GlowbugApp&&window.GlowbugApp.setScreen&&window.GlowbugApp.setScreen(v)}catch(e){}}
function chips(el,items,cur,onPick){el.innerHTML=items.map(([k,n])=>`<button data-k="${k}" aria-pressed="${k===cur}">${n}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(!b)return;SND.tap();[...el.children].forEach(x=>x.setAttribute('aria-pressed',x===b));onPick(b.dataset.k)}}
const openM=id=>{$(id).hidden=false;const s=$(id).querySelector('.sheet');if(s)s.scrollTop=0};
const closeM=id=>{$(id).hidden=true};
function applyStyle(){document.body.classList.toggle('light',OPT.style==='dawn');DR.setStyle(OPT.style,OPT.glow);
  // a chosen background (the same set as Solitaire's tables) sits behind the screens; the maze keeps its own look
  const edge=BACKDROP.set(OPT.bg,OPT.bgmove,OPT.style!=='dawn'),c=edge||(OPT.style==='dawn'?'#f6e6c8':'#0b1230');
  document.querySelector('meta[name=theme-color]').setAttribute('content',c);BACKDROP.bars(c)}

/* ---------- home ---------- */
function best(mode){let b=null;for(const r of RES.values())if(r.mode===mode&&(!b||r.score>b.score))b=r;return b}
function drawHome(){
  const t=today(),dRes=[...RES.values()].filter(r=>r.mode==='daily'&&r.day===t).sort((a,b)=>a.at-b.at)[0];
  $('modes').innerHTML=ORDER.map(m=>{
    const b=best(m);let right='';
    if(m==='daily'){right=dRes?`<div class="best">${num(dRes.score)}<small>today${dailyStreak()>1?' · '+dailyStreak()+' days':''}</small></div>`:`<div class="best hot">Play<small>${dailyStreak()?dailyStreak()+' day streak':'new today'}</small></div>`}
    else right=b?`<div class="best">${num(b.score)}<small>best</small></div>`:'';
    const saved=store.get(saveKey(m),null)?'<span style="color:var(--acc)">Game in progress</span>':`<span>${M_[m].desc}</span>`;
    return`<button class="mcard${m==='daily'?' daily':''}" data-m="${m}"><div class="micon"><img src="icons/${m}.png" alt=""></div><div><b>${M_[m].name}</b>${saved}</div>${right}</button>`}).join('');
  $('hnote').textContent=PLAY.seenTut?'':'New here? Try Learn to play first.';
}
$('modes').addEventListener('click',e=>{const b=e.target.closest('.mcard');if(b){SND.tap();openSetup(b.dataset.m)}});
// home picture: Glowbug leads the critters on a parade
let heroRaf=0;const heroC=$('hero'),heroBits={};
function startHeroArt(){if(heroRaf)return;const step=t=>{heroRaf=requestAnimationFrame(step);if(document.hidden)return;if(step.l&&t-step.l<30)return;step.l=t;heroFrame(t/1000)};heroRaf=requestAnimationFrame(step)}
function stopHeroArt(){cancelAnimationFrame(heroRaf);heroRaf=0}
function heroFrame(t){
  const w=heroC.clientWidth,h=heroC.clientHeight;if(!w)return;const d=Math.min(2,devicePixelRatio||1);
  if(heroC.width!==Math.round(w*d)){heroC.width=Math.round(w*d);heroC.height=Math.round(h*d)}
  const c=heroC.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  const span=w+260,period=9,ph=((t+3.5)%period)/period,lead=-120+ph*span,sz=Math.min(46,h*.5);
  const scared=ph>.55;
  // sparks along the path ahead of Glowbug
  for(let x=20;x<w;x+=26){if(x<lead)continue;const y=h*.55+Math.sin(x*.025)*h*.12;c.fillStyle=OPT.style==='dawn'?'#d9861c':'#fff1a8';c.globalAlpha=.85;c.beginPath();c.arc(x,y,2.4,0,7);c.fill()}
  c.globalAlpha=1;
  const mx=w*.62;if(lead<mx){const y=h*.55+Math.sin(mx*.025)*h*.12;c.fillStyle='rgba(200,220,255,.35)';c.beginPath();c.arc(mx,y,11+Math.sin(t*5)*2,0,7);c.fill();c.fillStyle='#eef4ff';c.beginPath();c.arc(mx,y,6.5,0,7);c.fill()}
  const kinds=['hero','spider','bat','frog','owl'];
  kinds.forEach((k,i)=>{
    let x=scared&&i>0?lead+40+i*44:lead-i*48;if(scared&&i===0)x=lead-10;
    const dir=scared?-1:1;
    const y=h*.55+Math.sin(x*.025)*h*.12+(i?Math.sin(t*6+i)*2:0);
    const key=k+(scared&&i?'s':'');if(!heroBits[key])heroBits[key]=document.createElement('canvas');
    DR.icon(heroBits[key],scared&&i?'scared':k,Math.round(sz),t+i);
    if(i===0&&OPT.style!=='bold'){const g=c.createRadialGradient(x,y,0,x,y,sz);g.addColorStop(0,OPT.style==='dawn'?'rgba(255,190,60,.35)':'rgba(255,224,102,.45)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-sz,y-sz,sz*2,sz*2)}
    c.save();c.translate(x,y);if(i===0&&scared)c.scale(-1,1);c.drawImage(heroBits[key],-sz/2,-sz/2,sz,sz);c.restore();void dir;
  });
}

/* ---------- setup ---------- */
let setupMode='classic';
function openSetup(m){
  setupMode=m;const D=M_[m];$('suTitle').textContent=D.name;$('suSub').textContent=D.desc;
  const isDaily=m==='daily';
  $('suDiffL').hidden=$('suDiff').hidden=isDaily;
  chips($('suDiff'),[['easy','Easy'],['normal','Normal'],['hard','Hard']],PLAY.diff,k=>{PLAY.diff=k;savePLAY();setupNote()});
  const saved=loadSave(m);$('suResume').hidden=!saved;
  if(saved)$('suResume').textContent=`Resume: level ${saved.level}, ${num(saved.score)} points`;
  setupNote();openM('setup');
}
function setupNote(){
  const m=setupMode,t=today();let n='';
  if(m==='daily'){const done=[...RES.values()].some(r=>r.mode==='daily'&&r.day===t&&r.counted);n=done?"You've played today's maze. Play again for fun: only your first game counts.":"Today's maze, always on Normal. Your first game today counts for your streak."}
  else if(m==='blitz')n='Two minutes on the clock. Getting caught costs 10 seconds.';
  else n=PLAY.diff==='easy'?'Slower critters, longer glow, 4 lives.':PLAY.diff==='hard'?'Faster, smarter critters and a short glow.':'';
  if(loadSave(m))n=(n?n+' ':'')+'Play starts a new game; your saved game is then ended.';
  $('suWn').textContent=n;
}
$('suStart').addEventListener('click',()=>{const m=setupMode;const s=loadSave(m);if(s)endSaved(m,s);closeM('setup');startGame({mode:m,diff:PLAY.diff})});
$('suResume').addEventListener('click',()=>{const s=loadSave(setupMode);closeM('setup');if(s)resumeGame(s)});
$('suRules').addEventListener('click',()=>showRules(setupMode));
$('suCancel').addEventListener('click',()=>closeM('setup'));

/* ---------- saved games ---------- */
function loadSave(m){const s=store.get(saveKey(m),null);if(!s)return null;try{const g=GB.restore(s);if(!g)return null;if(g.mode==='daily'&&g.day!==today()){endSaved(m,g);return null}return g}catch(e){return null}}
function endSaved(m,g){store.del(saveKey(m));if(g&&!g.over){record(g,'quit')}}
function saveGame(){if(!G||G.over||G.mode==='lesson'||G.mode==='blitz')return;store.set(saveKey(G.mode),GB.snapshot(G))}

/* ---------- the game ---------- */
function startGame(o){
  gameOpts=o;lesson=o.lesson?COACH.LESSONS.find(l=>l.k===o.lesson):null;
  G=GB.create({mode:o.mode,diff:o.diff,lesson:o.lesson,day:today(),id:gid()});
  beginPlay(true);
}
function resumeGame(g){G=g;gameOpts={mode:g.mode,diff:g.diff};lesson=null;if(!G.id)G.id=gid();beginPlay(false)}
function beginPlay(fresh){
  endShown=false;paused=false;DR.clearFx();show('game');SND.scene('game');SND.restartTune();SND.glow(false);
  $('pad').hidden=PLAY.controls!=='pad';
  $('tip').hidden=!lesson;if(lesson)$('tip').textContent=lesson.start;
  sizeBoard();hud(true);banner();
  if(fresh)SND.start();
  if(!PLAY.seenTut&&!lesson){const h=$('swipeHint');h.style.opacity=1;setTimeout(()=>h.style.opacity=0,3500)}
  keepAwake(true);
  lastT=0;acc=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
function sizeBoard(){const a=$('area');DR.resize(a.clientWidth,a.clientHeight);if(G)DR.frame(G,performance.now()/1000)}
new ResizeObserver(()=>{if(view==='game')sizeBoard()}).observe($('area'));
const STEP=1/120;
function loop(t){
  raf=requestAnimationFrame(loop);
  if(!G)return;
  const dt=lastT?Math.min(.1,(t-lastT)/1000):0;lastT=t;
  if(!paused&&!G.over){acc+=dt;let n=0;while(acc>=STEP&&n<20){GB.update(G,STEP);acc-=STEP;n++;if(G.ev.length)events();if(G.over)break}if(n>=20)acc=0}
  if(G.over&&G.ev.length)events();
  DR.frame(G,t/1000);
  hud(false);
}
let lastHud='';
function hud(force){
  if(!G)return;
  const bestScore=Math.max(G.score,(best(G.mode)||{score:0}).score);
  const blitz=G.mode==='blitz',les=G.mode==='lesson';
  const key=[G.score,G.level,G.lives,blitz?Math.ceil(G.time):0,bestScore].join('|');
  if(!force&&key===lastHud)return;lastHud=key;
  $('gScore').textContent=num(G.score);
  $('gSub').textContent=les?lesson.name:(G.mode==='daily'?'Daily · ':'')+`Best ${num(bestScore)}`;
  $('gStat1').hidden=les;$('gStat2').hidden=les;
  $('gL1').textContent=blitz?'Mazes':'Level';$('gV1').textContent=blitz?G.cleared:G.level;
  if(blitz){$('gL2').textContent='Time';$('lives').hidden=true;$('gV2').hidden=false;$('gV2').textContent=fmt(Math.ceil(G.time));$('gV2').classList.toggle('low',G.time<=15)}
  else{$('gL2').textContent='Lives';$('lives').hidden=false;$('gV2').hidden=true;const n=Math.max(0,G.lives);$('lives').innerHTML=n>4?`<svg><use href="#iBug"/></svg><b style="font-size:14px">×${n}</b>`:Array(n).fill('<svg><use href="#iBug"/></svg>').join('')}
}
function banner(){
  if(!G)return;const b=$('banner');
  if(G.phase==='ready'){b.hidden=false;$('banT').textContent=G.restored&&!banner.went?'Ready?':'Ready!';
    $('banS').textContent=G.mode==='lesson'?lesson.name:G.mode==='blitz'?G.mazeName:`Level ${G.level} · ${G.mazeName}`}
  else if(G.phase==='clear'){b.hidden=false;$('banT').textContent=G.mode==='lesson'?'Well done!':'Maze cleared!';$('banS').textContent=banner.bonus?`No-catch bonus +${num(banner.bonus)}`:G.mode==='blitz'?'+15 seconds':''}
  else b.hidden=true;
}
let lastTick=0;
function events(){
  for(const e of G.ev){
    DR.event(G,e);
    switch(e.t){
      case'spark':SND.spark();if(lesson)lessonTip(e.n===10?'spark10':(e.n===Math.round(G.total/2)?'half':''));break;
      case'moon':SND.moon();SND.glow(true);buzz(15);if(lesson)lessonTip('moon');break;
      case'glowEnd':SND.glow(false);if(lesson)lessonTip('glowEnd');break;
      case'catch':SND.catch(e.n);buzz(25);if(lesson)lessonTip('catch');break;
      case'sweep':SND.sweep();buzz([30,40,30]);break;
      case'treatShow':SND.treatShow();break;
      case'treat':SND.treat();buzz(15);break;
      case'die':SND.die();SND.glow(false);buzz(120);if(lesson)lessonTip('die');break;
      case'leap':SND.leap();break;
      case'hoot':SND.hoot();break;
      case'web':SND.web();break;
      case'webBreak':SND.webBreak();break;
      case'extra':SND.extra();break;
      case'go':SND.go();banner.went=true;banner();break;
      case'clear':banner.bonus=e.bonus;SND.clear();SND.glow(false);banner();if(G.mode!=='lesson')setTimeout(saveGame,2400);break;
      case'timeLoss':break;
      case'timeUp':SND.timeUp();finish();break;
      case'gameOver':SND.gameOver();finish();break;
      case'lessonDone':lessonDone();break;
    }
  }
  G.ev.length=0;
  if(G.phase==='ready'&&$('banner').hidden)banner();
  if(G.phase==='play'&&!$('banner').hidden)banner();
  if(G.mode==='blitz'&&G.phase==='play'&&G.time<=10){const s=Math.ceil(G.time);if(s!==lastTick){lastTick=s;SND.tick()}}
}

/* ---------- controls: swipe anywhere, arrows, keyboard ---------- */
const SW={low:30,normal:20,high:12};
let touch=null;
$('game').addEventListener('pointerdown',e=>{
  if(e.target.closest('button,.modal,.tip'))return;
  touch={id:e.pointerId,x:e.clientX,y:e.clientY};SND.init();
},{passive:true});
$('game').addEventListener('pointermove',e=>{
  if(!touch||e.pointerId!==touch.id||!G)return;
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y,th=SW[PLAY.swipe]||20;
  if(Math.max(Math.abs(dx),Math.abs(dy))<th)return;
  const d=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0);
  GB.steer(G,d);touch.x=e.clientX;touch.y=e.clientY;
  if(!PLAY.seenTut&&G.mode!=='lesson'){PLAY.seenTut=true;savePLAY()}
},{passive:true});
const endTouch=e=>{if(touch&&e.pointerId===touch.id)touch=null};
$('game').addEventListener('pointerup',endTouch);$('game').addEventListener('pointercancel',endTouch);
// arrow pad: press and hold
let padHold=null;
$('pad').addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||!G)return;e.preventDefault();const d=+b.dataset.d;GB.steer(G,d);b.classList.add('on');clearInterval(padHold);padHold=setInterval(()=>G&&GB.steer(G,d),150);
  const up=()=>{clearInterval(padHold);b.classList.remove('on');removeEventListener('pointerup',up);removeEventListener('pointercancel',up)};addEventListener('pointerup',up);addEventListener('pointercancel',up)});
addEventListener('keydown',e=>{
  const k={ArrowUp:0,KeyW:0,ArrowRight:1,KeyD:1,ArrowDown:2,KeyS:2,ArrowLeft:3,KeyA:3}[e.code];
  if(view==='game'&&G&&k!=null&&!paused){GB.steer(G,k);e.preventDefault()}
  if(view==='game'&&(e.code==='Escape'||e.code==='KeyP')){if(paused&&!$('menu').hidden)resume();else pause()}
});

/* ---------- pause ---------- */
function pause(){if(!G||G.over||paused)return;paused=true;BACKDROP.hold(false);saveGame();
  $('mSub').textContent=G.mode==='lesson'?lesson.name:`${M_[G.mode].name}${G.mode==='daily'?'':' · '+GB.DIFF[G.diff].name} · level ${G.level}`;
  chips($('mCtl'),[['swipe','Swipe'],['pad','Arrow pad']],PLAY.controls,k=>{PLAY.controls=k;savePLAY();$('pad').hidden=k!=='pad';sizeBoard()});
  chips($('mSnd'),[['on','On'],['fx','Effects only'],['off','Off']],SO.mute?'off':SO.music?'on':'fx',k=>{SO.mute=k==='off';SO.music=k==='on';SO.sfx=k!=='off';saveSO();SND.music()});
  $('mRestart').hidden=G.mode==='lesson';
  openM('menu');keepAwake(false)}
function resume(){closeM('menu');closeM('help');paused=false;BACKDROP.hold(view==='game');lastT=0;keepAwake(true);if(G&&G.phase==='play'){G.phase='ready';G.phaseT=1;banner()}}
$('gPause').addEventListener('click',()=>{SND.tap();pause()});
$('mClose').addEventListener('click',resume);
$('mRules').addEventListener('click',()=>showRules(G?G.mode:'classic'));
$('mRestart').addEventListener('click',()=>{if(!G)return;const o=gameOpts;store.del(saveKey(G.mode));record(G,'quit');closeM('menu');startGame(o)});
$('mLeave').addEventListener('click',()=>{closeM('menu');leaveGame()});
$('gHome').addEventListener('click',()=>{SND.tap();leaveGame()});
function leaveGame(){
  if(G&&!G.over){if(G.mode==='blitz')record(G,'quit');else saveGame()}
  if(G&&G.mode==='lesson'){G=null;cancelAnimationFrame(raf);keepAwake(false);show('home');drawHome();openLearn();return}
  G=null;cancelAnimationFrame(raf);keepAwake(false);SND.glow(false);show('home');drawHome();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view==='game'&&G&&!G.over)pause()});

/* ---------- end of a game ---------- */
function finish(){
  if(endShown||!G)return;endShown=true;keepAwake(false);SND.glow(false);
  const prev=best(G.mode);const r=record(G,G.result||'over');
  store.del(saveKey(G.mode));
  setTimeout(()=>{
    if(!G)return;
    const blitz=G.mode==='blitz';
    $('endT').textContent=blitz?"Time's up!":'Game over';
    $('endSub').textContent=`${M_[G.mode].name}${G.mode==='daily'?' · '+niceDay(G.day):' · '+GB.DIFF[G.diff].name}`;
    $('endRes').innerHTML=`<div><b>${num(G.score)}</b><span>Score</span></div><div><b>${blitz?G.cleared:G.level}</b><span>${blitz?'Mazes cleared':'Level'}</span></div><div><b>${G.catches}</b><span>Critters caught</span></div>`;
    const isBest=!prev||G.score>prev.score;
    $('endBest').innerHTML=isBest&&G.score>0?'<span class="newbest">New best score!</span>':'';
    let note='';
    if(G.mode==='daily')note=r&&r.counted?`Today's score is in. Day streak: ${dailyStreak()}.`:'Just for fun: your first game today is the one that counts.';
    else if(prev&&!isBest)note=`Your best is ${num(prev.score)}.`;
    $('endNote').textContent=note;
    if(isBest&&G.score>0)SND.good();
    openM('endM');
  },1200);
}
function niceDay(d){const[y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString([],{month:'short',day:'numeric'})}
$('endGo').addEventListener('click',()=>{closeM('endM');startGame(gameOpts||{mode:'classic',diff:PLAY.diff})});
$('endAlt').addEventListener('click',()=>{closeM('endM');const m=G?G.mode:'all';G=null;cancelAnimationFrame(raf);openStats(m)});
$('endHome').addEventListener('click',()=>{closeM('endM');G=null;cancelAnimationFrame(raf);show('home');drawHome()});

/* ---------- rules, critters, lessons ---------- */
function showRules(m){
  const D=M_[m]||M_.classic;$('hlTitle').textContent=D?D.name:'How it works';
  $('hlBody').innerHTML=`<ul class="rules">${(D?D.rules:[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="lbl">Everywhere</div><ul class="rules">${COACH.GENERAL.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  openM('help');
}
function showCritters(){
  $('hlTitle').textContent='Meet the critters';
  $('hlBody').innerHTML='<p style="color:var(--cmute);text-align:center;margin:0 0 6px">Each one hunts in its own way.</p>'+COACH.CRITTERS.map(c=>`<div class="crit"><canvas data-k="${c.k}"></canvas><b>${c.name}</b><p>${esc(c.how)}</p></div>`).join('')+
    `<div class="crit"><canvas data-k="scared"></canvas><b>After a moon drop</b><p>Critters turn pale and run. They flash white when the glow is about to end.</p></div>`;
  openM('help');
  $('hlBody').querySelectorAll('canvas').forEach(cv=>DR.icon(cv,cv.dataset.k,52,1));
}
$('hlClose').addEventListener('click',()=>{closeM('help')});
$('hCrit').addEventListener('click',()=>{SND.tap();showCritters()});
$('lnCrit').addEventListener('click',()=>{showCritters()});
function openLearn(){
  const done=PLAY.lessons||{};
  $('lnList').innerHTML=COACH.LESSONS.map((l,i)=>`<button class="lesson${done[l.k]?' done':''}" data-k="${l.k}"><span class="n">${done[l.k]?'✓':i+1}</span><div>${l.name}<span>${esc(l.start)}</span></div></button>`).join('');
  openM('learn');
}
$('hLearn').addEventListener('click',()=>{SND.tap();openLearn()});
$('lnList').addEventListener('click',e=>{const b=e.target.closest('.lesson');if(!b)return;closeM('learn');startGame({mode:'lesson',lesson:b.dataset.k,diff:'normal'})});
$('lnClose').addEventListener('click',()=>closeM('learn'));
let tipT=0;
function lessonTip(k){if(!k||!lesson||!lesson.tips[k])return;$('tip').textContent=lesson.tips[k];clearTimeout(tipT)}
function lessonDone(){
  if(!lesson)return;PLAY.lessons=Object.assign({},PLAY.lessons,{[lesson.k]:1});PLAY.seenTut=true;savePLAY();
  const i=COACH.LESSONS.indexOf(lesson),next=COACH.LESSONS[i+1];
  $('endT').textContent='Well done!';$('endSub').textContent=lesson.name+' lesson complete';$('endRes').innerHTML='';$('endBest').innerHTML='';
  $('endNote').textContent=next?`Next: ${next.name}.`:"That's all the lessons. Try Classic, or meet the critters first.";
  $('endGo').textContent=next?'Next lesson':'Play Classic';$('endAlt').hidden=true;
  gameOpts=next?{mode:'lesson',lesson:next.k}:{mode:'classic',diff:PLAY.diff};
  openM('endM');
  const restore=()=>{$('endGo').textContent='Play again';$('endAlt').hidden=false;$('endM').removeEventListener('click',restore,true)};
  $('endM').addEventListener('click',restore,true);
}

/* ---------- style and sound ---------- */
function drawBg(){BACKDROP.picker($('bgSet'),{value:OPT.bg,move:OPT.bgmove,night:OPT.style!=='dawn',orig:{name:'Original',bg:'radial-gradient(120% 80% at 50% 20%,var(--bg1),var(--bg2))'},accent:'var(--acc)',
  onChange:(v,mv)=>{OPT.bg=v;OPT.bgmove=mv;saveOPT();applyStyle();drawBg();SND.tap()}})}
function openStyle(){
  $('styles').innerHTML=Object.entries(DRAW.STYLES).map(([k,s])=>{const bg={night:'linear-gradient(135deg,#13214a,#2f7a4c)',neon:'linear-gradient(135deg,#05050c 40%,#45b1b5)',dawn:'linear-gradient(135deg,#fdf3df,#98b552)',bold:'linear-gradient(135deg,#000 50%,#fff 50%)'}[k];return`<button class="sty" data-k="${k}" aria-pressed="${OPT.style===k}"><i style="background:${bg}"></i>${s.name}</button>`}).join('');
  drawBg();
  $('glows').innerHTML=Object.entries(DRAW.GLOWS).map(([k,c])=>`<button data-k="${k}" aria-pressed="${OPT.glow===k}" aria-label="${k}"><i style="background:radial-gradient(circle,${c[0]},${c[1]})"></i></button>`).join('');
  chips($('ctlSet'),[['swipe','Swipe'],['pad','Arrow pad']],PLAY.controls,k=>{PLAY.controls=k;savePLAY()});
  chips($('swSet'),[['low','Firm'],['normal','Normal'],['high','Light']],PLAY.swipe,k=>{PLAY.swipe=k;savePLAY()});
  chips($('vibSet'),[['on','On'],['off','Off']],PLAY.vib?'on':'off',k=>{PLAY.vib=k==='on';savePLAY();if(PLAY.vib)buzz(30)});
  chips($('sfxSet'),[['on','On'],['off','Off']],SO.sfx&&!SO.mute?'on':'off',k=>{SO.sfx=k==='on';if(SO.sfx)SO.mute=false;saveSO();SND.good()});
  chips($('musSet'),[['on','On'],['off','Off']],SO.music&&!SO.mute?'on':'off',k=>{SO.music=k==='on';if(SO.music)SO.mute=false;saveSO();SND.init();SND.music()});
  $('musVol').value=SO.vol;openM('style');
}
$('styles').addEventListener('click',e=>{const b=e.target.closest('.sty');if(!b)return;OPT.style=b.dataset.k;saveOPT();applyStyle();drawBg();[...$('styles').children].forEach(x=>x.setAttribute('aria-pressed',x===b));drawHome()});
$('glows').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;OPT.glow=b.dataset.k;saveOPT();applyStyle();[...$('glows').children].forEach(x=>x.setAttribute('aria-pressed',x===b));for(const k in heroBits)delete heroBits[k]});
$('musVol').addEventListener('input',e=>{SO.vol=+e.target.value;saveSO();SND.music()});
$('hStyle').addEventListener('click',()=>{SND.tap();openStyle()});
$('styDone').addEventListener('click',()=>closeM('style'));

/* ---------- results ---------- */
const RESULTS=['over','time','quit'];
const nz=x=>Math.max(0,Math.round(Number(x)||0));
function clean(r){
  if(!r||typeof r!=='object')return null;const id=String(r.id||'');
  if(!/^[\w.-]{4,60}$/.test(id)||!ORDER.includes(r.mode)||!GB.DIFF[r.diff]||!RESULTS.includes(r.result))return null;
  return{id,mode:r.mode,diff:r.diff,score:nz(r.score),level:Math.min(999,Math.max(1,nz(r.level))),cleared:nz(r.cleared),sparks:nz(r.sparks),catches:nz(r.catches),treats:nz(r.treats),
    sweeps:nz(r.sweeps),perfects:nz(r.perfects),secs:nz(r.secs),result:r.result,at:nz(r.at),day:/^\d{4}-\d\d-\d\d$/.test(r.day||'')?r.day:'',counted:!!r.counted,synced:!!r.synced};
}
(store.get(RKEY,[])||[]).forEach(r=>{const c=clean(r);if(c)RES.set(c.id,c)});
function saveRes(){store.set(RKEY,[...RES.values()])}
function record(g,result){
  if(!g||g.mode==='lesson'||g.recorded)return null;
  if(result==='quit'&&g.sparksEaten<5)return null; // a game left straight away doesn't count
  g.recorded=true;
  const r=clean({id:g.id||gid(),mode:g.mode,diff:g.diff,score:g.score,level:g.level,cleared:g.cleared,sparks:g.sparksEaten,catches:g.catches,treats:g.treatsEaten,sweeps:g.sweeps,perfects:g.perfects||0,
    secs:Math.round(g.clock),result,at:Date.now(),day:g.mode==='daily'?g.day:'',counted:false});
  if(!r)return null;
  if(r.mode==='daily')r.counted=![...RES.values()].some(x=>x.mode==='daily'&&x.day===r.day&&x.counted);
  RES.set(r.id,r);saveRes();queueUp(r);return r;
}
const sorted=f=>[...RES.values()].filter(r=>f==='all'||r.mode===f).sort((a,b)=>a.at-b.at);
function dailyDays(){return new Set(sorted('daily').filter(r=>r.counted).map(r=>r.day))}
function dailyStreak(bestRun){
  const days=[...dailyDays()].sort();if(bestRun){let top=0,cur=0,prev=null;for(const d of days){cur=prev&&dayDiff(prev,d)===1?cur+1:1;top=Math.max(top,cur);prev=d}return top}
  const set=new Set(days);let d=today(),n=0;if(!set.has(d))d=shiftDay(d,-1);while(set.has(d)){n++;d=shiftDay(d,-1)}return n;
}
const when=ms=>new Date(ms).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const tile=(v,l,s='')=>`<div class="tile"><b>${v}</b><span>${l}</span>${s?`<small>${s}</small>`:''}</div>`;
const TROPHIES=[
  ['first','First maze','Clear a maze',L=>L.some(r=>r.cleared>0)],
  ['lv5','Night flyer','Reach level 5',L=>L.some(r=>r.level>=5&&r.mode!=='blitz')],
  ['lv10','Firefly legend','Reach level 10',L=>L.some(r=>r.level>=10&&r.mode!=='blitz')],
  ['s10','Bright spark','Score 10,000',L=>L.some(r=>r.score>=10000)],
  ['s50','Shooting star','Score 50,000',L=>L.some(r=>r.score>=50000)],
  ['sweep','Clean sweep','Catch all four critters on one moon drop',L=>L.some(r=>r.sweeps>0)],
  ['perfect','Untouched','Clear a maze without being caught',L=>L.some(r=>r.perfects>0)],
  ['hard','Brave bug','Clear a maze on Hard',L=>L.some(r=>r.diff==='hard'&&r.cleared>0)],
  ['blitz','Blitz master','Score 15,000 in Blitz',L=>L.some(r=>r.mode==='blitz'&&r.score>=15000)],
  ['dark','Into the dark','Clear 3 mazes in one Lights Out game',L=>L.some(r=>r.mode==='dark'&&r.cleared>=3)],
  ['wild','Explorer','Clear 5 Wild Mazes in one game',L=>L.some(r=>r.mode==='wild'&&r.cleared>=5)],
  ['sweet','Sweet tooth','Eat 25 treats',L=>L.reduce((a,r)=>a+r.treats,0)>=25],
  ['week','Seven nights','Play the Daily Maze 7 days running',()=>dailyStreak(true)>=7],
  ['hundred','Regular','Play 100 games',L=>L.length>=100]
];
let filt='all',showN=25;
$('tabs').innerHTML=[['all','All'],...ORDER.map(k=>[k,M_[k].short])].map(([k,n])=>`<button data-f="${k}">${n}</button>`).join('');
const RTXT={over:'Game over',time:"Time's up",quit:'Left'};
const DN={easy:'Easy',normal:'Normal',hard:'Hard'};
function renderStats(){
  if(view!=='stats')return;
  [...$('tabs').children].forEach(b=>b.classList.toggle('on',b.dataset.f===filt));
  const list=sorted(filt);let h='';
  if(!list.length){$('statsBody').innerHTML=(filt==='all'?trophyCard([]):'')+`<div class="ccard"><p class="emptyc">No ${filt==='all'?'':M_[filt].name+' '}games yet. Finish a game and your results show up here.</p></div>`;return}
  const top=Math.max(...list.map(r=>r.score)),avg=Math.round(list.reduce((a,r)=>a+r.score,0)/list.length);
  if(filt==='daily')h+=`<div class="tiles">${tile(dailyDays().size,'Days played')}${tile(dailyStreak(),'Streak','best '+dailyStreak(true))}${tile(num(top),'Best')}</div>`;
  else h+=`<div class="tiles">${tile(list.length,'Games')}${tile(num(top),'Best')}${tile(num(avg),'Average')}</div>`;
  if(filt==='all'){
    h+=trophyCard(list);
    h+=`<div class="ccard"><h3>By mode</h3><table class="btab"><thead><tr><th>Mode</th><th>Games</th><th>Best</th><th>Top level</th></tr></thead><tbody>`+ORDER.map(k=>{const L=sorted(k);return`<tr><td>${M_[k].short}</td><td>${L.length}</td><td>${L.length?num(Math.max(...L.map(r=>r.score))):'–'}</td><td>${L.length?(k==='blitz'?Math.max(...L.map(r=>r.cleared))+' mazes':Math.max(...L.map(r=>r.level))):'–'}</td></tr>`}).join('')+`</tbody></table></div>`;
  }else{
    const hs=list.slice().sort((a,b)=>b.score-a.score).slice(0,10),last=list[list.length-1];
    h+=`<div class="ccard"><h3>High scores</h3><table class="btab"><thead><tr><th>#</th><th>Score</th><th>${filt==='blitz'?'Mazes':'Level'}</th>${filt==='daily'?'<th>Day</th>':'<th>Level</th>'.replace('Level','Difficulty')}</tr></thead><tbody>`+
      hs.map((r,i)=>`<tr class="${r===last?'me':''}"><td>${i+1}</td><td>${num(r.score)}</td><td>${filt==='blitz'?r.cleared:r.level}</td><td>${filt==='daily'?niceDay(r.day||today()):DN[r.diff]}</td></tr>`).join('')+`</tbody></table></div>`;
    const caught=list.reduce((a,r)=>a+r.catches,0),cl=list.reduce((a,r)=>a+r.cleared,0),sp=list.reduce((a,r)=>a+r.sparks,0);
    h+=`<div class="tiles">${tile(num(cl),'Mazes cleared')}${tile(num(caught),'Critters caught')}${tile(num(sp),'Sparks eaten')}</div>`;
  }
  const rows=list.slice().reverse();
  h+=`<div class="ccard"><h3>Recent games</h3><ul class="hist">`+rows.slice(0,showN).map(r=>{
    const extra=[r.mode==='daily'?'Normal':DN[r.diff],r.mode==='blitz'?plural(r.cleared,'maze'):'level '+r.level,plural(r.catches,'catch').replace('catchs','catches')];
    return`<li class="${r.result==='quit'?'q':''}"><div><b>${M_[r.mode].name}${r.mode==='daily'&&r.counted?'<span class="tag">Today\'s</span>'.replace("Today's",niceDay(r.day)):''}</b><span>${when(r.at)} · ${extra.join(', ')}</span></div><div class="rt"><b>${num(r.score)}</b><span>${RTXT[r.result]}</span></div></li>`}).join('')+`</ul>${rows.length>showN?`<button class="more" id="moreBtn">Show more (${rows.length-showN} left)</button>`:''}</div>`;
  $('statsBody').innerHTML=h;
}
function trophyCard(list){const all=sorted('all'),got=TROPHIES.filter(t=>t[3](all)).length;void list;
  return`<div class="ccard"><h3>Trophies · ${got} of ${TROPHIES.length}</h3><div class="troph">`+TROPHIES.map(([k,n,d,f])=>{const on=f(all);return`<div class="tro${on?'':' off'}"><svg style="color:${on?'#ffc23d':'#999'}"><use href="#iTrophy"/></svg><b>${n}</b><span>${d}</span></div>`}).join('')+`</div></div>`}
$('statsBody').addEventListener('click',e=>{if(e.target.closest('#moreBtn')){showN+=25;renderStats()}});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){filt=b.dataset.f;showN=25;renderStats();b.scrollIntoView({inline:'nearest',block:'nearest'})}});
function openStats(f){if(f&&(f==='all'||ORDER.includes(f)))filt=f;show('stats');$('stats').scrollTop=0;renderStats()}
$('hStats').addEventListener('click',()=>{SND.tap();openStats()});
$('closeStats').addEventListener('click',()=>{$('csvBox').innerHTML='';show('home');drawHome()});
const CSVH='date,mode,difficulty,score,level,mazes cleared,sparks,catches,treats,clean sweeps,no-catch clears,seconds,result,day,counted';
$('copyBtn').addEventListener('click',()=>{
  const csv=CSVH+'\n'+sorted('all').map(r=>{const d=new Date(r.at),p=x=>String(x).padStart(2,'0');
    return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())},${M_[r.mode].name},${DN[r.diff]},${r.score},${r.level},${r.cleared},${r.sparks},${r.catches},${r.treats},${r.sweeps},${r.perfects},${r.secs},${RTXT[r.result]},${r.day},${r.counted?'yes':'no'}`}).join('\n');
  const b=$('copyBtn'),fallback=()=>{$('csvBox').innerHTML='<textarea class="csv" readonly></textarea>';const t=$('csvBox').firstChild;t.value=csv;t.focus();t.select();b.textContent='Select all and copy'};
  try{navigator.clipboard.writeText(csv).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy CSV',2000)},fallback)}catch(e){fallback()}
});
$('impBtn').addEventListener('click',()=>{
  $('csvBox').innerHTML='<div class="imp"><p>Paste results copied with Copy CSV from another copy of this app. Games already here are skipped.</p><textarea class="csv" id="impTxt" placeholder="'+CSVH+'"></textarea><button class="lnk" id="impGo">Import these results</button><p id="impMsg"></p></div>';
  $('impGo').addEventListener('click',()=>{const n=importCsv($('impTxt').value);$('impMsg').textContent=n?`Imported ${plural(n,'game')}.`:'Nothing new to import. Check that you pasted the copied results.'});
});
function importCsv(txt){
  const key=r=>Math.floor(r.at/60000)+'|'+r.mode+'|'+r.score+'|'+r.level,have=new Set([...RES.values()].map(key));let n=0;
  const rev=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[v,k]));const M2=Object.fromEntries(ORDER.map(k=>[M_[k].name,k])),D2=rev(DN),R2=rev(RTXT);
  for(const line of String(txt).split(/\r?\n/)){
    const f=line.split(',').map(x=>x.trim());if(f.length<13)continue;
    const m=f[0].match(/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/);if(!m)continue;
    const at=new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime();
    const r=clean({id:'imp-'+at.toString(36)+'-'+(M2[f[1]]||'x')+'-'+nz(f[3]),mode:M2[f[1]],diff:D2[f[2]],score:f[3],level:f[4],cleared:f[5],sparks:f[6],catches:f[7],treats:f[8],sweeps:f[9],perfects:f[10],secs:f[11],result:R2[f[12]],at,day:f[13]||'',counted:f[14]==='yes'});
    if(!r||have.has(key(r))||RES.has(r.id))continue;
    if(r.mode==='daily'&&r.counted&&[...RES.values()].some(x=>x.mode==='daily'&&x.day===r.day&&x.counted))r.counted=false;
    have.add(key(r));RES.set(r.id,r);queueUp(r);n++;
  }
  saveRes();renderStats();return n;
}
let resetArm=null;
$('resetBtn').addEventListener('click',async()=>{
  const b=$('resetBtn');if(!RES.size)return;
  if(!resetArm){b.textContent='Clear all?';resetArm=setTimeout(()=>{resetArm=null;b.textContent='Clear'},4000);return}
  clearTimeout(resetArm);resetArm=null;b.textContent='Clear';
  const ids=[...RES.keys()];ids.forEach(id=>deleting.add(id));RES.clear();up.length=0;saveRes();renderStats();
  if(col)for(const id of ids){try{await col.doc(id).delete()}catch(e){}}
});
/* sync to the Claude account when this runs as a Claude artifact */
let col=null,upBusy=false;const up=[];
const SYNC={local:'Results are saved on this device.',loading:'Loading your saved results…',slow:"Can't reach your saved results yet. Showing this device's copy.",synced:'Results sync to your Claude account, so they follow you across devices.',error:'Syncing stopped. Results are still saved on this device.',full:'Your results storage is full. New results are saved on this device only.'};
const setSync=k=>{$('sync').textContent=SYNC[k]};
function queueUp(r){if(col&&!up.includes(r)){up.push(r);pump()}}
async function pump(){if(upBusy)return;upBusy=true;while(up.length){const r=up.shift();if(!RES.has(r.id))continue;const{synced,...body}=r;void synced;for(let k=0;k<2;k++){try{await col.doc(r.id).set(body);const c=RES.get(r.id);if(c){c.synced=true;saveRes()}break}catch(e){if(e&&e.code==='unavailable'&&!k){await new Promise(z=>setTimeout(z,800+Math.random()*1200));continue}setSync(e&&e.code==='quota_exceeded'?'full':'error');up.length=0;break}}}upBusy=false}
(async()=>{try{
  if(!window.claude||!window.claude.use)return;
  const db=await window.claude.use('db'),user=await window.claude.use('user');if(!db||!user)return;
  const uid=await user.id();if(!uid)return;col=db.collection('data/users/'+uid);/* private to each player */setSync('loading');
  const tm2=setTimeout(()=>setSync('slow'),10000);
  col.onSnapshot(snap=>{const ids=new Set();for(const d of snap.docs){if(deleting.has(d.id))continue;const c=clean({...d.data(),id:d.id});if(!c)continue;c.synced=true;ids.add(c.id);RES.set(c.id,c)}
    if(!snap.metadata.fromCache){clearTimeout(tm2);setSync('synced');for(const r of [...RES.values()]){if(ids.has(r.id))continue;if(r.synced&&!snap.metadata.hasPendingWrites)RES.delete(r.id);else if(!r.synced)queueUp(r)}}
    saveRes();renderStats();if(view==='home')drawHome()},()=>{clearTimeout(tm2);setSync('error')});
}catch(e){setSync('local')}})();

/* ---------- start ---------- */
TS=textScale();document.documentElement.style.setProperty('--ts',TS);
applyStyle();show('home');drawHome();
if(document.fonts&&document.fonts.load)document.fonts.load('700 20px Outfit').then(()=>{const t=textScale();if(Math.abs(t-TS)>.02){TS=t;document.documentElement.style.setProperty('--ts',TS)}}).catch(()=>{});
/* open a mode straight from a link such as index.html#daily (the Android app's shortcuts use this) */
{const dl=location.hash.slice(1);if(ORDER.includes(dl))openSetup(dl)}
addEventListener('hashchange',()=>{const dl=location.hash.slice(1);if(ORDER.includes(dl)){if(view==='game')leaveGame();else if(view!=='home'){show('home');drawHome()}openSetup(dl)}});
/* Android back button: close whatever is open, then step back towards the home screen. Returns false at home. */
window.__back=()=>{
  const open=[...document.querySelectorAll('.modal')].filter(m=>!m.hidden);
  if(open.length){const m=open[open.length-1];if(m.id==='menu'){resume();return true}if(m.id==='endM'){$('endHome').click();return true}m.hidden=true;return true}
  if(view==='game'){pause();return true}
  if(view!=='home'){$('csvBox').innerHTML='';show('home');drawHome();return true}
  return false;
};
window.__pause=()=>{if(view==='game')pause()};window.__dr=DR;window.__gb={get G(){return G},set G(v){G=v},RES,record,startGame,finish,pause,resume,get paused(){return paused}};
