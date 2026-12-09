/* Mazes: a seeded random generator, the fixed Classic mazes, parsing and checks.
   Plain JS with no DOM, so the tests can run it in node.
   Map letters: # hedge, . spark, o moon drop, space open path, = nest door, n inside the nest, P Glowbug's start.
   An open square on the edge of the map wraps round to the other side (a tunnel). */
(function(root){
'use strict';

/* ---------- seeded random numbers (same seed, same maze on every phone) ---------- */
function hashStr(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
function rng(seed){
  let a=typeof seed==='number'?seed>>>0:hashStr(String(seed))();
  const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  f.int=n=>Math.floor(f()*n);
  f.pick=arr=>arr[Math.floor(f()*arr.length)];
  f.shuffle=arr=>{for(let i=arr.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr};
  return f;
}

/* ---------- maze generator ----------
   Paths run on a lattice: squares at odd columns/rows are junction cells, the squares between two cells
   are the links. The left half is made and mirrored, so every maze is symmetric like a formal garden.
   W=19 gives 9 cell columns (cx 0..8, centre 4), H=23 gives 11 cell rows (cy 0..10). */
let W=15,H=27; // default size: tall and narrow to suit a phone held upright
function generate(seed,opt={}){
  const R=rng(seed);
  const w=opt.w||W,h=opt.h||H,CW=(w-1)/2,CH=(h-1)/2,C=(CW-1)/2,mid=(w-1)/2; // C = centre cell column
  const nestCy=opt.nestCy!=null?opt.nestCy:Math.floor(CH/2)-1;  // cell row of the nest's inside
  const removeP=opt.holes!=null?opt.holes:.12;             // chance a cell becomes a solid hedge block
  const loops=opt.loops!=null?opt.loops:.10;               // extra links for more ways round
  const tunnels=opt.tunnels||'side';                       // 'side', 'top' (top-bottom wrap), 'both', 'none'
  const startCy=Math.min(CH-2,nestCy+3);
  for(let attempt=0;attempt<300;attempt++){
    const cell=[];for(let y=0;y<CH;y++){cell.push([]);for(let x=0;x<CW;x++)cell[y].push(true)}
    const fixed=new Set(),key=(x,y)=>x+','+y;
    // the nest takes cells (C-1..C+1, nestCy); a ring of path around it
    for(let x=C-1;x<=C+1;x++)cell[nestCy][x]=false;
    const ring=[];for(let x=C-2;x<=C+2;x++){ring.push([x,nestCy-1],[x,nestCy+1])}ring.push([C-2,nestCy],[C+2,nestCy]);
    ring.forEach(([x,y])=>fixed.add(key(x,y)));
    for(let x=C-1;x<=C+1;x++)fixed.add(key(x,startCy));
    // solid blocks: only in the left half (then mirrored), never on the ring or start
    for(let y=0;y<CH;y++)for(let x=0;x<=C;x++){if(!cell[y][x]||fixed.has(key(x,y)))continue;if(R()<removeP)cell[y][x]=cell[y][CW-1-x]=false}
    // links: hl[y][x] joins (x,y)-(x+1,y); vl[y][x] joins (x,y)-(x,y+1)
    const hl=[],vl=[];for(let y=0;y<CH;y++){hl.push(new Array(CW-1).fill(false));vl.push(new Array(CW).fill(false))}
    const setH=(x,y,on)=>{hl[y][x]=on;hl[y][CW-2-x]=on},setV=(x,y,on)=>{vl[y][x]=on;vl[y][CW-1-x]=on};
    for(let x=C-2;x<C+2;x++){setH(x,nestCy-1,true);setH(x,nestCy+1,true)}
    setV(C-2,nestCy-1,true);setV(C-2,nestCy,true);
    setH(C-1,startCy,true);
    // spanning tree over the half (x<=C) with union-find
    const id=(x,y)=>y*CW+x,par=new Int32Array(CW*CH).map((_,i)=>i);
    const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};
    const join=(a,b)=>{a=find(a);b=find(b);if(a===b)return false;par[a]=b;return true};
    for(let y=0;y<CH;y++)for(let x=0;x<C;x++)if(hl[y][x])join(id(x,y),id(x+1,y));
    for(let y=0;y<CH-1;y++)for(let x=0;x<=C;x++)if(vl[y][x])join(id(x,y),id(x,y+1));
    const edges=[];
    for(let y=0;y<CH;y++)for(let x=0;x<=C;x++){if(!cell[y][x])continue;
      if(x<C&&cell[y][x+1]&&!hl[y][x])edges.push(['h',x,y]);
      if(y<CH-1&&cell[y+1][x]&&!vl[y][x])edges.push(['v',x,y])}
    R.shuffle(edges);
    for(const [t,x,y] of edges){if(t==='h'){if(join(id(x,y),id(x+1,y)))setH(x,y,true)}else{if(join(id(x,y),id(x,y+1)))setV(x,y,true)}}
    // the half must be one piece
    const roots=new Set();for(let y=0;y<CH;y++)for(let x=0;x<=C;x++)if(cell[y][x])roots.add(find(id(x,y)));
    if(roots.size!==1)continue;
    // degree of a cell, across the whole mirrored maze
    const deg=(x,y)=>{let d=0;if(x>0&&hl[y][x-1])d++;if(x<CW-1&&hl[y][x])d++;if(y>0&&vl[y-1][x])d++;if(y<CH-1&&vl[y][x])d++;return d};
    // no dead ends: give every cell with one link another link, preferring other dead ends
    for(let pass=0;pass<3;pass++){
      for(let y=0;y<CH;y++)for(let x=0;x<=C;x++){
        if(!cell[y][x]||deg(x,y)>=2)continue;
        const opts=[];
        if(x>0&&cell[y][x-1]&&!hl[y][x-1])opts.push(['h',x-1,y,deg(x-1,y)]);
        if(x<C&&cell[y][x+1]&&!hl[y][x])opts.push(['h',x,y,deg(x+1,y)]);
        if(y>0&&cell[y-1][x]&&!vl[y-1][x])opts.push(['v',x,y-1,deg(x,y-1)]);
        if(y<CH-1&&cell[y+1][x]&&!vl[y][x])opts.push(['v',x,y,deg(x,y+1)]);
        if(!opts.length)continue;
        R.shuffle(opts);opts.sort((a,b)=>(a[3]===1?0:1)-(b[3]===1?0:1));
        const [t,ex,ey]=opts[0];if(t==='h')setH(ex,ey,true);else setV(ex,ey,true);
      }
    }
    let ok=true;for(let y=0;y<CH;y++)for(let x=0;x<CW;x++)if(cell[y][x]&&deg(x,y)<2)ok=false;
    if(!ok)continue;
    // a few extra loops
    for(const [t,x,y] of edges){if(R()>=loops)continue;if(t==='h'){if(!hl[y][x])setH(x,y,true)}else if(!vl[y][x])setV(x,y,true)}
    // draw the tile map
    const g=[];for(let y=0;y<h;y++)g.push(new Array(w).fill('#'));
    for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){if(!cell[y][x])continue;const tx=2*x+1,ty=2*y+1;g[ty][tx]='.';
      if(x<CW-1&&hl[y][x])g[ty][tx+1]='.';if(y<CH-1&&vl[y][x])g[ty+1][tx]='.'}
    // nest box: gate above the middle, three squares inside
    const ny=2*nestCy+1;g[ny-1][mid]='=';g[ny][mid-1]=g[ny][mid]=g[ny][mid+1]='n';
    // the ring and the square above the gate have no sparks
    for(let y=ny-2;y<=ny+2;y++)for(let x=mid-4;x<=mid+4;x++)if(g[y][x]==='.')g[y][x]=' ';
    // tunnels
    if(tunnels==='side'||tunnels==='both'){
      const cand=[];for(let y=1;y<CH-1;y++){if(Math.abs(y-nestCy)<=1||y===startCy)continue;if(cell[y][0])cand.push(y)}
      R.shuffle(cand);const n=Math.min(cand.length,opt.tunnelCount||1+(R()<.4?1:0));
      for(let i=0;i<n;i++){const ty=2*cand[i]+1;g[ty][0]=' ';g[ty][w-1]=' '}
    }
    if((tunnels==='top'||tunnels==='both')&&cell[0][C]&&cell[CH-1][C]){g[0][mid]=' ';g[h-1][mid]=' '}
    // Glowbug starts in the middle of the start row
    g[2*startCy+1][mid]='P';
    // moon drops: the cell nearest each corner
    for(const [cx,cy] of [[0,0],[CW-1,0],[0,CH-1],[CW-1,CH-1]]){let best=null,bd=1e9;
      for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){if(!cell[y][x])continue;const d=Math.abs(x-cx)+Math.abs(y-cy)*1.1;if(d<bd){bd=d;best=[x,y]}}
      if(best&&g[2*best[1]+1][2*best[0]+1]==='.')g[2*best[1]+1][2*best[0]+1]='o'}
    const rows=g.map(r=>r.join(''));
    if(check(rows).length)continue;
    return rows;
  }
  throw new Error('maze generator gave up for seed '+seed);
}

/* ---------- reading a map ---------- */
const WALL=0,PATH=1,DOOR=2,NEST=3;
function parse(rows,name){
  const h=rows.length,w=rows[0].length,t=new Uint8Array(w*h),sparks=[],moons=[];let start=null,door=null;const nest=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=rows[y][x]||'#',i=y*w+x;
    if(c==='#')t[i]=WALL;else if(c==='=')t[i]=DOOR,door={x,y};else if(c==='n')t[i]=NEST,nest.push({x,y});else{t[i]=PATH;
      if(c==='.')sparks.push(i);else if(c==='o')moons.push(i);else if(c==='P')start={x,y}}}
  const m={name:name||'',rows,w,h,t,sparks,moons,start,door,nest};
  m.open=(x,y)=>{x=(x%w+w)%w;y=(y%h+h)%h;return t[y*w+x]===PATH};
  m.at=(x,y)=>{x=(x%w+w)%w;y=(y%h+h)%h;return t[y*w+x]};
  m.wrapX=[];m.wrapY=[];
  for(let y=0;y<h;y++)if(t[y*w]===PATH&&t[y*w+w-1]===PATH)m.wrapX.push(y);
  for(let x=0;x<w;x++)if(t[x]===PATH&&t[(h-1)*w+x]===PATH)m.wrapY.push(x);
  // home corners for the critters: open squares nearest each corner
  const near=(cx,cy)=>{let best=null,bd=1e9;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(t[y*w+x]===PATH){const d=Math.hypot(x-cx,y-cy);if(d<bd){bd=d;best={x,y}}}return best};
  m.homes=[near(w-1,0),near(0,0),near(w-1,h-1),near(0,h-1)];
  m.aboveDoor=door?{x:door.x,y:door.y-1}:start;
  return m;
}
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]]; // up right down left

