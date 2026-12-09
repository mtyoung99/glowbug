/* A simple robot player used by the tests: heads for the nearest food, keeps away from critters. */
(function(root){
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]];
function bot(G,cautious){
  const M=G.M,p=G.player,w=M.w;
  // plan only near the middle of a square (like a person deciding at a junction)
  if(Math.abs(p.x-Math.round(p.x))+Math.abs(p.y-Math.round(p.y))>.3&&p.moving)return -1;
  const pi=M.idx(p.x,p.y);
  // danger: squares close to a critter that is not scared
  const danger=new Float32Array(w*M.h);
  for(const c of G.critters){if(c.state!=='roam'||c.scared)continue;const cm=M.bfs(M.idx(c.x,c.y));for(let i=0;i<cm.length;i++)if(cm[i]>=0&&cm[i]<(cautious?5:3))danger[i]+=(6-cm[i])*40}
  // cheapest path to food (scared critters count as food)
  const food=new Set();G.sparks.forEach((s,i)=>{if(s)food.add(i)});
  if(G.glow>1.5)for(const c of G.critters)if(c.scared&&c.state==='roam')food.add(M.idx(c.x,c.y));
  if(G.treat)food.add(M.idx(G.treat.x,G.treat.y));
  const N=w*M.h,cost=new Float32Array(N).fill(1e9),first=new Int8Array(N).fill(-1),done=new Uint8Array(N);
  cost[pi]=0;
  for(let it=0;it<N;it++){let b=-1,bc=1e9;for(let i=0;i<N;i++)if(!done[i]&&cost[i]<bc){bc=cost[i];b=i}if(b<0)break;done[b]=1;
    if(food.has(b)&&b!==pi){if(first[b]>=0)G.__d=first[b];return first[b]}
    for(const [d,j] of M.nb[b]){const c=bc+1+danger[j];if(c<cost[j]){cost[j]=c;first[j]=b===pi?d:first[b]}}}
  return -1;
}
if(typeof module!=='undefined'&&module.exports)module.exports=bot;else root.gbBot=bot;
})(typeof self!=='undefined'?self:this);
