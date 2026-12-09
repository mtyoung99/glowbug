/* The game itself: Glowbug, the critters, sparks, moon drops, treats, levels and scoring.
   No DOM here: app.js feeds it swipes and time, draw.js paints the state, tests drive it in node.
   Positions are in maze squares; square centres are whole numbers. */
(function(root){
'use strict';
const MZ=root.MZ||(typeof require!=='undefined'?require('./maze.js'):null);
const {DIRS,PATH,DOOR,NEST}=MZ;
const OPP=[2,3,0,1];
const EPS=1e-6;

/* ---------- rules that change with difficulty ---------- */
const DIFF={
  easy:  {name:'Easy',  lives:4,player:6.2,critter:4.8,ramp:.12,cap:6.2,glow:9,  glowDrop:.4, glowMin:4,  smart:.55,extra:[10000,40000]},
  normal:{name:'Normal',lives:3,player:6.6,critter:5.6,ramp:.14,cap:7.0,glow:7,  glowDrop:.45,glowMin:2.5,smart:.8, extra:[10000,50000]},
  hard:  {name:'Hard',  lives:3,player:7.0,critter:6.3,ramp:.15,cap:7.6,glow:5.5,glowDrop:.5, glowMin:1.5,smart:1,  extra:[20000]}
};
const MODES={
  classic:{name:'Classic'},wild:{name:'Wild Mazes'},daily:{name:'Daily Maze'},blitz:{name:'Blitz'},dark:{name:'Lights Out'},lesson:{name:'Lesson'}
};
/* the critters: each hunts its own way */
const KINDS={
  spider:{name:'Spider',speed:.94},  // follows your trail by the shortest way and spins sticky webs
  bat:   {name:'Bat',   speed:1.04}, // flies to where you are heading and cuts you off
  frog:  {name:'Frog',  speed:.85},  // hops about until it sees you down a straight path, then leaps
  owl:   {name:'Owl',   speed:.9}    // guards its corner and swoops on you when you come close
};
const ORDER=['spider','bat','frog','owl'];
const TREATS=[
  {id:'berry',name:'Blackberry',pts:100},{id:'acorn',name:'Acorn',pts:300},{id:'mushroom',name:'Mushroom',pts:500},
  {id:'honey',name:'Honeycomb',pts:700},{id:'plum',name:'Plum',pts:1000},{id:'clover',name:'Lucky clover',pts:2000},
  {id:'moonflower',name:'Moonflower',pts:3000},{id:'crystal',name:'Dew crystal',pts:5000}
];
const treatFor=lv=>TREATS[Math.min(TREATS.length-1,Math.floor((lv-1)/1))];
const CATCH=[200,400,800,1600];
const BLITZ_TIME=120;

/* ---------- maze helpers ---------- */
function prep(M){
  const {w,h,t}=M,N=w*h;
  // ways out of every path square (wrapping through tunnels)
  const nb=new Array(N);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;nb[i]=[];if(t[i]!==PATH)continue;
    for(let d=0;d<4;d++){let nx=x+DIRS[d][0],ny=y+DIRS[d][1];
      if(nx<0||nx>=w){if(!M.wrapX.includes(y))continue;nx=(nx+w)%w}
      if(ny<0||ny>=h){if(!M.wrapY.includes(x))continue;ny=(ny+h)%h}
      if(t[ny*w+nx]===PATH)nb[i].push([d,ny*w+nx])}}
  M.nb=nb;
  M.bfs=src=>{const dist=new Int16Array(N).fill(-1);if(src<0||t[src]!==PATH)return dist;const q=new Int32Array(N);let a=0,b=0;q[b++]=src;dist[src]=0;
    while(a<b){const i=q[a++];for(const [,j] of nb[i])if(dist[j]<0){dist[j]=dist[i]+1;q[b++]=j}}return dist};
  M.homeMaps=M.homes.map(p=>M.bfs(p.y*w+p.x));
  M.idx=(x,y)=>{x=((Math.round(x)%w)+w)%w;y=((Math.round(y)%h)+h)%h;return y*w+x};
  M.tunnel=(x,y)=>{const rx=Math.round(x),ry=Math.round(y);return(M.wrapX.includes(ry)&&(rx<=1||rx>=w-2))||(M.wrapY.includes(rx)&&(ry<=1||ry>=h-2))};
  return M;
}
function mazeFor(G){
  if(G.mode==='lesson')return prep(MZ.parse(MZ.LESSON[G.lesson],'Practice'));
  if(G.mode==='classic'||G.mode==='dark')return prep(MZ.classicMaze(G.level-1));
  if(G.mode==='daily')return prep(Object.assign(MZ.wildMaze('daily-'+G.day),{name:'Daily maze'}));
  return prep(MZ.wildMaze(G.seed+'-'+G.level));
}

/* ---------- a new game ---------- */
function create(o){
  const mode=o.mode||'classic',diff=mode==='daily'?'normal':(o.diff||'normal'),D=DIFF[diff];
  const G={v:1,id:o.id||'',mode,diff,day:o.day||'',seed:o.seed||String(Math.floor(Math.random()*1e9)),lesson:o.lesson||'',
    level:o.level||1,score:0,lives:mode==='blitz'?0:(mode==='lesson'?99:D.lives),extraGiven:0,
    time:mode==='blitz'?BLITZ_TIME:0,clock:0,sparksEaten:0,catches:0,treatsEaten:0,deaths:0,levelDeaths:0,cleared:0,bestChain:0,sweeps:0,
    ev:[],over:false,result:''};
  startLevel(G);
  return G;
}
function startLevel(G){
  const M=mazeFor(G);Object.defineProperty(G,'M',{value:M,writable:true,configurable:true,enumerable:false});
  G.mazeName=M.name;G.theme=M.id||'garden';
  G.sparks=new Array(M.w*M.h).fill(0);M.sparks.forEach(i=>G.sparks[i]=1);M.moons.forEach(i=>G.sparks[i]=2);
  G.left=M.sparks.length+M.moons.length;G.total=G.left;G.levelEaten=0;
  G.treat=null;G.treatsShown=0;G.webs=[];G.levelDeaths=0;G.levelClock=0;
  resetActors(G);
  G.phase='ready';G.phaseT=G.level===1&&!G.restored?2.2:1.6;
}
function resetActors(G){
  const M=G.M,lv=G.level;
  G.player={x:M.start.x,y:M.start.y,dir:3,next:-1,face:3,moving:false,web:0};
  // in the lessons only some critters come out
  const kinds=G.mode==='lesson'?({move:[],moon:['spider'],tunnel:['bat','spider']}[G.lesson]||[]):ORDER;
  const wait=G.mode==='lesson'?[2,4,6,8]:[0,1.5,5-Math.min(3,lv*.4),9-Math.min(6,lv*.7)];
  G.critters=kinds.map((k,n)=>{
    const out=n===0;const ns=M.nest.length?M.nest[[1,0,2,1][n%4]]:M.aboveDoor;
    return{kind:k,n,x:out?M.aboveDoor.x:ns.x,y:out?M.aboveDoor.y:ns.y,dir:out?3:0,state:out?'roam':'nest',wait:out?0:wait[n],
      scared:false,home:M.homes[n%4],hunt:0,cool:0,crouch:0,leap:-1,leapLeft:0,webT:5+n,flash:0,bob:n*.7}
  });
  G.glow=0;G.chain=0;G.glowCaught=0;
  G.wave=0;G.waveT=wavesFor(G)[0];G.resting=true;
}
// rest / chase rhythm: critters drift home for a while, then hunt; later levels rest less
function wavesFor(G){const lv=G.level,hard=G.diff==='hard';return lv>=5||hard?[5,25,5,30,3,1e9]:[7,20,7,20,5,1e9]}

function speedOf(G){
  const D=DIFF[G.diff],lv=Math.min(G.level,14)-1,blitz=G.mode==='blitz';
  let c=Math.min(D.cap,D.critter+D.ramp*lv)*(G.mode==='dark'?.92:1)*(blitz?1.04:1);
  let p=D.player+Math.min(.6,lv*.05);
  if(G.mode==='lesson'){c=4.2;p=6}
  return{p,c};
}
function glowTime(G){const D=DIFF[G.diff];if(G.mode==='lesson')return 9;return Math.max(D.glowMin,D.glow-D.glowDrop*(G.level-1))}

/* ---------- moving along the paths ---------- */
const atCentre=e=>Math.abs(e.x-Math.round(e.x))<EPS&&Math.abs(e.y-Math.round(e.y))<EPS;
function wrap(G,e){const {w,h}=G.M;if(e.x<-.5)e.x+=w;else if(e.x>w-.5)e.x-=w;if(e.y<-.5)e.y+=h;else if(e.y>h-.5)e.y-=h}
function openFrom(G,x,y,d,critter){
  const M=G.M,i=M.idx(x,y);
  for(const [dd,j] of M.nb[i])if(dd===d)return j;
  return-1;
}
// move e by dist along its direction; decide(e) is asked at every square centre for the next direction (-1 = stop)
function travel(G,e,dist,decide){
  let guard=0;
  while(dist>EPS&&guard++<12){
    // finish a corner: pull the cross axis back onto the centre line while moving on
    const [dx,dy]=DIRS[e.dir];
    if(dx!==0&&Math.abs(e.y-Math.round(e.y))>EPS){const ty=Math.round(e.y),dd=Math.min(dist,Math.abs(ty-e.y));e.y+=Math.sign(ty-e.y)*dd}
    if(dy!==0&&Math.abs(e.x-Math.round(e.x))>EPS){const tx=Math.round(e.x),dd=Math.min(dist,Math.abs(tx-e.x));e.x+=Math.sign(tx-e.x)*dd}
    if(atCentre(e)){
      e.x=Math.round(e.x);e.y=Math.round(e.y);
      const d=decide(e);
      if(d<0||openFrom(G,e.x,e.y,d)<0){e.moving=false;if(d>=0)e.face=d;return}
      e.dir=d;e.moving=true;
    }
    const [mx,my]=DIRS[e.dir];
    const pos=mx?e.x:e.y,dirS=mx||my;
    const nextC=dirS>0?Math.floor(pos+EPS)+1:Math.ceil(pos-EPS)-1;
    const rem=Math.abs(nextC-pos);
    if(rem<=dist+EPS){if(mx){e.x=nextC;e.y=Math.round(e.y)}else{e.y=nextC;e.x=Math.round(e.x)}dist-=rem;wrap(G,e);if(e.onSquare)e.onSquare(e)}
    else{if(mx)e.x+=mx*dist;else e.y+=my*dist;dist=0}
  }
}

/* ---------- Glowbug ---------- */
// a swipe is remembered for a little while, so you can swipe just before a turn
function steer(G,d){if(G.player&&d>=0&&d<4){G.player.next=d;G.player.nextT=1.1}}
function movePlayer(G,dt){
  const p=G.player,M=G.M,S=speedOf(G);
  if(p.next>=0&&p.next!==p.dir){p.nextT-=dt;if(p.nextT<=0)p.next=-1}
  // reverse at once
  if(p.next>=0&&p.next===OPP[p.dir]&&p.moving){p.dir=p.next;p.face=p.dir;
    // reversing in the middle of a corner: finish the corner first so Glowbug stays on the path
    if(DIRS[p.dir][0])p.y=Math.round(p.y);else p.x=Math.round(p.x)}
  // turning near a corner: within a third of a square of the centre, cut the corner
  // (travel() then pulls the old axis onto the centre line as Glowbug moves on)
  if(p.next>=0&&p.next!==p.dir&&p.next!==OPP[p.dir]&&!atCentre(p)){
    const cx=Math.round(p.x),cy=Math.round(p.y),off=Math.abs(p.x-cx)+Math.abs(p.y-cy);
    if(off<.36&&openFrom(G,cx,cy,p.next)>=0){p.dir=p.next;p.face=p.dir;p.moving=true}
  }
  if(!p.moving&&p.next>=0&&atCentre(p)&&openFrom(G,p.x,p.y,p.next)>=0){p.dir=p.next;p.moving=true}
  const web=G.webs.find(wb=>wb.i===M.idx(p.x,p.y));
  p.web=web?1:0;
  const spd=S.p*(web?.5:1)*(G.glow>0?1.06:1);
  p.onSquare=e=>eatAt(G,M.idx(e.x,e.y));
  travel(G,p,spd*dt,e=>{
    if(e.next>=0&&openFrom(G,e.x,e.y,e.next)>=0){e.face=e.next;return e.next}
    if(openFrom(G,e.x,e.y,e.dir)>=0)return e.dir;
    return-1;
  });
  if(p.moving)p.face=p.dir;
  // eat when passing the middle of a square (also catches the start square)
  eatAt(G,M.idx(p.x,p.y));
}
function eatAt(G,i){
  const s=G.sparks[i];if(!s)return;
  const p=G.player;if(Math.abs(p.x-Math.round(p.x))>.45||Math.abs(p.y-Math.round(p.y))>.45)return;
  G.sparks[i]=0;G.left--;G.sparksEaten++;G.levelEaten++;
  if(s===1){add(G,10);G.ev.push({t:'spark',n:G.levelEaten})}
  else{add(G,50);startGlow(G);G.ev.push({t:'moon'})}
  // treats appear twice a level
  const at=[Math.round(G.total*.3),Math.round(G.total*.7)];
  if(G.mode!=='lesson'&&G.treatsShown<2&&G.levelEaten>=at[G.treatsShown]){
    G.treatsShown++;const tr=G.mode==='blitz'&&G.treatsShown===2?{id:'hourglass',name:'Hourglass',pts:0,secs:8}:treatFor(G.level);
    G.treat=Object.assign({x:G.M.start.x,y:G.M.start.y,life:9.5},tr);G.ev.push({t:'treatShow',id:tr.id});
  }
  if(G.left<=0)levelClear(G);
}
function add(G,pts){
  const before=G.score;G.score+=pts;
  if(G.mode==='blitz'||G.mode==='lesson')return;
  const ex=DIFF[G.diff].extra;
  while(G.extraGiven<ex.length&&G.score>=ex[G.extraGiven]){G.extraGiven++;if(G.lives<6){G.lives++;G.ev.push({t:'extra'})}}
  void before;
}
function startGlow(G){
  G.glow=glowTime(G);G.chain=0;G.glowCaught=0;
  for(const c of G.critters){if(c.state==='roam'||c.state==='leave'){c.scared=true;if(c.state==='roam'&&c.leap<0)c.dir=OPP[c.dir];c.leap=-1;c.crouch=0;c.hunt=0}}
}
function levelClear(G){
  G.phase='clear';G.phaseT=2.2;G.cleared++;if(G.levelDeaths===0)G.perfects=(G.perfects||0)+1;
  const bonus=G.mode==='lesson'?0:(G.levelDeaths===0?1000:0)+(G.mode==='blitz'?0:0);
  if(bonus)add(G,bonus);
  if(G.mode==='blitz'){G.time+=15}
  G.ev.push({t:'clear',perfect:G.levelDeaths===0,bonus});
}

/* ---------- critters ---------- */
function updateCritters(G,dt){
  const M=G.M,p=G.player,S=speedOf(G),D=DIFF[G.diff];
  const pi=M.idx(p.x,p.y);
  if(G.pmapAt!==pi){G.pmapAt=pi;Object.defineProperty(G,'pmap',{value:M.bfs(pi),writable:true,configurable:true,enumerable:false})}
  else if(!G.pmap)Object.defineProperty(G,'pmap',{value:M.bfs(pi),writable:true,configurable:true,enumerable:false});
  const pmap=G.pmap;
  // rest / chase waves pause while Glowbug glows
  if(G.glow<=0){G.waveT-=dt;if(G.waveT<=0){G.wave++;G.waveT=wavesFor(G)[Math.min(G.wave,5)];G.resting=G.wave%2===0;
    for(const c of G.critters)if(c.state==='roam'&&c.leap<0&&c.kind!=='owl')c.turn=true}}
  const R=G.rnd||(G.rnd=MZ.rng(G.seed+':'+G.level+':'+G.deaths));
  for(const c of G.critters){
    c.bob+=dt;c.flash=Math.max(0,c.flash-dt);
    if(c.state==='gone'){c.wait-=dt;if(c.wait<=0){const ns=M.nest[1]||M.aboveDoor;c.x=ns.x;c.y=ns.y;c.state='nest';c.wait=1;c.scared=false}continue}
    if(c.state==='nest'){
      c.wait-=dt;
      // little hops inside the nest
      if(c.wait<=0||(G.mode!=='lesson'&&c.n>1&&G.levelEaten>=[0,0,22,55][c.n]))c.state='leave';
      continue;
    }
    if(c.state==='leave'){
      const door=M.door,sp=2.6*dt;
      if(Math.abs(c.x-door.x)>EPS){const dx=door.x-c.x;c.x+=Math.sign(dx)*Math.min(Math.abs(dx),sp)}
      else{c.y-=sp;if(c.y<=M.aboveDoor.y){c.y=M.aboveDoor.y;c.x=M.aboveDoor.x;c.state='roam';c.dir=R()<.5?1:3;
        if(openFrom(G,c.x,c.y,c.dir)<0)c.dir=OPP[c.dir]}}
      continue;
    }
    // roaming the maze
    if(c.turn&&!c.scared){c.turn=false;c.dir=OPP[c.dir]}
    c.cool=Math.max(0,c.cool-dt);
    let mult=KINDS[c.kind].speed;
    if(c.scared)mult=.55;
    else if(c.kind==='frog'){
      if(c.crouch>0){c.crouch-=dt;if(c.crouch<=0){c.crouch=0;c.leap=c.leapDir;c.dir=c.leapDir;G.ev.push({t:'leap'})}else continue}
      if(c.leap>=0)mult=2.05;
    }
    else if(c.kind==='owl'&&c.hunt>0){mult=1.06;c.hunt-=dt;if(c.hunt<=0||pmap[M.idx(c.x,c.y)]>12){c.hunt=0;c.cool=3}}
    if(c.kind==='spider'&&!c.scared&&G.left<=Math.max(12,G.total*.08))mult*=1.08; // spider hurries when few sparks are left
    if(M.tunnel(c.x,c.y))mult=Math.min(mult,.5);
    // spider spins a web now and then where it walks (not right next to Glowbug)
    if(c.kind==='spider'&&!c.scared&&G.mode!=='lesson'){c.webT-=dt;if(c.webT<=0&&atCentreish(c)){const i=M.idx(c.x,c.y);
      if(!G.webs.some(w=>w.i===i)&&i!==M.idx(M.start.x,M.start.y)&&dist(G,c,p)>3){G.webs.push({i,life:G.diff==='easy'?8:11});if(G.webs.length>(G.diff==='hard'?4:3))G.webs.shift();G.ev.push({t:'web'})}
      c.webT=(G.diff==='hard'?5:G.diff==='easy'?10:7)+R()*3}}
    const spd=S.c*mult;
    travel(G,c,spd*dt,e=>decide(G,e,pmap,R,D));
  }
}
const atCentreish=c=>Math.abs(c.x-Math.round(c.x))<.15&&Math.abs(c.y-Math.round(c.y))<.15;
function dist(G,a,b){const {w,h}=G.M;let dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);dx=Math.min(dx,w-dx);dy=Math.min(dy,h-dy);return Math.hypot(dx,dy)}
// line of sight along a straight path, up to n squares
function sees(G,c,n){
  const M=G.M,p=G.player,px=Math.round(p.x),py=Math.round(p.y);
  for(let d=0;d<4;d++){let x=Math.round(c.x),y=Math.round(c.y);
    for(let k=1;k<=n;k++){const j=openFrom(G,x,y,d);if(j<0)break;x=j%M.w;y=(j/M.w)|0;if(x===px&&y===py)return{d,k}}}
  return null;
}
function decide(G,c,pmap,R,D){
  const M=G.M,i=M.idx(c.x,c.y),p=G.player;
  let opts=M.nb[i].filter(([d])=>d!==OPP[c.dir]);
  if(!opts.length)opts=M.nb[i];
  if(!opts.length)return-1;
  // frog: keep leaping straight until a hedge stops it or it has gone far enough
  if(c.kind==='frog'&&c.leap>=0&&!c.scared){
    c.leapLeft--;
    if(c.leapLeft>0&&opts.some(([d])=>d===c.leap))return c.leap;
    c.leap=-1;c.cool=2.2;
  }
  if(c.scared){
    // run away: the way that is furthest from Glowbug (with a little panic)
    if(R()<.25)return R.pick(opts)[0];
    let best=opts[0],bd=-1;for(const o of opts){const v=pmap[o[1]];if(v>bd){bd=v;best=o}}return best[0];
  }
  const smart=R()<D.smart;
  const towardMap=map=>{let best=opts[0],bd=1e9;for(const o of opts){const v=map[o[1]];if(v>=0&&v<bd){bd=v;best=o}}return best[0]};
  const toward=(tx,ty)=>{let best=opts[0],bd=1e9;for(const o of opts){const x=o[1]%M.w,y=(o[1]/M.w)|0;const v=Math.hypot(x-tx,y-ty);if(v<bd){bd=v;best=o}}return best[0]};
  // owl: guard its corner; swoop when Glowbug comes close
  if(c.kind==='owl'){
    if(c.hunt<=0&&c.cool<=0&&pmap[i]>=0&&pmap[i]<=(G.diff==='hard'?8:G.diff==='easy'?5:7)){c.hunt=G.diff==='easy'?4:6;c.flash=.6;G.ev.push({t:'hoot'})}
    if(c.hunt>0)return smart?towardMap(pmap):toward(p.x,p.y);
    // circle the home corner: go home, then wander nearby
    const hm=M.homeMaps[c.n%4];if(hm[i]<=2&&R()<.5)return R.pick(opts)[0];
    return towardMap(hm);
  }
  if(G.resting)return towardMap(M.homeMaps[c.n%4]);
  if(c.kind==='spider')return smart?towardMap(pmap):toward(p.x,p.y);
  if(c.kind==='bat'){
    if(R()<.12)return R.pick(opts)[0];
    const [dx,dy]=DIRS[p.face];let tx=Math.round(p.x)+dx*4,ty=Math.round(p.y)+dy*4;
    // close by, the bat goes straight for Glowbug
    if(dist(G,c,p)<3)return towardMap(pmap);
    return toward(tx,ty);
  }
  if(c.kind==='frog'){
    if(c.cool<=0){const s=sees(G,c,G.diff==='easy'?6:9);if(s){c.crouch=G.diff==='easy'?.55:G.diff==='hard'?.3:.4;c.leapDir=s.d;c.leapLeft=s.k+2;c.dir=s.d;return-1}}
    // otherwise hop about, drifting towards Glowbug now and then
    if(R()<.35)return towardMap(pmap);
    const straight=opts.find(([d])=>d===c.dir);if(straight&&R()<.5)return c.dir;
    return R.pick(opts)[0];
  }
  return R.pick(opts)[0];
}

