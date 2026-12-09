/* Sound effects and music, made with Web Audio (no sound files). All tunes are written for Glowbug.
   Needs a global SO = {sfx,music,vol,mute}. */
const SND=(()=>{
  let ac=null,master,sfx,mus,noiseBuf,timer=null,nextT=0,step=0,scene='menu',glowOn=false,lastSpark=0,sparkRun=0,sparkT=0;
  const m2f=m=>440*Math.pow(2,(m-69)/12);
  const fxOn=()=>ac&&!SO.mute&&SO.sfx!==false;
  function init(){
    if(ac){if(ac.state==='suspended'&&!document.hidden)ac.resume().catch(()=>{});return}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    try{ac=new AC()}catch(e){return}
    master=ac.createGain();master.gain.value=.9;
    const lim=ac.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=10;lim.attack.value=.003;lim.release.value=.2;
    master.connect(lim);lim.connect(ac.destination);
    sfx=ac.createGain();sfx.gain.value=.75;sfx.connect(master);
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=4200;lp.connect(master);
    mus=ac.createGain();mus.gain.value=0;mus.connect(lp);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    music();
  }
  function tone(f,t,dur,type,vol,dest,att=.005,f2,glide){
    const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+(glide||Math.min(dur,.08)));
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(dest||sfx);o.start(t);o.stop(t+dur+.05);return o;
  }
  function noise(t,dur,f,q,vol,dest,type='bandpass',f2){
    const n=ac.createBufferSource(),bq=ac.createBiquadFilter(),g=ac.createGain();n.buffer=noiseBuf;bq.type=type;bq.frequency.setValueAtTime(f,t);if(f2)bq.frequency.exponentialRampToValueAtTime(f2,t+dur);bq.Q.value=q;
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(bq);bq.connect(g);g.connect(dest||sfx);n.start(t,Math.random()*.5);n.stop(t+dur+.02);
  }
  const bell=(f,t,v=.2,dest)=>{tone(f,t,.8,'sine',v,dest||sfx,.003);tone(f*2.76,t,.25,'sine',v*.18,dest||sfx,.003)};
  const marimba=(f,t,v,dest)=>{tone(f,t,.28,'sine',v,dest,.002);tone(f*4,t,.06,'sine',v*.25,dest,.001)};
  const pluck=(f,t,v,dest,len=.5)=>{tone(f,t,len,'triangle',v,dest,.003);tone(f*2,t,len*.4,'sine',v*.3,dest,.003)};
  // sparks climb a pentatonic ladder while you eat a run of them
  const LADDER=[72,74,76,79,81,84,86,88,91,93];
  const now=()=>ac.currentTime;
  const api={
    init,
    tap(){if(!fxOn())return;tone(900,now(),.05,'sine',.06)},
    spark(){if(!fxOn())return;const t=now();if(t-lastSpark<.05)return;
      sparkRun=t-sparkT<.4?sparkRun+1:0;sparkT=t;lastSpark=t;
      const k=sparkRun%(LADDER.length*2-2),i=k<LADDER.length?k:LADDER.length*2-2-k;
      marimba(m2f(LADDER[i]),t,.09,sfx)},
    moon(){if(!fxOn())return;const t=now();[69,73,76,81,85,88].forEach((m,i)=>bell(m2f(m),t+i*.045,.11));noise(t,.5,3000,.8,.06,sfx,'bandpass',9000)},
    catch(n){if(!fxOn())return;const t=now(),b=[76,79,83,88][Math.min(3,(n||1)-1)];noise(t,.08,1800,1.5,.25,sfx,'bandpass',600);bell(m2f(b),t+.03,.16);bell(m2f(b+7),t+.11,.13)},
    sweep(){if(!fxOn())return;const t=now()+.2;[72,76,79,84,88,91,96].forEach((m,i)=>bell(m2f(m),t+i*.06,.14))},
    treat(){if(!fxOn())return;const t=now();bell(m2f(88),t,.13);bell(m2f(93),t+.08,.12);bell(m2f(100),t+.16,.09)},
    treatShow(){if(!fxOn())return;const t=now();tone(m2f(84),t,.15,'sine',.05);tone(m2f(91),t+.08,.2,'sine',.05)},
    die(){if(!fxOn())return;const t=now();
      const o=tone(880,t,1.1,'sine',.18,sfx,.01,110,1.05);void o;
      for(let i=0;i<8;i++)tone(m2f(84-i*3),t+.1+i*.1,.12,'triangle',.06,sfx,.004);
      noise(t+1.05,.25,300,1,.25,sfx,'lowpass')},
    leap(){if(!fxOn())return;const t=now();tone(220,t,.18,'sine',.12,sfx,.005,520,.12)},
    hoot(){if(!fxOn())return;const t=now();const h=(tt,f)=>{const o=ac.createOscillator(),g=ac.createGain(),lf=ac.createOscillator(),lg=ac.createGain();o.type='sine';o.frequency.value=f;lf.frequency.value=7;lg.gain.value=6;lf.connect(lg);lg.connect(o.frequency);
      g.gain.setValueAtTime(0,tt);g.gain.linearRampToValueAtTime(.12,tt+.06);g.gain.exponentialRampToValueAtTime(.0001,tt+.38);o.connect(g);g.connect(sfx);o.start(tt);lf.start(tt);o.stop(tt+.4);lf.stop(tt+.4)};
      h(t,392);h(t+.42,349)},
    web(){if(!fxOn())return;noise(now(),.12,4000,6,.05,sfx,'bandpass',8000)},
    webBreak(){if(!fxOn())return;const t=now();noise(t,.05,2500,3,.12);tone(1400,t,.05,'square',.02)},
    clear(){if(!fxOn())return;const t=now();[[72,0],[76,.1],[79,.2],[84,.3],[83,.45],[86,.55],[91,.7]].forEach(([m,d])=>{bell(m2f(m),t+d,.15);pluck(m2f(m-24),t+d,.06,sfx,.4)})},
    extra(){if(!fxOn())return;const t=now();[79,84,88,91].forEach((m,i)=>bell(m2f(m),t+i*.09,.14))},
    go(){if(!fxOn())return;const t=now();tone(m2f(79),t,.18,'triangle',.08);tone(m2f(86),t+.12,.3,'triangle',.08)},
    // a short tune when a game starts
    start(){if(!fxOn())return;const t=now()+.05,b=60/132;
      const mel=[[67,0,.5],[72,.5,.5],[76,1,.5],[74,1.5,.25],[72,1.75,.25],[74,2,.5],[79,2.5,1.2]];
      mel.forEach(([m,s,l])=>pluck(m2f(m),t+s*b,.11,sfx,l*b+.2));
      [[48,0],[55,1],[50,2],[55,2.5]].forEach(([m,s])=>pluck(m2f(m),t+s*b,.09,sfx,.6))},
    tick(){if(!fxOn())return;tone(1500,now(),.04,'square',.03)},
    timeUp(){if(!fxOn())return;const t=now();[72,67,64,60].forEach((m,i)=>pluck(m2f(m),t+i*.13,.1,sfx,.4))},
    gameOver(){if(!fxOn())return;const t=now()+.3;[[69,0],[67,.25],[64,.5],[62,.75],[60,1.1]].forEach(([m,d])=>pluck(m2f(m),t+d,.1,sfx,.6))},
    win(){api.clear()},
    good(){if(!fxOn())return;const t=now();[76,79,84].forEach((m,i)=>bell(m2f(m),t+i*.07,.15))},
    music,
    scene(s){scene=s;},
    glow(on){glowOn=!!on},
    duck(on){if(!ac)return;const t=ac.currentTime,want=!SO.mute&&SO.music!==false,vol=.55*(SO.vol==null?.4:SO.vol)*(on?.3:1);mus.gain.cancelScheduledValues(t);mus.gain.setValueAtTime(mus.gain.value,t);mus.gain.linearRampToValueAtTime(want?vol:0,t+.25)}
  };
  /* ---------- music ----------
     Menu: a slow, dreamy night-garden tune. Game: a light, bouncy chase in A minor with a walking bass.
     While Glowbug glows a bright arpeggio joins in. */
  const PROG=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];        // Am F C G
  const BASS=[[45,52,45,48],[41,48,41,45],[36,43,36,40],[43,50,43,47]];
  // the chase melody, 8th notes over 4 bars (0 = rest), written for this game
  const MEL=[76,0,72,74,76,0,79,76, 74,0,72,0,69,72,74,0, 72,0,76,79,81,79,76,0, 74,76,74,71,67,0,0,0,
             76,0,72,74,76,0,81,79, 77,0,76,74,72,0,74,0, 72,0,69,72,76,74,72,71, 69,0,0,0,0,0,0,0];
  const DREAM=[[57,64,67,72],[53,60,64,69],[48,55,60,64],[50,57,62,65]]; // Am7 F C Dm
  function stepAt(s,t,beat){
    const pos=s%8,bar=Math.floor(s/8)%4;
    if(scene==='menu'){
      const ch=DREAM[bar];
      if(pos===0)tone(m2f(ch[0]-12),t,beat*8,'sine',.05,mus,.6);
      pluck(m2f(ch[(pos*3)%4]+12),t,.028+(pos%4===0?.012:0),mus,1.4);
      if(pos===5&&Math.random()<.5)bell(m2f(ch[2]+24),t,.025,mus);
      return;
    }
    // game
    const ch=PROG[bar],bs=BASS[bar];
    if(pos%2===0)pluck(m2f(bs[pos/2]),t,.085,mus,beat*.9);
    if(pos===2||pos===6){ch.forEach((n,k)=>tone(m2f(n),t+k*.006,beat*.5,'triangle',.022,mus,.004))}
    // soft drums: kick on 1 and 3, a shaker on the off beats
    if(pos===0||pos===4){tone(120,t,.12,'sine',.12,mus,.002,50,.1)}
    if(pos%2===1)noise(t,.03,7000,1,.03,mus,'highpass');
    if(pos===4)noise(t,.09,1800,.8,.05,mus,'bandpass');
    const m=MEL[s%MEL.length];if(m)pluck(m2f(m),t,.05,mus,beat*.9);
    if(glowOn){const arp=[ch[0]+24,ch[1]+24,ch[2]+24,ch[1]+24];tone(m2f(arp[pos%4]),t,beat*.4,'sine',.03,mus,.002);tone(m2f(arp[pos%4]),t+beat*.25,beat*.3,'sine',.02,mus,.002)}
  }
  function music(){
    if(!ac)return;const want=!SO.mute&&SO.music!==false,t=ac.currentTime,vol=.55*(SO.vol==null?.4:SO.vol);
    mus.gain.cancelScheduledValues(t);mus.gain.setValueAtTime(mus.gain.value,t);mus.gain.linearRampToValueAtTime(want?vol:0,t+.6);
    if(want&&!timer){nextT=ac.currentTime+.1;timer=setInterval(()=>{if(!ac)return;const beat=60/(scene==='menu'?70:(glowOn?128:116));while(nextT<ac.currentTime+.3){stepAt(step++,nextT,beat);nextT+=beat/2}},100)}
    if(!want&&timer){clearInterval(timer);timer=null}
  }
  api.restartTune=()=>{step=0};
  document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else if(!SO.mute)ac.resume().catch(()=>{})});
  document.addEventListener('pointerdown',()=>init(),true);
  document.addEventListener('keydown',()=>init(),true);
  return api;
})();