/* every path square has at least two ways out, everything is reachable, mirror symmetry */
function check(rows){
  const errs=[],m=parse(rows);const {w,h,t}=m;
  if(!m.start)errs.push('no start');if(!m.door)errs.push('no door');
  rows.forEach((r,y)=>{if(r.length!==w)errs.push('row '+y+' length '+r.length)});
  const isOpen=(x,y)=>{if(x<0||x>=w){return m.wrapX.includes(y)?PATH:WALL}if(y<0||y>=h){return m.wrapY.includes(x)?PATH:WALL}return t[y*w+x]};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(t[y*w+x]!==PATH)continue;let n=0;
    for(const [dx,dy] of DIRS){const k=isOpen(x+dx,y+dy);if(k===PATH||k===DOOR)n++}
    if(n<2)errs.push('dead end '+x+','+y);
    const onEdge=x===0||y===0||x===w-1||y===h-1;if(onEdge&&!(m.wrapX.includes(y)||m.wrapY.includes(x)))errs.push('open edge without a partner '+x+','+y);
  }
  if(m.start){const seen=new Uint8Array(w*h),q=[m.start.y*w+m.start.x];seen[q[0]]=1;
    while(q.length){const i=q.pop(),x=i%w,y=(i/w)|0;for(const [dx,dy] of DIRS){const nx=(x+dx+w)%w,ny=(y+dy+h)%h;if(Math.abs(nx-x)>1&&!m.wrapX.includes(y))continue;if(Math.abs(ny-y)>1&&!m.wrapY.includes(x))continue;const j=ny*w+nx;if(!seen[j]&&t[j]===PATH){seen[j]=1;q.push(j)}}}
    for(let i=0;i<w*h;i++)if(t[i]===PATH&&!seen[i])errs.push('unreachable '+(i%w)+','+((i/w)|0));
    if(m.door&&!seen[(m.door.y-1)*w+m.door.x])errs.push('door blocked');
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=rows[y][x]==='#',b=rows[y][w-1-x]==='#';if(a!==b){errs.push('not symmetric at '+x+','+y);break}}
  if(m.sparks.length<60)errs.push('too few sparks '+m.sparks.length);
  return errs;
}