/* ---------- catching and getting caught ---------- */
function collide(G){
  const p=G.player;
  for(const c of G.critters){
    if(c.state!=='roam'&&c.state!=='leave')continue;
    if(dist(G,c,p)>.62)continue;
    if(c.scared){
      const pts=CATCH[Math.min(3,G.chain)];G.chain++;G.glowCaught++;G.catches++;G.bestChain=Math.max(G.bestChain,G.chain);add(G,pts);
      c.state='gone';c.wait=3;c.scared=false;c.leap=-1;c.crouch=0;c.hunt=0;
      G.ev.push({t:'catch',kind:c.kind,pts,x:c.x,y:c.y,n:G.chain});
      if(G.glowCaught===G.critters.length&&G.critters.length===4){add(G,2000);G.sweeps++;G.ev.push({t:'sweep',pts:2000})}
      G.hitStop=.35;
    }else if(G.mode!=='lesson'||G.lesson!=='move'){
      G.phase='dying';G.phaseT=1.6;G.deaths++;G.levelDeaths++;G.killer=c.kind;G.ev.push({t:'die',kind:c.kind});return;
    }
  }
}

/* ---------- one step of time ---------- */
function update(G,dt){
  if(G.over)return;
  G.clock+=dt;
  if(G.hitStop>0){G.hitStop-=dt;return} // a short freeze when you catch a critter
  if(G.phase==='ready'){G.phaseT-=dt;if(G.phaseT<=0){G.phase='play';G.ev.push({t:'go'})}return}
  if(G.phase==='dying'){G.phaseT-=dt;if(G.phaseT<=0)afterDeath(G);return}
  if(G.phase==='clear'){G.phaseT-=dt;if(G.phaseT<=0){if(G.mode==='lesson'){G.over=true;G.result='done';G.ev.push({t:'lessonDone'});return}G.level++;G.rnd=null;startLevel(G)}return}
  G.levelClock+=dt;
  if(G.mode==='blitz'){G.time-=dt;if(G.time<=0){G.time=0;G.over=true;G.result='time';G.ev.push({t:'timeUp'});return}}
  if(G.glow>0){G.glow-=dt;if(G.glow<=0){G.glow=0;for(const c of G.critters)c.scared=false;G.ev.push({t:'glowEnd'})}}
  for(const wb of G.webs)wb.life-=dt;G.webs=G.webs.filter(wb=>wb.life>0);
  // walking through a web breaks it
  const pi=G.M.idx(G.player.x,G.player.y);
  if(G.treat){G.treat.life-=dt;if(G.treat.life<=0)G.treat=null;else if(dist(G,G.player,G.treat)<.6){const tr=G.treat;G.treat=null;G.treatsEaten++;
    if(tr.secs){G.time+=tr.secs;G.ev.push({t:'treat',id:tr.id,pts:0,secs:tr.secs,x:tr.x,y:tr.y})}else{add(G,tr.pts);G.ev.push({t:'treat',id:tr.id,pts:tr.pts,x:tr.x,y:tr.y})}}}
  movePlayer(G,dt);
  if(G.phase!=='play')return;
  const pi2=G.M.idx(G.player.x,G.player.y);
  if(pi2!==pi){const k=G.webs.findIndex(wb=>wb.i===pi);if(k>=0){G.webs.splice(k,1);G.ev.push({t:'webBreak'})}}
  collide(G);if(G.phase!=='play')return;
  updateCritters(G,dt);
  collide(G);
}
function afterDeath(G){
  if(G.mode==='blitz'){G.time=Math.max(0,G.time-10);G.ev.push({t:'timeLoss',secs:10});if(G.time<=0){G.over=true;G.result='time';G.ev.push({t:'timeUp'});return}}
  else if(G.mode!=='lesson'){G.lives--;if(G.lives<=0){G.over=true;G.result='over';G.ev.push({t:'gameOver'});return}}
  G.rnd=null;resetActors(G);G.phase='ready';G.phaseT=1.5;
}

/* ---------- saving a game in progress ---------- */
function snapshot(G){return JSON.stringify(G,(k,v)=>k==='ev'||k==='rnd'||k==='onSquare'||k==='pmapAt'?undefined:v)}
function restore(s){
  const G=typeof s==='string'?JSON.parse(s):s;if(!G||G.v!==1||!G.mode)return null;
  try{G.ev=[];const M=mazeFor(G);Object.defineProperty(G,'M',{value:M,writable:true,configurable:true,enumerable:false});
    if(!Array.isArray(G.sparks)||G.sparks.length!==M.w*M.h)return null;G.restored=true;G.pmapAt=-1;
    if(G.phase==='dying'||G.phase==='clear'){/* finish what was happening */}else{G.phase='ready';G.phaseT=1.6}
    return G}catch(e){return null}
}

const API={create,update,steer,snapshot,restore,DIFF,MODES,KINDS,ORDER,TREATS,CATCH,BLITZ_TIME,speedOf,glowTime,dist,OPP};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.GB=API;
})(typeof self!=='undefined'?self:this);
