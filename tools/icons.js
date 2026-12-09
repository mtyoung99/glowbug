/* Draws the app icons (web app, Android launcher, mode cards and shortcuts) with the game's own drawing code.
   Run: node tools/icons.js   (needs Playwright) */
const {chromium}=require(process.env.PW||'playwright');
const path=require('path'),fs=require('fs');
const root=path.join(__dirname,'..'),res=path.join(root,'android/app/src/main/res');
const js=f=>fs.readFileSync(path.join(root,'js',f),'utf8');
(async()=>{
  const b=await chromium.launch();const pg=await b.newPage({deviceScaleFactor:1});
  await pg.setContent('<html><body style="margin:0;background:transparent"><canvas id="board"></canvas></body></html>');
  for(const f of ['maze.js','engine.js','draw.js'])await pg.addScriptTag({content:js(f)});
  await pg.evaluate(()=>{
    window.devicePixelRatio=1;
    const DR=DRAW.make(document.getElementById('board'));DR.setStyle('night','gold');
    const sub=(what,size,t=.3)=>{const c=document.createElement('canvas');DR.icon(c,what,size,t);return c};
    window.draw=(name,S,{bg=true,pad=0,round=false}={})=>{
      const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');
      if(round){x.beginPath();x.arc(S/2,S/2,S/2,0,7);x.clip()}
      const BG={app:['#203070','#070c24'],classic:['#1f5a3a','#0a2416'],wild:['#3a2a78','#140c34'],daily:['#2a3f8f','#0d1640'],blitz:['#8a3a1c','#33130a'],dark:['#10142a','#000']}[name];
      if(bg){const g=x.createRadialGradient(S/2,S*.35,S*.05,S/2,S*.5,S*.75);g.addColorStop(0,BG[0]);g.addColorStop(1,BG[1]);x.fillStyle=g;x.fillRect(0,0,S,S)}
      const u=S*(1-2*pad),o=S*pad; // drawing area
      const glow=(cx,cy,r,col,a=1)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=a;x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2);x.globalAlpha=1};
      const spark=(cx,cy,r)=>{glow(cx,cy,r*3,'rgba(255,241,168,.6)');x.fillStyle='#fff1a8';x.beginPath();x.arc(cx,cy,r,0,7);x.fill()};
      const hedge=(pts,w,col='#2f7a4c',hi='#4fa56b')=>{x.lineCap='round';x.lineJoin='round';x.strokeStyle='#174a2e';x.lineWidth=w*1.1;x.beginPath();pts.forEach(([a,bb],i)=>i?x.lineTo(o+a*u,o+bb*u+w*.08):x.moveTo(o+a*u,o+bb*u+w*.08));x.stroke();
        x.strokeStyle=col;x.lineWidth=w;x.beginPath();pts.forEach(([a,bb],i)=>i?x.lineTo(o+a*u,o+bb*u):x.moveTo(o+a*u,o+bb*u));x.stroke();
        x.strokeStyle=hi;x.globalAlpha=.5;x.lineWidth=w*.45;x.beginPath();pts.forEach(([a,bb],i)=>i?x.lineTo(o+a*u-w*.08,o+bb*u-w*.1):x.moveTo(o+a*u-w*.08,o+bb*u-w*.1));x.stroke();x.globalAlpha=1};
      const put=(what,cx,cy,sz,t)=>{const s=sub(what,Math.round(sz),t);x.drawImage(s,o+cx*u-sz/2,o+cy*u-sz/2,sz,sz)};
      if(name==='app'){
        glow(S/2,S*.55,S*.48,'rgba(255,224,102,.55)');
        for(const [a,bb] of [[.18,.25],[.82,.3],[.22,.8],[.8,.78],[.5,.12]])spark(o+a*u,o+bb*u,S*.022);
        put('hero',.5,.56,u*.8,.05);
      }else if(name==='classic'){
        hedge([[.08,.2],[.92,.2]],u*.11);hedge([[.08,.8],[.92,.8]],u*.11);hedge([[.08,.2],[.08,.8]],u*.11);hedge([[.92,.2],[.92,.8]],u*.11);hedge([[.36,.5],[.64,.5]],u*.11);
        for(const a of [.2,.32,.44,.56,.68,.8])spark(o+a*u,o+.35*u,S*.02);for(const a of [.2,.8])spark(o+a*u,o+.5*u,S*.02);
        put('hero',.4,.66,u*.42,.1);put('spider',.72,.66,u*.36,.3);
      }else if(name==='wild'){
        hedge([[.15,.2],[.5,.2],[.5,.42]],u*.1,'#5b4c8c','#8473c0');hedge([[.85,.2],[.85,.55],[.66,.55]],u*.1,'#5b4c8c','#8473c0');hedge([[.15,.42],[.15,.82],[.42,.82]],u*.1,'#5b4c8c','#8473c0');hedge([[.62,.82],[.85,.82]],u*.1,'#5b4c8c','#8473c0');
        const star=(cx,cy,r,col)=>{x.fillStyle=col;x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*.38:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.fill()};
        star(o+.68*u,o+.34*u,u*.11,'#ffd166');star(o+.3*u,o+.62*u,u*.06,'#fff1a8');
        put('hero',.48,.62,u*.4,.2);
      }else if(name==='daily'){
        const r=u*.12;x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.roundRect(o+u*.12,o+u*.18,u*.76,u*.72,r);x.fill();
        x.fillStyle='#18214a';x.beginPath();x.roundRect(o+u*.12,o+u*.15,u*.76,u*.72,r);x.fill();
        x.fillStyle='#ffd166';x.beginPath();x.roundRect(o+u*.12,o+u*.15,u*.76,u*.18,[r,r,0,0]);x.fill();
        x.fillStyle='#fff';[.32,.68].forEach(k=>{x.beginPath();x.roundRect(o+u*k-u*.04,o+u*.08,u*.08,u*.14,u*.04);x.fill()});
        glow(o+u*.5,o+u*.6,u*.28,'rgba(200,220,255,.5)');x.fillStyle='#eef4ff';x.beginPath();x.arc(o+u*.5,o+u*.6,u*.15,0,7);x.fill();
        x.fillStyle='#18214a';x.beginPath();x.arc(o+u*.56,o+u*.55,u*.13,0,7);x.fill();
        put('hero',.72,.72,u*.34,.15);
      }else if(name==='blitz'){
        glow(S/2,S*.55,S*.45,'rgba(255,190,90,.35)');
        x.strokeStyle='#ffe2b0';x.lineWidth=u*.07;x.beginPath();x.arc(o+u*.5,o+u*.56,u*.3,0,7);x.stroke();
        x.fillStyle='#ffe2b0';x.fillRect(o+u*.45,o+u*.14,u*.1,u*.1);
        x.strokeStyle='#ffd166';x.lineWidth=u*.06;x.lineCap='round';x.beginPath();x.moveTo(o+u*.5,o+u*.56);x.lineTo(o+u*.5,o+u*.36);x.moveTo(o+u*.5,o+u*.56);x.lineTo(o+u*.64,o+u*.62);x.stroke();
        put('hero',.24,.78,u*.36,.25);for(const a of [.42,.54,.66,.78])spark(o+a*u,o+.86*u,S*.016);
      }else if(name==='dark'){
        glow(o+u*.42,o+u*.56,u*.42,'rgba(255,224,102,.5)');
        put('hero',.42,.56,u*.42,.2);
        for(const [a,bb] of [[.78,.24],[.82,.74]]){x.fillStyle='#fff4c2';x.beginPath();x.arc(o+(a-.04)*u,o+bb*u,u*.03,0,7);x.arc(o+(a+.04)*u,o+bb*u,u*.03,0,7);x.fill()}
        x.fillStyle='#ffb35c';x.beginPath();x.arc(o+.14*u,o+.2*u,u*.032,0,7);x.arc(o+.24*u,o+.2*u,u*.032,0,7);x.fill();
      }
      return c.toDataURL('image/png');
    };
  });
  async function shot(name,size,file,opt={}){
    const url=await pg.evaluate(([n,s,o])=>draw(n,s,o),[name,size,opt]);
    fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(url.split(',')[1],'base64'));
  }
  await shot('app',512,path.join(root,'icon-512.png'));
  await shot('app',192,path.join(root,'icon-192.png'));
  await shot('app',180,path.join(root,'apple-touch-icon.png'));
  await shot('app',512,path.join(root,'icon-maskable-512.png'),{pad:.12});
  for(const m of ['classic','wild','daily','blitz','dark'])await shot(m,168,path.join(root,'icons',m+'.png'));
  if(fs.existsSync(path.join(root,'android'))){
    const dens={mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192};
    for(const [d,s] of Object.entries(dens))await shot('app',s,path.join(res,'mipmap-'+d,'ic_launcher.png'),{round:false});
    await shot('app',432,path.join(res,'drawable-nodpi','ic_fg.png'),{bg:false,pad:.2});
    for(const m of ['classic','daily','blitz','dark'])await shot(m,96,path.join(res,'drawable-nodpi','sc_'+m+'.png'),{round:true});
  }
  await b.close();console.log('icons drawn');
})();