/* ---------- the Classic mazes: made by the generator once and frozen here, so they never change ----------
   Each has its own name and colour scheme (see draw.js). */
const CLASSIC=[
  {id:'garden',name:'Moon Garden',seed:'garden-7',opt:{holes:.08,loops:.10,tunnels:'side'}},
  {id:'pond',name:'Lily Pond',seed:'pond-3',opt:{holes:.18,loops:.14,tunnels:'side',tunnelCount:2}},
  {id:'woods',name:'Whisper Woods',seed:'woods-11',opt:{holes:.10,loops:.06,tunnels:'top'}},
  {id:'orchard',name:'Old Orchard',seed:'orchard-5',opt:{holes:.22,loops:.16,tunnels:'both'}},
  {id:'cavern',name:'Glow Cavern',seed:'cavern-2',opt:{holes:.06,loops:.04,tunnels:'side',nestCy:4}},
  {id:'meadow',name:'Starry Meadow',seed:'meadow-9',opt:{holes:.14,loops:.20,tunnels:'both',nestCy:7}}
];
// FROZEN maps are filled in below by tools/freeze.js; if a map is missing the generator makes it from its seed.
const FROZEN={
  garden:["###############","#o..#.....#..o#","#.#.#.#.#.#.#.#","#.............#","#.#####.#####.#","#.#.........#.#","#.#.#.###.#.#.#","#.....###.....#","#.#.#######.#.#","#.#         #.#","#.# ###=### #.#","#.# ##nnn## #.#","#.# ####### #.#","#..         ..#","###.#######.###","#.............#","#.#.###.###.#.#","#...#..P..#...#","#.###.#.#.###.#","#...#.....#...#","###.###.###.###","#...###.###...#","#.#####.#####.#"," .###.....###. ","#.###.###.###.#","#o....###....o#","###############"],
  pond:["###############","#o...........o#","#.#.#######.#.#","#...#######...#","#.###########.#","#.#.........#.#","#.#.#.#.#.#.#.#","#.#.#.....#.#.#","#.#.###.###.#.#","#..         ..#","#.# ###=### #.#","#.. ##nnn## ..#","### ####### ###","###         ###","#####.###.#####"," ...#.###.#... ","#.#.#.###.#.#.#","#......P......#","#.#####.#####.#"," ............. ","###.#.###.#.###","###.........###","###.###.###.###","#...###.###...#","#.#.###.###.#.#","#o...........o#","###############"],
  woods:["####### #######","#o...........o#","#.#.#.###.#.#.#","#.#.#.....#.#.#","#.#.#.#.#.#.#.#","#.#...#.#...#.#","#.#.###.###.#.#","#.....#.#.....#","#####.#.#.#####","#..         ..#","#.# ###=### #.#","#.# ##nnn## #.#","#.# ####### #.#","#..         ..#","#.#.#.###.#.#.#","#...#.....#...#","###.###.###.###","###.#..P..#.###","###.#.#.#.#.###","#.............#","#.###.###.###.#","#.###.....###.#","#.###.###.###.#","#.............#","#.###.###.###.#","#o...........o#","####### #######"],
  orchard:["####### #######","#o..#.....#..o#","#.#.#.#.#.#.#.#"," ............. ","#.###.###.###.#","#...#.###.#...#","#.#.#.###.#.#.#","#.#.#.....#.#.#","#.#.#.#.#.#.#.#","#.#         #.#","#.# ###=### #.#","#.. ##nnn## ..#","#.# ####### #.#","#..         ..#","#######.#######","###...#.#...###","###.#.#.#.#.###","#......P......#","#.###.#.#.###.#","#.............#","#.#.#######.#.#","#...#######...#","###.#######.###","###.........###","###.#.#.#.#.###","###o.......o###","####### #######"],
  cavern:["###############","#o...........o#","#.#####.#####.#","#.............#","#.#.#######.#.#","#.#.........#.#","#.#.###.###.#.#","#.#         #.#","#.# ###=### #.#","#.# ##nnn## #.#","#.# ####### #.#","#.#         #.#","#.###.###.###.#","#.............#","#.#####.#####.#","#......P......#","#######.#######","###...#.#...###","###.#.#.#.#.###","#...#.#.#.#...#","#.###.#.#.###.#","#.............#","#.#.###.###.#.#"," .#.#.....#.#. ","#.#.#.#.#.#.#.#","#o...........o#","###############"],
  meadow:["####### #######","#o...........o#","#.#.###.###.#.#","#...###.###...#","#.#.###.###.#.#","#.....#.#.....#","#.###.#.#.###.#","#.###.....###.#","#.###.#.#.###.#","#.............#","#.#.#.#.#.#.#.#","#.#...#.#...#.#","#.###.#.#.###.#","#.#         #.#","#.# ###=### #.#","#.# ##nnn## #.#","#.# ####### #.#","#..         ..#","#.#.#.###.#.#.#"," ...#.....#... ","#.#.#.#.#.#.#.#","#......P......#","#.###.#.#.###.#","#.............#","#.#.#.###.#.#.#","#o...........o#","####### #######"]
};
// END FROZEN
function classicMaze(i){const c=CLASSIC[((i%CLASSIC.length)+CLASSIC.length)%CLASSIC.length];const rows=FROZEN[c.id]||generate(c.seed,c.opt);return Object.assign(parse(rows,c.name),{id:c.id})}

