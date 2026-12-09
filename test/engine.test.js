/* Checks the mazes and plays the game with a simple robot player.  node test/engine.test.js */
const MZ=require('../js/maze.js');global.MZ=MZ;
const GB=require('../js/engine.js');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const DIRS=MZ.DIRS;

// ---------- mazes ----------
for(let i=0;i<MZ.CLASSIC.length;i++){const m=MZ.classicMaze(i);const e=MZ.check(m.rows);ok(!e.length,'classic '+m.name+': '+e.join('; '));ok(m.moons.length===4,'classic moons '+m.name)}
let wildBad=0;for(let i=0;i<400;i++){const m=MZ.wildMaze('w'+i);if(MZ.check(m.rows).length||m.moons.length<4)wildBad++}
ok(wildBad===0,'wild mazes invalid: '+wildBad);
ok(MZ.wildMaze('daily-2026-12-09').rows.join()===MZ.wildMaze('daily-2026-12-09').rows.join(),'daily maze is the same every time');
ok(MZ.wildMaze('daily-2026-12-09').rows.join()!==MZ.wildMaze('daily-2026-12-10').rows.join(),'daily maze changes by day');
for(const k in MZ.LESSON){const e=MZ.check(MZ.LESSON[k]).filter(x=>!/too few|not symmetric|no door|door blocked/.test(x));ok(!e.length,'lesson '+k+': '+e.join('; '))}

const bot=require('./bot.js');
function run(opt,simSecs,cautious){
  const G=GB.create(opt);const dt=1/120;let t=0,bad=0;const ev={};
  while(!G.over&&t<simSecs){
    if(G.phase==='play'&&Math.round(t*120)%6===0){const d=bot(G,cautious);if(d>=0)GB.steer(G,d)}
    GB.update(G,dt);t+=dt;
    for(const e of G.ev)ev[e.t]=(ev[e.t]||0)+1;G.ev.length=0;
    // nobody walks inside a hedge
    const M=G.M;const chk=(e,who)=>{if(!isFinite(e.x)||!isFinite(e.y)){bad++;return}const k=M.at(Math.round(e.x),Math.round(e.y));if(k===MZ.WALL){bad++;if(bad<4)console.log('in wall',who,e.x,e.y,e.state||'',G.mazeName)}
      const offX=Math.abs(e.x-Math.round(e.x))>1e-4,offY=Math.abs(e.y-Math.round(e.y))>1e-4;if(offX&&offY&&who!=='player'&&e.state==='roam'){bad++;if(bad<4)console.log('off grid',who,e.x,e.y)}};
    chk(G.player,'player');for(const c of G.critters)if(c.state==='roam')chk(c,c.kind);
  }
  return{G,t,bad,ev};
}

// clear a level with no critters: every spark can be reached
{const G=GB.create({mode:'classic',diff:'normal'});G.critters=[];let t=0;const dt=1/120;let lv=G.level;
  while(G.level===lv&&t<300){if(G.phase==='play'){const d=bot(G);if(d>=0)GB.steer(G,d)}G.critters=[];GB.update(G,dt);t+=dt;G.ev.length=0}
  ok(G.level===2,'robot clears Moon Garden with no critters (took '+t.toFixed(0)+'s, level '+G.level+', left '+G.left+')');console.log('empty clear time',t.toFixed(1)+'s');}

// play each mode
for(const [mode,diff] of [['classic','easy'],['classic','normal'],['classic','hard'],['wild','normal'],['daily','normal'],['dark','normal'],['blitz','normal']]){
  const r=run({mode,diff,seed:'t1',day:'2026-12-09'},600,true);
  ok(r.bad===0,mode+'/'+diff+' entities left the paths '+r.bad+' times');
  ok(r.G.over,mode+'/'+diff+' game should end within 10 minutes');
  if(mode==='blitz')ok(r.G.result==='time','blitz ends on time');
  console.log(mode.padEnd(8),diff.padEnd(7),'score',String(r.G.score).padStart(6),'level',r.G.level,'cleared',r.G.cleared,'catches',r.G.catches,'deaths',r.G.deaths,'time',r.t.toFixed(0)+'s',JSON.stringify(r.ev));
}
// critters all leave the nest and every behaviour shows up
{const counts={leap:0,hoot:0,web:0};let left=new Set();
  for(let s=0;s<6;s++){const r=run({mode:'classic',diff:'normal',seed:'b'+s},240,false);for(const k in counts)counts[k]+=r.ev[k]||0;}
  ok(counts.leap>0,'frog leaps');ok(counts.hoot>0,'owl swoops');ok(counts.web>0,'spider spins webs');console.log('behaviours',JSON.stringify(counts));}
{const G=GB.create({mode:'classic'});let t=0;while(t<25){GB.update(G,1/60);t+=1/60;G.ev.length=0;if(G.phase!=='play'&&G.phase!=='ready')break}
  ok(G.critters.filter(c=>c.state==='roam'||c.state==='gone').length>=3,'critters come out of the nest: '+G.critters.map(c=>c.state).join(','));}
// saving and restoring
{const G=GB.create({mode:'wild',seed:'snap'});for(let i=0;i<600;i++){if(i%6===0){const d=bot(G);if(d>=0)GB.steer(G,d)}GB.update(G,1/120)}
  const s=GB.snapshot(G),H=GB.restore(s);ok(H&&H.score===G.score&&H.left===G.left&&H.M.rows.join()===G.M.rows.join(),'snapshot round trip');
  ok(s.length<20000,'snapshot small: '+s.length);}
// daily is fixed at normal
ok(GB.create({mode:'daily',diff:'hard',day:'2026-12-09'}).diff==='normal','daily is always Normal');
// lessons finish
for(const lesson of ['move','moon','tunnel']){const r=run({mode:'lesson',lesson},240,true);ok(r.G.over&&r.G.result==='done','lesson '+lesson+' finishes ('+r.G.result+', '+r.t.toFixed(0)+'s)')}

console.log(fails?fails+' FAILED':'all passed');process.exit(fails?1:0);
