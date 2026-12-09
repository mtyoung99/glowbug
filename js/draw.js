/* Painting the game on a canvas: hedges, sparks, Glowbug, the critters, treats and effects.
   The hedges and background are painted once per maze into a hidden canvas, so each frame is
   one picture plus a few small sprites: smooth on phones. */
const DRAW=(()=>{
'use strict';
/* colour schemes: each maze has its own hedge colours; the style changes the whole look */
const MAZEPAL={
  garden: {bg:['#13214a','#070d22'],hedge:'#2f7a4c',edge:'#174a2e',hi:'#4fa56b',leaf:'#3c8f5a'},
  pond:   {bg:['#0f2b40','#04111d'],hedge:'#24808a',edge:'#0f4a52',hi:'#45b1b5',leaf:'#2f969e'},
  woods:  {bg:['#1b2414','#080b06'],hedge:'#56702e',edge:'#2f3f17',hi:'#7d9a45',leaf:'#647f37'},
  orchard:{bg:['#2a1d16','#0e0907'],hedge:'#6f8a32',edge:'#3d4c19',hi:'#98b552',leaf:'#829f3f'},
  cavern: {bg:['#1c1533','#07050f'],hedge:'#5b4c8c',edge:'#2f2652',hi:'#8473c0',leaf:'#6c5ca6'},
  meadow: {bg:['#13203d','#060a17'],hedge:'#2f6f8f',edge:'#163f55',hi:'#56a0c4',leaf:'#3c84a6'}
};
const STYLES={
  night:{name:'Night garden'},
  neon:{name:'Neon'},
  dawn:{name:'Daybreak'},
  bold:{name:'High contrast'}
};
const GLOWS={gold:['#ffe066','#ffb703'],mint:['#9dffb0','#2ee59d'],rose:['#ffb3d1','#ff5fa2'],sky:['#a8e4ff','#3fb6ff']};
const CRIT={spider:'#a368f0',bat:'#5d8cf0',frog:'#53c96c',owl:'#e3a24a'};
const SCARED='#c3cbff';

function palette(style,theme){
  const p=Object.assign({},MAZEPAL[theme]||MAZEPAL.garden);
  if(style==='neon'){return{bg:['#05050c','#000'],hedge:'rgba(0,0,0,0)',edge:p.hi,hi:p.hi,leaf:null,neon:true,spark:'#fff6c9',floor:null}}
  if(style==='dawn'){return{bg:['#fdf3df','#f1dfbf'],hedge:p.hi,edge:p.edge,hi:'#cfe7b0',leaf:p.hedge,spark:'#d9861c',sparkDark:true,dawn:true}}
  if(style==='bold'){return{bg:['#000','#000'],hedge:'#f2f2f2',edge:'#9a9a9a',hi:'#fff',leaf:null,spark:'#ffe14d',bold:true}}
  return Object.assign(p,{spark:'#fff1a8'});
}

function make(canvas){
  let ctx=canvas.getContext('2d');const main=ctx;
  let dpr=1,cw=0,ch=0,ts=16,ox=0,oy=0,mazeKey='',stat=null,sprites={},style='night',glow='gold',darkC=null,lastTheme='';
  const pops=[],parts=[];let shake=0;
  const R={};
  R.setStyle=(s,g)=>{if(s!==style||g!==glow){style=STYLES[s]?s:'night';glow=GLOWS[g]?g:'gold';mazeKey='';sprites={}}};
  R.resize=(w,h)=>{dpr=Math.min(2,window.devicePixelRatio||1);cw=w;ch=h;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';mazeKey='';sprites={}};
  R.geom=()=>({ts,ox,oy});
  function layout(M){const t=Math.min(cw/M.w,ch/M.h);ts=Math.max(4,Math.floor(t*dpr)/dpr);ox=Math.round((cw-ts*M.w)/2*dpr)/dpr;oy=Math.round((ch-ts*M.h)/2*dpr)/dpr}
  const off=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};

  /* ---------- the hedges, painted once ---------- */
  function buildStatic(G){
    const M=G.M,P=palette(style,G.theme);layout(M);
    stat=off(cw*dpr,ch*dpr);const c=stat.getContext('2d');c.scale(dpr,dpr);
    const g=c.createRadialGradient(cw/2,ch*.35,10,cw/2,ch*.5,Math.max(cw,ch)*.8);g.addColorStop(0,P.bg[0]);g.addColorStop(1,P.bg[1]);c.fillStyle=g;c.fillRect(0,0,cw,ch);
    // a few faint stars or dust specks in the background
    if(!P.bold){const r=MZ.rng('stars'+M.rows.join(''));c.fillStyle=P.dawn?'rgba(160,110,40,.15)':'rgba(255,255,255,.35)';for(let i=0;i<70;i++){const x=r()*cw,y=r()*ch,s=r()*1.2+.3;c.globalAlpha=.25+r()*.5;c.beginPath();c.arc(x,y,s,0,7);c.fill()}c.globalAlpha=1}
    const wall=(x,y)=>x>=0&&y>=0&&x<M.w&&y<M.h&&M.t[y*M.w+x]===MZ.WALL;
    const X=x=>ox+(x+.5)*ts,Y=y=>oy+(y+.5)*ts;
    function blob(r,col,dx=0,dy=0){
      c.fillStyle=col;c.beginPath();
      for(let y=0;y<M.h;y++)for(let x=0;x<M.w;x++){if(!wall(x,y))continue;const cx=X(x)+dx,cy=Y(y)+dy;
        c.moveTo(cx+r,cy);c.arc(cx,cy,r,0,Math.PI*2);
        if(wall(x+1,y))c.rect(cx,cy-r,ts,2*r);
        if(wall(x,y+1))c.rect(cx-r,cy,2*r,ts);
        if(wall(x+1,y)&&wall(x,y+1)&&wall(x+1,y+1))c.rect(cx,cy,ts,ts)}
      c.fill();
    }
    if(P.neon){
      // neon: glowing outlines only
      c.save();c.globalAlpha=.25;blob(ts*.46,P.edge);c.restore();
      blob(ts*.38,'#05050c');
      // a thin bright line round each hedge: draw the edge blob then cut the inside out
      const tmp=off(cw*dpr,ch*dpr),t2=tmp.getContext('2d');t2.scale(dpr,dpr);
      const draw2=(r,col)=>{t2.fillStyle=col;t2.beginPath();for(let y=0;y<M.h;y++)for(let x=0;x<M.w;x++){if(!wall(x,y))continue;const cx=X(x),cy=Y(y);t2.moveTo(cx+r,cy);t2.arc(cx,cy,r,0,7);if(wall(x+1,y))t2.rect(cx,cy-r,ts,2*r);if(wall(x,y+1))t2.rect(cx-r,cy,2*r,ts);if(wall(x+1,y)&&wall(x,y+1)&&wall(x+1,y+1))t2.rect(cx,cy,ts,ts)}t2.fill()};
      draw2(ts*.4,P.edge);t2.globalCompositeOperation='destination-out';draw2(ts*.31,'#000');
      c.drawImage(tmp,0,0,cw,ch);
    }else{
      blob(ts*.47,P.edge,0,ts*.06);   // shadow side
      blob(ts*.44,P.hedge);
      if(!P.bold){
        // leafy texture and a soft top light
        c.save();c.globalAlpha=.55;blob(ts*.3,P.hi,-ts*.05,-ts*.07);c.restore();
        c.save();c.globalAlpha=.9;blob(ts*.27,P.hedge,0,ts*.02);c.restore();
        if(P.leaf){const r=MZ.rng('leaf'+M.rows.join(''));c.fillStyle=P.leaf;
          for(let y=0;y<M.h;y++)for(let x=0;x<M.w;x++){if(!wall(x,y))continue;for(let k=0;k<2;k++){const lx=X(x)+(r()-.5)*ts*.55,ly=Y(y)+(r()-.5)*ts*.55;c.globalAlpha=.5+r()*.5;c.beginPath();c.ellipse(lx,ly,ts*.09,ts*.055,r()*3,0,7);c.fill()}}
          c.globalAlpha=1}
      }
    }
    // the nest: dark floor, glowing gate
    if(M.door){
      c.fillStyle=P.dawn?'rgba(90,60,20,.12)':'rgba(0,0,0,.35)';
      for(const n of M.nest){c.fillRect(ox+n.x*ts,oy+n.y*ts,ts,ts)}
      const dx=ox+M.door.x*ts,dy=oy+M.door.y*ts;
      c.fillStyle=P.dawn?P.bg[1]:P.bg[1];c.fillRect(dx-ts*.1,dy,ts*1.2,ts);
      c.fillStyle=P.bold?'#ff4fd8':P.neon?'#ff66cc':'#f2c879';c.globalAlpha=.9;
      const r2=ts*.12;c.beginPath();c.roundRect(dx-ts*.05,dy+ts*.5-r2,ts*1.1,r2*2,r2);c.fill();c.globalAlpha=1;
    }
    mazeKey=M.rows.join('')+style+G.theme;lastTheme=G.theme;
    buildSprites(P);
  }

  /* ---------- small pictures made once per size ---------- */
  function glowSprite(r,inner,outer){const s=off(r*2*dpr,r*2*dpr),c=s.getContext('2d');const g=c.createRadialGradient(r*dpr,r*dpr,0,r*dpr,r*dpr,r*dpr);g.addColorStop(0,inner);g.addColorStop(.35,outer);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,s.width,s.height);return s}
  function hexA(hex,a){const n=parseInt(hex.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
  function buildSprites(P){
    const G2=GLOWS[glow];
    sprites.spark=(()=>{const r=ts*.32,s=off(r*2*dpr,r*2*dpr),c=s.getContext('2d');c.scale(dpr,dpr);
      if(!P.sparkDark&&!P.bold){const g=c.createRadialGradient(r,r,0,r,r,r);g.addColorStop(0,hexA(P.spark,.55));g.addColorStop(1,hexA(P.spark,0));c.fillStyle=g;c.fillRect(0,0,r*2,r*2)}
      c.fillStyle=P.spark;c.beginPath();c.arc(r,r,Math.max(1.6,ts*(P.bold?.13:.1)),0,7);c.fill();return s})();
    sprites.moon=(()=>{const r=ts*.75,s=off(r*2*dpr,r*2*dpr),c=s.getContext('2d');c.scale(dpr,dpr);
      const g=c.createRadialGradient(r,r,0,r,r,r);g.addColorStop(0,'rgba(220,235,255,.9)');g.addColorStop(.35,'rgba(170,200,255,.35)');g.addColorStop(1,'rgba(150,180,255,0)');c.fillStyle=g;c.fillRect(0,0,r*2,r*2);
      const mr=ts*.3;c.fillStyle=P.dawn?'#9fb7e8':'#eef4ff';c.beginPath();c.arc(r,r,mr,0,7);c.fill();
      c.fillStyle=P.dawn?'#7f98cc':'#c9d6f2';c.beginPath();c.arc(r-mr*.3,r-mr*.25,mr*.22,0,7);c.arc(r+mr*.35,r+mr*.2,mr*.15,0,7);c.arc(r+mr*.05,r+mr*.5,mr*.1,0,7);c.fill();return s})();
    sprites.halo=glowSprite(ts*2.2,hexA(G2[0],.55),hexA(G2[1],.18));
    sprites.haloBig=glowSprite(ts*3.4,hexA(G2[0],.6),hexA(G2[1],.25));
    sprites.web=(()=>{const r=ts*.5,s=off(r*2*dpr,r*2*dpr),c=s.getContext('2d');c.scale(dpr,dpr);c.strokeStyle=P.dawn?'rgba(80,80,90,.7)':'rgba(235,235,255,.75)';c.lineWidth=Math.max(.8,ts*.035);
      for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.moveTo(r,r);c.lineTo(r+Math.cos(a)*r*.95,r+Math.sin(a)*r*.95);c.stroke()}
      for(const k of [.3,.55,.8]){c.beginPath();for(let i=0;i<=8;i++){const a=i*Math.PI/4,rr=r*k;const x=r+Math.cos(a)*rr,y=r+Math.sin(a)*rr;if(i===0)c.moveTo(x,y);else{const m=(i-.5)*Math.PI/4;c.quadraticCurveTo(r+Math.cos(m)*rr*.8,r+Math.sin(m)*rr*.8,x,y)}}c.stroke()}return s})();
    sprites.eye=glowSprite(ts*.5,'rgba(255,240,180,.9)','rgba(255,200,80,.25)');
  }

  /* ---------- Glowbug: a firefly seen from above, glowing tail behind ---------- */
  let pang=0;
  function drawHero(G,x,y,t,P){
    const p=G.player,G2=GLOWS[glow],s=ts;
    const target=[-Math.PI/2,0,Math.PI/2,Math.PI][p.face];
    let d=target-pang;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;pang+=d*Math.min(1,.35);
    const dying=G.phase==='dying'?1-G.phaseT/1.6:0;
    ctx.save();ctx.translate(x,y);
    // halo (bigger while glowing)
    const pulse=1+Math.sin(t*6)*.06;
    if(!P.bold&&!G.icon){ctx.globalCompositeOperation=P.dawn?'source-over':'lighter';const hs=G.glow>0?sprites.haloBig:sprites.halo;const hr=(G.glow>0?ts*3.4:ts*2.2)*pulse*(1-dying);ctx.globalAlpha=P.dawn?.35:1;ctx.drawImage(hs,-hr,-hr,hr*2,hr*2);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
    ctx.rotate(pang+dying*10);const k=s*(1-dying*.6);ctx.scale(k/17,k/17); // draw on a 20-unit bug
    const flap=p.moving||G.phase!=='play'?Math.sin(t*38):Math.sin(t*10)*.4;
    // wings
    ctx.fillStyle=P.dawn?'rgba(120,150,190,.55)':'rgba(200,225,255,.55)';
    for(const sd of [-1,1]){ctx.save();ctx.rotate(sd*(.5+flap*.35));ctx.beginPath();ctx.ellipse(sd*6.5,1,6.2,3.4,sd*.25,0,7);ctx.fill();ctx.restore()}
    // glowing tail
    const glowA=G.phase==='dying'?Math.max(0,1-dying*1.4)*(Math.random()<.3?.3:1):1;
    const g=ctx.createRadialGradient(0,5,0,0,5,7);g.addColorStop(0,'#fffbe0');g.addColorStop(.45,G2[0]);g.addColorStop(1,G2[1]);
    ctx.globalAlpha=glowA;ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,5.2,5.2,6.2,0,0,7);ctx.fill();ctx.globalAlpha=1;
    // body and head
    ctx.fillStyle='#3a2d4d';ctx.beginPath();ctx.ellipse(0,-1.5,4.3,4.6,0,0,7);ctx.fill();
    ctx.fillStyle='#e8584a';ctx.beginPath();ctx.ellipse(0,-6.4,3.6,3,0,0,7);ctx.fill(); // red cap
    ctx.fillStyle='#2b2238';ctx.beginPath();ctx.ellipse(0,-8.2,2.8,2.1,0,0,7);ctx.fill();
    // eyes
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-1.7,-8.8,1.25,0,7);ctx.arc(1.7,-8.8,1.25,0,7);ctx.fill();
    ctx.fillStyle='#1b1424';ctx.beginPath();ctx.arc(-1.7,-9.3,.6,0,7);ctx.arc(1.7,-9.3,.6,0,7);ctx.fill();
    // antennae
    ctx.strokeStyle='#2b2238';ctx.lineWidth=1;ctx.lineCap='round';ctx.beginPath();const wob=Math.sin(t*9)*.6;
    ctx.moveTo(-1,-10);ctx.quadraticCurveTo(-2.5,-13,-4+wob,-13.5);ctx.moveTo(1,-10);ctx.quadraticCurveTo(2.5,-13,4-wob,-13.5);ctx.stroke();
    ctx.restore();
  }

  /* ---------- the critters: faces towards you, pupils look where they are going ---------- */
  function drawCritter(G,c,x,y,t,P){
    const s=ts,scared=c.scared,warn=scared&&G.glow<2&&Math.floor(t*6)%2===0;
    let col=scared?(warn?'#ffffff':SCARED):CRIT[c.kind];
    if(P.bold&&!scared)col={spider:'#c77dff',bat:'#4cc9f0',frog:'#70e000',owl:'#ff9f1c'}[c.kind];
    const [ddx,ddy]=MZ.DIRS[c.dir]||[0,0];
    ctx.save();ctx.translate(x,y);const k=s/16.5;ctx.scale(k,k);
    let sx=1,sy=1;
    if(c.kind==='frog'){if(c.crouch>0){sx=1.18;sy=.78;ctx.translate(Math.sin(t*60)*.6,2)}else if(c.leap>=0){sx=.86;sy=1.16}}
    if(c.state==='nest'){ctx.translate(0,Math.sin(t*4+c.n)*1.6)}
    ctx.scale(sx,sy);
    const eyes=(ex,ey,r,pr,ring)=>{for(const sd of [-1,1]){if(ring){ctx.fillStyle=ring;ctx.beginPath();ctx.arc(sd*ex,ey,r*1.35,0,7);ctx.fill()}
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(sd*ex,ey,r,0,7);ctx.fill();
      ctx.fillStyle=scared?'#4a4a7a':'#1a1420';ctx.beginPath();ctx.arc(sd*ex+ddx*r*.42,ey+ddy*r*.42,pr,0,7);ctx.fill()}};
    const scaredMouth=y0=>{ctx.strokeStyle='#4a4a7a';ctx.lineWidth=1.1;ctx.beginPath();for(let i=0;i<=6;i++){const xx=-4.5+i*1.5,yy=y0+(i%2?1:-.2);if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)}ctx.stroke()};
    ctx.lineCap='round';ctx.lineJoin='round';
    if(c.kind==='spider'){
      ctx.strokeStyle=scared?col:'#5b2f99';ctx.lineWidth=1.5;
      for(const sd of [-1,1])for(let i=0;i<4;i++){const ph=Math.sin(t*16+i*1.6)*(c.moving!==false?1.2:0);const a=-.7+i*.48;
        ctx.beginPath();ctx.moveTo(sd*4,0);ctx.quadraticCurveTo(sd*(9+ph*.3),-5+i*3.2+ph,sd*11.5,-1+i*3.6+ph);ctx.stroke();void a}
      ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(0,1,7.4,7,0,0,7);ctx.fill();
      ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(0,3.5,5.5,3.5,0,0,7);ctx.fill();
      eyes(2.6,-1.5,2.4,1.25);
      if(!scared){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-1.2,-5,.8,0,7);ctx.arc(1.2,-5,.8,0,7);ctx.fill();
        ctx.fillStyle='#f4f0ff';ctx.beginPath();ctx.moveTo(-1.6,4);ctx.lineTo(-.8,6);ctx.lineTo(0,4);ctx.moveTo(0,4);ctx.lineTo(.8,6);ctx.lineTo(1.6,4);ctx.fill()}
      else scaredMouth(4);
    }else if(c.kind==='bat'){
      const f=Math.sin(t*14)*.35;
      ctx.fillStyle=scared?col:'#3d5fae';
      for(const sd of [-1,1]){ctx.save();ctx.scale(sd,1);ctx.rotate(-f);ctx.beginPath();ctx.moveTo(4,-2);ctx.quadraticCurveTo(10,-8,13,-4);ctx.quadraticCurveTo(12,0,13,2);ctx.quadraticCurveTo(10.5,1,9.5,3.5);ctx.quadraticCurveTo(7.5,2,6,4);ctx.quadraticCurveTo(5,2,4,3);ctx.closePath();ctx.fill();ctx.restore()}
      ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(-5,-4);ctx.lineTo(-4.6,-9.5);ctx.lineTo(-1.8,-6);ctx.lineTo(1.8,-6);ctx.lineTo(4.6,-9.5);ctx.lineTo(5,-4);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0,6.2,6.6,0,0,7);ctx.fill();
      eyes(2.4,-1.4,2.1,1.1);
      if(!scared){ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(-1.8,3);ctx.lineTo(-1.2,5);ctx.lineTo(-.6,3);ctx.moveTo(.6,3);ctx.lineTo(1.2,5);ctx.lineTo(1.8,3);ctx.fill()}else scaredMouth(3.5);
    }else if(c.kind==='frog'){
      ctx.fillStyle=scared?col:'#3aa055';
      for(const sd of [-1,1]){ctx.beginPath();ctx.ellipse(sd*6.5,6,3.4,2,sd*.3,0,7);ctx.fill()}
      ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(0,2,8.4,6.4,0,0,7);ctx.fill();
      for(const sd of [-1,1]){ctx.beginPath();ctx.arc(sd*4,-3.6,3.4,0,7);ctx.fill()}
      eyes(4,-4,2.3,1.3);
      if(!scared){ctx.strokeStyle='#1f5e30';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-4.5,3.2);ctx.quadraticCurveTo(0,6.5,4.5,3.2);ctx.stroke();
        ctx.fillStyle='rgba(255,140,160,.55)';ctx.beginPath();ctx.arc(-5.6,2.6,1.3,0,7);ctx.arc(5.6,2.6,1.3,0,7);ctx.fill()}else scaredMouth(4);
    }else{ // owl
      const hunting=c.hunt>0&&!scared;
      ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(-6.5,-5);ctx.lineTo(-6,-10);ctx.lineTo(-2.5,-6.8);ctx.lineTo(2.5,-6.8);ctx.lineTo(6,-10);ctx.lineTo(6.5,-5);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0.5,7.6,8,0,0,7);ctx.fill();
      if(!scared){ctx.fillStyle='rgba(255,240,210,.55)';ctx.beginPath();ctx.ellipse(0,4.5,4.6,3.8,0,0,7);ctx.fill();
        ctx.strokeStyle='rgba(140,80,30,.6)';ctx.lineWidth=.8;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(-2+i*2,3.6+(i%2),1.1,.2,Math.PI-.2);ctx.stroke()}}
      eyes(3,-2.4,2.5,hunting?1.6:1.15,scared?null:(hunting?'#ff6b3d':'#fbe3b8'));
      ctx.fillStyle=scared?'#7a7ab0':'#c27a1c';ctx.beginPath();ctx.moveTo(-1.1,.2);ctx.lineTo(1.1,.2);ctx.lineTo(0,2.4);ctx.closePath();ctx.fill();
      if(scared)scaredMouth(5);
    }
    ctx.restore();
  }

  /* ---------- treats ---------- */
  function drawTreat(id,x,y,s,t){
    ctx.save();ctx.translate(x,y+Math.sin(t*3)*s*.04);const k=s/20;ctx.scale(k,k);
    if(id==='berry'){ctx.fillStyle='#4b1f6f';for(const [a,b] of [[-2.5,0],[2.5,0],[0,-2.6],[0,2.6],[-2.5,4.6],[2.5,4.6],[0,7]])ctx.beginPath(),ctx.arc(a,b,2.7,0,7),ctx.fill();ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.arc(-3,-.8,.9,0,7);ctx.fill();ctx.fillStyle='#4caf50';ctx.beginPath();ctx.ellipse(0,-6,4,1.6,0,0,7);ctx.fill()}
    else if(id==='acorn'){ctx.fillStyle='#c98a3c';ctx.beginPath();ctx.ellipse(0,2.5,5.2,6.3,0,0,7);ctx.fill();ctx.fillStyle='#7a4a1c';ctx.beginPath();ctx.ellipse(0,-2.5,6.4,3.4,0,0,7);ctx.fill();ctx.fillRect(-.7,-8,1.4,3)}
    else if(id==='mushroom'){ctx.fillStyle='#f3e9d2';ctx.fillRect(-2.6,0,5.2,7);ctx.fillStyle='#e63946';ctx.beginPath();ctx.ellipse(0,0,8,6,0,Math.PI,0);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-3.5,-2.5,1.3,0,7);ctx.arc(1.5,-4,1.5,0,7);ctx.arc(4.5,-1.2,1,0,7);ctx.fill()}
    else if(id==='honey'){ctx.fillStyle='#f4a261';ctx.strokeStyle='#b5651d';ctx.lineWidth=1;for(const [a,b] of [[0,0],[-4.4,-2.5],[4.4,-2.5],[-4.4,2.5],[4.4,2.5],[0,-5],[0,5]]){ctx.beginPath();for(let i=0;i<6;i++){const an=i*Math.PI/3;ctx.lineTo(a+Math.cos(an)*2.8,b+Math.sin(an)*2.8)}ctx.closePath();ctx.fill();ctx.stroke()}}
    else if(id==='plum'){ctx.fillStyle='#7b2cbf';ctx.beginPath();ctx.arc(0,1.5,6.5,0,7);ctx.fill();ctx.fillStyle='rgba(255,255,255,.3)';ctx.beginPath();ctx.ellipse(-2.5,-1,1.5,2.4,.5,0,7);ctx.fill();ctx.strokeStyle='#5c3d1e';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,-4.5);ctx.lineTo(1,-8);ctx.stroke();ctx.fillStyle='#52b788';ctx.beginPath();ctx.ellipse(3.5,-7,3,1.4,-.4,0,7);ctx.fill()}
    else if(id==='clover'){ctx.fillStyle='#2d9a4a';for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2+.3);ctx.beginPath();ctx.arc(-1.6,-3.4,2.6,0,7);ctx.arc(1.6,-3.4,2.6,0,7);ctx.fill();ctx.restore()}ctx.strokeStyle='#2d9a4a';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(2,5,1,8);ctx.stroke()}
    else if(id==='moonflower'){ctx.fillStyle='#f8f9ff';for(let i=0;i<5;i++){ctx.save();ctx.rotate(i*Math.PI*2/5);ctx.beginPath();ctx.ellipse(0,-4.2,2.6,4.2,0,0,7);ctx.fill();ctx.restore()}ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(0,0,2.2,0,7);ctx.fill()}
    else if(id==='crystal'){ctx.fillStyle='#7ae7ff';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5.5,-2);ctx.lineTo(0,8);ctx.lineTo(-5.5,-2);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(2,-2);ctx.lineTo(0,8);ctx.lineTo(-2,-2);ctx.closePath();ctx.fill()}
    else if(id==='hourglass'){ctx.fillStyle='#8d5a2b';ctx.fillRect(-5.5,-8,11,2);ctx.fillRect(-5.5,6,11,2);ctx.fillStyle='rgba(200,230,255,.8)';ctx.beginPath();ctx.moveTo(-4.5,-6);ctx.lineTo(4.5,-6);ctx.lineTo(.6,0);ctx.lineTo(4.5,6);ctx.lineTo(-4.5,6);ctx.lineTo(-.6,0);ctx.closePath();ctx.fill();ctx.fillStyle='#f4c430';ctx.beginPath();ctx.moveTo(-3,6);ctx.lineTo(3,6);ctx.lineTo(0,2.5);ctx.closePath();ctx.fill()}
    ctx.restore();
  }

  /* ---------- effects: points floating up, sparkles ---------- */
  R.event=(G,e)=>{
    const now=performance.now()/1000;
    const at=(x,y)=>({x:ox+(x+.5)*ts,y:oy+(y+.5)*ts});
    if(e.t==='catch'||e.t==='treat'){const q=at(e.x,e.y);pops.push({x:q.x,y:q.y,txt:e.secs?'+'+e.secs+'s':String(e.pts),t0:now,col:e.t==='catch'?'#c3cbff':'#ffd166'});
      for(let i=0;i<14;i++){const a=Math.random()*7,v=(1+Math.random()*2.5)*ts;parts.push({x:q.x,y:q.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t0:now,life:.6+Math.random()*.3,col:e.t==='catch'?'#e6e9ff':'#ffe08a'})}}
    if(e.t==='sweep'){pops.push({x:ox+ts*G.M.w/2,y:oy+ts*G.M.h*.45,txt:'Clean sweep +2000',t0:now,col:'#ffd166',big:true})}
    if(e.t==='die'){shake=.35;const q=at(G.player.x,G.player.y);for(let i=0;i<22;i++){const a=Math.random()*7,v=(.5+Math.random()*2)*ts;parts.push({x:q.x,y:q.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-ts,t0:now,life:.9+Math.random()*.5,col:GLOWS[glow][0]})}}
    if(e.t==='moon'){const q=at(G.player.x,G.player.y);for(let i=0;i<18;i++){const a=i/18*7,v=3*ts;parts.push({x:q.x,y:q.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t0:now,life:.5,col:'#dfe8ff'})}}
    if(e.t==='timeLoss'){pops.push({x:ox+ts*G.M.w/2,y:oy+ts*G.M.h*.45,txt:'−'+e.secs+'s',t0:now,col:'#ff8a8a',big:true})}
  };

  /* ---------- one frame ---------- */
  R.frame=(G,t)=>{
    if(!G||!G.M)return;const M=G.M;
    const key=M.rows.join('')+style+G.theme;if(key!==mazeKey||!stat)buildStatic(G);
    const P=palette(style,G.theme);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    let sx=0,sy=0;if(shake>0){shake-=1/60;sx=(Math.random()-.5)*ts*.35;sy=(Math.random()-.5)*ts*.35}
    ctx.drawImage(stat,0,0,cw,ch);
    ctx.save();ctx.translate(sx,sy);
    ctx.beginPath();ctx.rect(ox,oy,ts*M.w,ts*M.h);ctx.clip();
    const X=x=>ox+(x+.5)*ts,Y=y=>oy+(y+.5)*ts;
    const flashClear=G.phase==='clear'&&Math.floor(t*5)%2===0;
    // webs
    for(const wb of G.webs){const x=wb.i%M.w,y=(wb.i/M.w)|0;ctx.globalAlpha=Math.min(1,wb.life/1.5);ctx.drawImage(sprites.web,X(x)-ts*.5,Y(y)-ts*.5,ts,ts)}ctx.globalAlpha=1;
    // sparks (twinkling in four groups) and moon drops
    const ss=ts*.64,ms=ts*1.5,sp=G.sparks;
    for(let gq=0;gq<4;gq++){ctx.globalAlpha=P.sparkDark||P.bold?1:.78+.22*Math.sin(t*3+gq*1.7);
      for(let i=gq;i<sp.length;i+=4){if(sp[i]!==1)continue;const x=i%M.w,y=(i/M.w)|0;ctx.drawImage(sprites.spark,X(x)-ss/2,Y(y)-ss/2,ss,ss)}}
    ctx.globalAlpha=1;
    const mp=1+Math.sin(t*5)*.12;
    for(let i=0;i<sp.length;i++){if(sp[i]!==2)continue;const x=i%M.w,y=(i/M.w)|0,m=ms*mp;ctx.drawImage(sprites.moon,X(x)-m/2,Y(y)-m/2,m,m)}
    if(G.treat){const tr=G.treat;if(tr.life>2||Math.floor(t*8)%2)drawTreat(tr.id,X(tr.x),Y(tr.y),ts*1.15,t)}
    // things that may sit in a tunnel are drawn on both sides of the maze
    const both=(x,y,fn)=>{fn(X(x),Y(y));if(x<1)fn(X(x+M.w),Y(y));if(x>M.w-2)fn(X(x-M.w),Y(y));if(y<1)fn(X(x),Y(y+M.h));if(y>M.h-2)fn(X(x),Y(y-M.h))};
    const visible=c=>c.state!=='gone';
    if(!flashClear||G.phase!=='clear'){
      for(const c of G.critters){if(!visible(c))continue;both(c.x,c.y,(x,y)=>drawCritter(G,c,x,y,t,P))}
    }
    if(G.phase!=='over')both(G.player.x,G.player.y,(x,y)=>drawHero(G,x,y,t,P));
    // lights out: only Glowbug's light shows the maze
    if(G.mode==='dark'&&G.phase!=='clear'){
      // the dark layer is soft, so it is drawn at low resolution and stretched: much faster on phones
      const q=.5,dw=Math.ceil(cw*q),dh=Math.ceil(ch*q);
      if(!darkC||darkC.width!==dw||darkC.height!==dh){darkC=off(dw,dh)}
      const d=darkC.getContext('2d');d.setTransform(1,0,0,1,0,0);d.globalCompositeOperation='source-over';d.globalAlpha=1;d.clearRect(0,0,dw,dh);
      d.fillStyle=P.dawn?'rgba(40,30,20,.93)':'rgba(1,2,8,.95)';d.fillRect(0,0,dw,dh);
      d.globalCompositeOperation='destination-out';
      const rr=(G.glow>0?6:3.3)*ts*q*(1+Math.sin(t*4)*.03);
      if(!sprites.hole){const hr=128,hs=off(hr*2,hr*2),hc=hs.getContext('2d');const g=hc.createRadialGradient(hr,hr,0,hr,hr,hr);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.6,'rgba(0,0,0,.9)');g.addColorStop(1,'rgba(0,0,0,0)');hc.fillStyle=g;hc.fillRect(0,0,hr*2,hr*2);sprites.hole=hs}
      const px=(X(G.player.x)+sx)*q,py=(Y(G.player.y)+sy)*q;d.drawImage(sprites.hole,px-rr,py-rr,rr*2,rr*2);
      // moon drops glow faintly through the dark so you can find them
      d.globalAlpha=.6;for(let i=0;i<sp.length;i++){if(sp[i]!==2)continue;const x=(X(i%M.w)+sx)*q,y=(Y((i/M.w)|0)+sy)*q,r2=ts*q*.9;d.drawImage(sprites.hole,x-r2,y-r2,r2*2,r2*2)}
      d.globalAlpha=1;
      ctx.restore();ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(darkC,0,0,cw,ch);ctx.restore();
      ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(sx,sy);ctx.beginPath();ctx.rect(ox,oy,ts*M.w,ts*M.h);ctx.clip();
      // critters' eyes glint in the dark
      for(const c of G.critters){if(c.state!=='roam'||c.scared)continue;const dd=GB.dist(G,c,G.player);if(dd<3.3||dd>10)continue;
        const ex=X(c.x),ey=Y(c.y);ctx.globalAlpha=Math.min(1,(10-dd)/4)*(.7+.3*Math.sin(t*5+c.n));ctx.fillStyle=c.kind==='owl'?'#ffb35c':'#fff4c2';
        ctx.beginPath();ctx.arc(ex-ts*.13,ey-ts*.08,ts*.07,0,7);ctx.arc(ex+ts*.13,ey-ts*.08,ts*.07,0,7);ctx.fill()}
      ctx.globalAlpha=1;
    }
    // effects
    const now=performance.now()/1000;
    for(let i=parts.length-1;i>=0;i--){const q=parts[i],a=(now-q.t0)/q.life;if(a>=1){parts.splice(i,1);continue}const tt=now-q.t0;
      ctx.globalAlpha=1-a;ctx.fillStyle=q.col;ctx.beginPath();ctx.arc(q.x+q.vx*tt,q.y+q.vy*tt+ts*2*tt*tt,Math.max(1,ts*.09*(1-a*.5)),0,7);ctx.fill()}
    ctx.globalAlpha=1;
    for(let i=pops.length-1;i>=0;i--){const q=pops[i],a=(now-q.t0)/(q.big?1.6:1);if(a>=1){pops.splice(i,1);continue}
      ctx.globalAlpha=a<.7?1:1-(a-.7)/.3;ctx.font=`700 ${Math.round(ts*(q.big?.95:.72))}px Outfit,system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.6)';ctx.strokeText(q.txt,q.x,q.y-a*ts*1.2);ctx.fillStyle=q.col;ctx.fillText(q.txt,q.x,q.y-a*ts*1.2)}
    ctx.globalAlpha=1;
    ctx.restore();
  };
  R.clearFx=()=>{pops.length=0;parts.length=0;shake=0};
  // pictures for the home screen and lessons: draw one thing into a separate small canvas
  R.icon=(cv,what,size,t=0)=>{
    const d2=Math.min(2,window.devicePixelRatio||1);if(cv.width!==size*d2){cv.width=size*d2;cv.height=size*d2;cv.style.width=size+'px';cv.style.height=size+'px'}
    const c2=cv.getContext('2d'),saveTs=ts,saveAng=pang;
    ctx=c2;ts=size*.62;
    c2.setTransform(d2,0,0,d2,0,0);c2.clearRect(0,0,size,size);
    const P=palette(style,'garden');
    try{
      if(what==='hero'){pang=0;if(!sprites.halo)buildSprites(P);drawHero({player:{face:1,moving:true},glow:0,phase:'play',icon:true},size/2,size/2,t,P)}
      else if(CRIT[what]||what==='scared'){drawCritter({glow:5},{kind:what==='scared'?'bat':what,dir:2,scared:what==='scared',crouch:0,leap:-1,hunt:0,n:0,state:'roam'},size/2,size/2,t,P)}
      else drawTreat(what,size/2,size/2,size*.8,t);
    }finally{ctx=main;ts=saveTs;pang=saveAng}
  };
  return R;
}
return{make,STYLES,GLOWS,MAZEPAL,CRIT};
})();