/* Wild mazes: a fresh maze from a seed, with the settings picked by the seed too */
function wildMaze(seed){
  const R=rng('opts:'+seed);
  const opt={holes:.04+R()*.2,loops:.04+R()*.16,tunnels:R.pick(['side','side','top','both','both']),nestCy:R.pick([4,5,5,6,7])};
  const themes=CLASSIC.map(c=>c.id);
  return Object.assign(parse(generate(seed,opt),'Wild maze'),{id:R.pick(themes),wild:true});
}

/* tiny practice mazes for the lessons */
const LESSON={
  move:['###########','#.........#','#.###.###.#','#.#.....#.#','#.#.###.#.#','#....P....#','#.#.###.#.#','#.#.....#.#','#.###.###.#','#.........#','###########'],
  moon:['#############','#o....#....o#','#.###.#.###.#','#.#.......#.#','#.#.##=##.#.#','#...#nnn#...#','#.#.#####.#.#','#.#...P...#.#','#.###.#.###.#','#o....#....o#','#############'],
  tunnel:['#############','#.....#.....#','#.###.#.###.#','#...........#','###.##=##.###','   .#nnn#.   ','###.#####.###','#.....P.....#','#.###.#.###.#','#.....#.....#','#############']
};

const API={rng,hashStr,generate,parse,check,classicMaze,wildMaze,CLASSIC,FROZEN,LESSON,DIRS,WALL,PATH,DOOR,NEST,get W(){return W},get H(){return H}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.MZ=API;
})(typeof self!=='undefined'?self:this);
