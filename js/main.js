'use strict';
/* Main loop, input, audio, fades. */
const K={};
const prefGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v=='1'}catch(e){return d}},prefSet=(k,v)=>{try{localStorage.setItem(k,v?'1':'0')}catch(e){}};
let MX=-1,MY=-1,HOT=[],mDrag=false,mLastX=0,lastInput='key',radioOn=prefGet('sisurally_radio',true),musicOn=prefGet('sisurally_music',true),raceMusic=prefGet('sisurally_racemusic',true);
function hot(x,y,w,h,o){o=o||{};o.x=x;o.y=y;o.w=w;o.h=h;HOT.push(o);return MX>=x&&MX<=x+w&&MY>=y&&MY<=y+h}
function hotAt(x,y){for(let i=HOT.length-1;i>=0;i--){const h=HOT[i];if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)return h}return null}
let echoIn=null,tEng=null,tEngG=null,nextRing=0,AC=null,master,eng,eng2,eng3,engSh,lastGear=0,engCut=0,engF,engG,skG,windG,humG,musG,radG,radHiss,rockG,rockDist,noiseBuf,muted=(()=>{try{return localStorage.getItem('sunrise_mute')=='1'}catch(e){return false}})(),fade=null,nextChord=0,chordI=0,nextCrow=0,mGenre='',mNext=0,mStep=0;
function initAudio(){if(AC){if(AC.state=='suspended')AC.resume().catch(()=>{});return}try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=muted?0:.7;master.connect(AC.destination);
 engF=AC.createBiquadFilter();engF.type='lowpass';engF.frequency.value=560;engF.Q.value=2.5;engG=AC.createGain();engG.gain.value=0;engF.connect(engG);engG.connect(master);
 /* tunnel echo: a short slap-back with feedback, fed by the engine and the tyres */
 echoIn=AC.createGain();echoIn.gain.value=0;{const ed=AC.createDelay(1),fb=AC.createGain(),lp=AC.createBiquadFilter();ed.delayTime.value=.12;fb.gain.value=.42;lp.type='lowpass';lp.frequency.value=1600;echoIn.connect(ed);ed.connect(lp);lp.connect(fb);fb.connect(ed);lp.connect(master);engG.connect(echoIn)}
 engSh=AC.createWaveShaper();{const cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*3.2)}engSh.curve=cv}engSh.connect(engF);
 eng3=AC.createOscillator();eng3.type='sawtooth';eng3.frequency.value=60;const g3=AC.createGain();g3.gain.value=.28;eng3.connect(g3);g3.connect(engSh);eng3.start();
 eng=AC.createOscillator();eng.type='sawtooth';eng.frequency.value=40;eng.connect(engSh);eng.start();
 eng2=AC.createOscillator();eng2.type='square';eng2.frequency.value=20;const g2=AC.createGain();g2.gain.value=.4;g2.gain.value=.7;eng2.connect(g2);g2.connect(engSh);eng2.start();
 const buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),dd=buf.getChannelData(0);for(let i=0;i<dd.length;i++)dd[i]=Math.random()*2-1;
 const nz=AC.createBufferSource();nz.buffer=buf;nz.loop=true;
 const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.6;skG=AC.createGain();skG.gain.value=0;nz.connect(bp);bp.connect(skG);skG.connect(master);skG.connect(echoIn);
 const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=360;windG=AC.createGain();windG.gain.value=.04;nz.connect(lp);lp.connect(windG);windG.connect(master);nz.start();
 const hum=AC.createOscillator();hum.type='sine';hum.frequency.value=100;humG=AC.createGain();humG.gain.value=0;hum.connect(humG);humG.connect(master);hum.start();
 musG=AC.createGain();musG.gain.value=0;const mf=AC.createBiquadFilter();mf.type='lowpass';mf.frequency.value=1500;musG.connect(mf);mf.connect(master);noiseBuf=buf;
 radG=AC.createGain();radG.gain.value=0;const rh=AC.createBiquadFilter();rh.type='highpass';rh.frequency.value=320;const rl=AC.createBiquadFilter();rl.type='lowpass';rl.frequency.value=2700;radG.connect(rh);rh.connect(rl);rl.connect(master);radIn=rh;
 const hs=AC.createBufferSource();hs.buffer=buf;hs.loop=true;const hb=AC.createBiquadFilter();hb.type='highpass';hb.frequency.value=3200;radHiss=AC.createGain();radHiss.gain.value=0;hs.connect(hb);hb.connect(radHiss);radHiss.connect(master);hs.start();
 rockG=AC.createGain();rockG.gain.value=0;rockG.connect(rh);/* rock only plays on the garage radio now */
 rockDist=AC.createWaveShaper();const cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*6)}rockDist.curve=cv;const gl=AC.createBiquadFilter();gl.type='lowpass';gl.frequency.value=2100;const gg=AC.createGain();gg.gain.value=.35;rockDist.connect(gl);gl.connect(gg);gg.connect(rockG)}catch(e){AC=null}}
/* calm generative music: slow Am7 - Fmaj7 - Cmaj7 - G pads with a sparse pentatonic melody */
const CHORDS=[[220,261.6,329.6,392],[174.6,220,261.6,329.6],[130.8,196,261.6,329.6],[196,246.9,293.7,392]],PENT=[440,523.3,587.3,659.3,784,880];
function tone(f,t0,dur,vol,type,dest){const o=AC.createOscillator(),gg=AC.createGain();o.type=type;o.frequency.value=f;gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(vol,t0+Math.min(1.2,dur*.3));gg.gain.exponentialRampToValueAtTime(.0001,t0+dur);o.connect(gg);gg.connect(dest);o.start(t0);o.stop(t0+dur+.05)}
/* ---- music engine: calm pads (title), radio schlager (garage), light rock (racing) ---- */
const mF=m=>440*Math.pow(2,(m-69)/12);
function nt(f,t0,dur,vol,type,dest,att,det){const o=AC.createOscillator(),gg=AC.createGain();o.type=type;o.frequency.value=f;if(det)o.detune.value=det;
 gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(vol,t0+(att||.01));gg.gain.setValueAtTime(vol,t0+Math.max(att||.01,dur*.55));gg.gain.exponentialRampToValueAtTime(.0001,t0+dur);o.connect(gg);gg.connect(dest);o.start(t0);o.stop(t0+dur+.05);return o}
function nzb(t0,dur,vol,type,freq,dest,q){const sN=AC.createBufferSource();sN.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;if(q)f.Q.value=q;const gg=AC.createGain();
 gg.gain.setValueAtTime(vol,t0);gg.gain.exponentialRampToValueAtTime(.0001,t0+dur);sN.connect(f);f.connect(gg);gg.connect(dest);sN.start(t0,Math.random()*1.5);sN.stop(t0+dur+.02)}
function kick(t0,v,dest){const o=AC.createOscillator(),gg=AC.createGain();o.frequency.setValueAtTime(130,t0);o.frequency.exponentialRampToValueAtTime(42,t0+.13);gg.gain.setValueAtTime(v,t0);gg.gain.exponentialRampToValueAtTime(.0001,t0+.22);o.connect(gg);gg.connect(dest);o.start(t0);o.stop(t0+.24)}
function accordion(m,t0,dur,vol){const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=5.6;lg.gain.value=9;lfo.connect(lg);
 for(const d of[-7,7]){const o=nt(mF(m),t0,dur,vol,'sawtooth',radG,.04,d);lg.connect(o.detune)}nt(mF(m-12),t0,dur,vol*.35,'square',radG,.04);lfo.start(t0);lfo.stop(t0+dur+.05)}
/* original tango-schlager in A minor, 8 bars of eighth notes */
const SCH_CH=[[57,60,64],[62,65,69],[56,59,62],[57,60,64],[57,60,65],[62,65,69],[56,59,62],[57,60,64]],SCH_BASS=[45,38,40,45,41,38,40,45];
const SCH_MEL=[[76,0,81,0,84,83,81,0],[77,0,81,0,86,0,84,83],[83,0,80,0,76,0,77,80],[81,0,0,0,76,0,69,0],[84,0,81,0,77,0,81,84],[86,0,84,83,81,0,77,0],[76,77,80,83,86,0,83,0],[81,0,0,0,0,0,0,0]];
/* radio station: original schlager songs (tango, humppa, waltz, quickstep) played one after another */
const SONGS=[
 {n:'TANGO OF THE FROZEN LAKE',bpm:124,per:8,sty:'tango',ins:'acc',ch:SCH_CH,bass:SCH_BASS,mel:SCH_MEL},
 {n:'SAUNA HUMPPA',bpm:176,per:8,sty:'humppa',ins:'acc',/* D major, I-IV-V-I: bouncy and bright */
  ch:[[62,66,69],[62,67,71],[61,64,67],[62,66,69],[62,66,69],[62,67,71],[61,64,69],[62,66,69]],bass:[38,43,45,38,38,43,45,38],
  mel:[[74,0,78,0,81,0,78,0],[79,0,83,0,86,0,83,79],[81,0,79,78,76,0,73,0],[74,0,78,81,86,0,0,0],[86,0,86,85,86,0,81,0],[83,0,86,0,83,79,83,0],[81,0,85,0,88,0,85,81],[86,0,81,0,74,0,0,0]]},
 {n:'KAAMOS WALTZ',bpm:184,per:6,sty:'waltz',ins:'clar',
  ch:[[64,67,71],[60,64,69],[63,66,69],[64,67,71],[64,67,71],[60,64,69],[63,66,69],[64,67,71]],bass:[40,45,47,40,40,45,47,40],
  mel:[[76,0,0,0,79,0],[81,0,0,0,76,0],[78,0,0,75,78,0],[76,0,0,0,0,0],[71,0,76,0,79,0],[84,0,0,0,81,0],[83,0,81,0,78,75],[76,0,0,0,0,0]]},
 {n:'MIDSUMMER QUICKSTEP',bpm:142,per:8,sty:'quick',ins:'trp',
  ch:[[62,67,71],[60,64,67],[60,62,66],[62,67,71],[59,64,67],[60,64,67],[62,66,69],[62,67,71]],bass:[43,36,38,43,40,36,38,43],
  mel:[[79,0,74,0,71,74,79,0],[76,0,72,0,76,79,84,0],[81,0,78,0,74,78,81,84],[83,0,79,0,74,0,0,0],[76,79,83,0,79,0,76,0],[72,76,79,0,84,0,79,0],[78,81,78,74,81,0,78,0],[79,0,74,0,79,0,0,0]]},
 {n:'THE COTTAGE BY THE LAKE',bpm:154,per:6,sty:'waltz',ins:'acc',
  ch:[[57,60,64],[57,62,65],[56,59,62],[57,60,64],[57,60,65],[57,62,65],[56,59,62],[57,60,64]],bass:[45,38,40,45,41,38,40,45],
  mel:[[76,0,0,0,72,0],[74,0,0,0,77,0],[76,0,0,74,71,0],[72,0,0,0,69,0],[72,0,0,0,77,0],[81,0,0,0,77,0],[76,0,74,0,71,0],[69,0,0,0,0,0]]},
 {n:'GRAVEL ROAD POLKA',bpm:170,per:8,sty:'humppa',ins:'clar',
  ch:[[64,67,71],[64,67,71],[63,66,69],[63,66,69],[60,64,69],[64,67,71],[63,66,69],[64,67,71]],bass:[40,40,47,47,45,40,47,40],
  mel:[[71,0,76,0,79,0,76,0],[83,0,79,0,76,0,0,0],[78,0,75,0,71,0,75,0],[78,0,81,0,78,0,0,0],[81,0,84,0,81,0,76,0],[79,0,76,0,71,0,76,0],[78,0,75,78,81,0,78,0],[76,0,0,0,0,0,0,0]]}];
let rSong=(Math.random()*SONGS.length)|0,rPos=0,radIn=null,acMain=null,acRad=null,talkBus=null,talkT=0,talkSp=0,rCh=0,rReset=false;const rPi={};
function lead(ins,m,t0,dur){if(ins=='acc')return accordion(m,t0,dur,.035);const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=5.2;lg.gain.value=ins=='clar'?10:14;lfo.connect(lg);
 const o=nt(mF(m),t0,dur,ins=='clar'?.07:.032,ins=='clar'?'triangle':'sawtooth',radG,.03);lg.connect(o.detune);if(ins=='clar'){const o2=nt(mF(m+12),t0,dur,.012,'sine',radG,.03);lg.connect(o2.detune)}lfo.start(t0);lfo.stop(t0+dur+.05)}
function radioStep(t0,sd){const S=SONGS[rSong],L=S.per*8*3;
 if(rPos>=L){rPos++;if(rPos>=L+S.per*2){rPos=0;rSong=shufNext(rSong,SONGS.length)}return}
 const st=rPos++,bar=((st/S.per)|0)%8,e=st%S.per,root=S.bass[bar],ch=S.ch[bar],sty=S.sty;
 if(sty=='tango'){if(e==0||e==4)nt(mF(root),t0,sd*1.4,.11,'triangle',radG,.01);if(e==3||e==6)nt(mF(root+7),t0,sd*.9,.08,'triangle',radG,.01);
  if(e%2==0)for(const q of ch)nt(mF(q),t0,sd*.45,.022,'square',radG,.005);if(e==1||e==5)nzb(t0,.04,.03,'highpass',6000,radG);if(e%2)nzb(t0,.03,.018,'highpass',8500,radG);if(e==2||e==6)nt(mF(ch[2]+12),t0,sd*.3,.012,'triangle',radG,.003)}
 else if(sty=='humppa'){if(e==0)nt(mF(root),t0,sd*1.2,.12,'triangle',radG,.01);if(e==4)nt(mF(root-5),t0,sd*1.2,.1,'triangle',radG,.01);
  if(e==2||e==6){for(const q of ch)nt(mF(q),t0,sd*.5,.028,'square',radG,.005);nzb(t0,.05,.05,'bandpass',2500,radG,.8)}if(e%2)nzb(t0,.02,.02,'highpass',7000,radG)}
 else if(sty=='waltz'){if(e==0)nt(mF(root),t0,sd*1.8,.12,'triangle',radG,.01);if(e==2||e==4){for(const q of ch)nt(mF(q),t0,sd*.6,.024,'square',radG,.005);nzb(t0,.03,.02,'highpass',6500,radG)}if(e%2)nzb(t0,.025,.014,'highpass',8500,radG)}
 else{/* quickstep: bouncing bass on every beat, chord chops on the off-beats, brushed snare */
  if(e%2==0)nt(mF(root+[0,7,12,7][e>>1]),t0,sd*.9,.11,'triangle',radG,.01);
  if(e%2)for(const q of ch)nt(mF(q),t0,sd*.4,.02,'square',radG,.004);
  if(e==2||e==6)nzb(t0,.09,.045,'bandpass',3000,radG,.7);nzb(t0,.02,.018,'highpass',7500,radG)}
 const mel=S.mel[bar],q=mel[e];if(q){let n=1;while(e+n<S.per&&!mel[e+n])n++;if(bar==3||bar==7)n=Math.min(n,4);lead(S.ins,q,t0,sd*n*.95)}}
/* garage radio rock: "NORTHERN STEEL", 144 BPM in E minor, eighth-note grid, 32 bars:
   intro riff (4) - verse riff (8) - chorus C-D-E-E with a lead hook (8) - half-time bridge (4) - chorus (8) */
/* the three rock songs are built to sound different from each other:
   NORTHERN STEEL - mid-tempo hard rock, riff verses and a lead hook (rockStep)
   SAUNA THUNDER  - fast, bright punk rock in D major: downstroked eighths, a sung-style melody, a stop-time break (punkStep)
   RÖÖPERI        - galloping heavy metal in E minor: da-da-dum rhythm on guitars, bass and kick, twin leads a third apart (gallopStep)
   JÄRVILAPSET    - fast melodic death metal in E harmonic minor: double kick, tremolo guitars, keyboard arpeggios and a
                    guitar-against-keyboard solo duel (deathStep) */
const RKS=[{n:'NORTHERN STEEL',bpm:144,tr:0,solo:[[76,79,81,79,76,74,76,79],[81,83,86,83,81,79,81,83],[86,0,83,81,79,81,83,86],[88,0,0,86,83,81,79,76]],lift:1,riff:[[0,0,0,3,0,0,5,3],[0,0,0,3,0,0,-2,-2]],ch:[36,38,40,40],br:[36,38,36,35],
  lead:[[67,0,67,69,71,0,69,67],[69,0,69,71,74,0,71,69],[71,0,74,0,76,0,74,71],[71,0,0,0,67,0,64,0]]},
 {n:'SAUNA THUNDER',bpm:186,tr:0,feel:'punk',
  vch:[38,38,43,45],cch:[35,43,38,45],
  vmel:[[62,0,62,0,64,0,66,0],[66,0,64,0,62,0,0,0],[67,0,67,0,66,0,64,0],[64,0,0,0,61,0,0,0]],
  cmel:[[71,0,71,0,74,0,71,69],[67,0,0,0,66,67,69,0],[66,0,66,0,69,0,66,64],[64,0,0,0,0,0,0,0]]},
 {n:'RÖÖPERI',bpm:172,tr:0,feel:'gallop',
  vch:[40,40,36,38],cch:[36,38,40,40],br:[36,38,40,40],
  il:[[76,78,79,78,76,74,76,71],[72,74,76,74,72,71,72,67],[74,76,78,76,74,72,74,71],[76,0,0,0,79,78,76,74]],
  cl:[[79,0,79,78,76,0,74,0],[78,0,78,76,74,0,71,0],[76,78,79,81,83,0,81,79],[78,0,0,0,76,0,0,0]],
  solo:[[83,81,79,78,79,81,83,86],[88,86,83,81,83,0,79,0],[81,79,78,76,78,79,81,83],[84,0,83,0,81,0,79,78]]},
 {n:'JÄRVILAPSET',bpm:184,tr:0,feel:'death',
  vch:[40,40,36,35],cch:[45,40,36,35],
  /* chord tones for the keyboard arpeggios, by root */arp:{40:[64,67,71,76],36:[60,64,67,72],35:[63,66,71,75],45:[57,60,64,69]},
  cl:[[81,0,79,0,76,0,72,0],[76,0,79,0,83,0,79,76],[79,0,76,0,72,0,76,79],[78,0,75,0,71,0,0,0]]}];
/* a third above a note of E harmonic minor (with D sharp), for JÄRVILAPSET */
const HM_THIRD=m=>{const sc=[0,2,3,5,7,8,11],pc=((m-64)%12+12)%12;let i=sc.indexOf(pc);if(i<0)return m+3;const j=i+2;return m+(sc[j%7]+(j>=7?12:0))-sc[i]};
/* E harmonic minor from E2 up, for the solo runs */const HM_SC=[];for(let o=0;o<5;o++)for(const v of[0,2,3,5,7,8,11])HM_SC.push(52+o*12+v);
/* a diatonic third above a note of E minor, for the twin leads */
const EM_THIRD=m=>{const sc=[0,2,3,5,7,8,10],pc=((m-64)%12+12)%12;let i=sc.indexOf(pc);if(i<0)return m+3;const j=i+2;return m+(sc[j%7]+(j>=7?12:0))-sc[i]};
let rkSong=(Math.random()*RKS.length)|0;
function pchord(root,t0,dur,v){for(const iv of[0,7,12])nt(mF(root+iv),t0,dur,v,'sawtooth',rockDist,.004,(Math.random()-.5)*10)}
function rkLead(m,t0,dur){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=6;lg.gain.value=dur>.3?18:4;l.connect(lg);
 for(const[ty,d,v]of[['square',-6,.03],['sawtooth',6,.025]]){const o=nt(mF(m),t0,dur,v,ty,rockG,.01,d);lg.connect(o.detune)}l.start(t0);l.stop(t0+dur+.05)}
function rockStep(st,t0,sd){const S=RKS[rkSong];if(S.feel=='punk')return punkStep(S,st,t0,sd);if(S.feel=='gallop')return gallopStep(S,st,t0,sd);if(S.feel=='death')return deathStep(S,st,t0,sd);const T=S.tr,bar=(st>>3)%32,e=st&7,sec=bar<4?'in':bar<12?'v':bar<20?'c':bar<24?'b':'c',fill=bar%8==7&&e>=4;
 /* drums */
 if(sec!='in'||bar>=2){const half=sec=='b'&&!S.solo;
  if(!fill){if(half?e==0:(e==0||e==3||e==4&&bar%2))kick(t0,.6,rockG);if(half?e==4:(e==2||e==6)){nzb(t0,.16,.26,'bandpass',1900,rockG,.8);nt(200,t0,.08,.1,'triangle',rockG)}}
  else if(S.solo){/* tom fill rolling down */const f=[220,220,180,180][e-4];nt(f,t0,.14,.16,'sine',rockG);nt(f*.98,t0+sd*.5,.12,.12,'sine',rockG);nzb(t0,.05,.08,'bandpass',900,rockG,.8)}
  else{nzb(t0,.1,.12+e*.03,'bandpass',1500+e*120,rockG,.8);nt(160+e*15,t0,.07,.07,'triangle',rockG)}
  nzb(t0,.03,sec=='c'?.07:.05,'highpass',sec=='c'?6000:8000,rockG)}
 else if(e%2==0)nzb(t0,.03,.04,'highpass',8000,rockG);
 if(e==0&&(bar==4||bar==12||bar==24||bar==20))nzb(t0,1.4,.22,'highpass',4500,rockG);
 /* guitars + bass */
 if(sec=='c'){const r=S.ch[bar%4]+T;if(e==0||e==3||e==6)pchord(r+12,t0,sd*(e==6?2:3),.05);nt(mF(r),t0,sd*.85,.15,'sawtooth',rockG,.005);
  const m=S.lead[bar%4][e];if(m){let n=1;while(e+n<8&&!S.lead[bar%4][e+n])n++;rkLead(m+12+T,t0,sd*n*.95);/* the last chorus: a second guitar a third above, in key */if(S.lift&&bar>=28)rkLead(EM_THIRD(m)+12+T,t0,sd*n*.95)}}
 else if(sec=='b'&&S.solo){/* the solo over the bridge chords */const r=S.br[bar%4]+T;if(e==0||e==3||e==6)pchord(r+12,t0,sd*(e==6?2:3),.04);nt(mF(r),t0,sd*.85,.15,'sawtooth',rockG,.005);
  const L=S.solo[bar%4],m=L[e];if(m){let n=1;while(e+n<8&&!L[e+n])n++;rkLead(m+T,t0,sd*n*.95)}}
 else if(sec=='b'){const r=S.br[bar%4]+T;if(e==0)pchord(r+12,t0,sd*7,.045);if(e%2==0)nt(mF(r),t0,sd*1.7,.14,'sawtooth',rockG,.005)}
 else{const R=S.riff[(bar>>1)&1],s=R[e]+T,acc=R[e]!=0||e==0;pchord(40+12+s,t0,acc?sd*.9:sd*.35,acc?.055:.035);if(sec=='v')nt(mF(40+s),t0,sd*.8,.15,'sawtooth',rockG,.005);
  /* second half of the verse: a palm-muted gallop and a lick at the end of every other bar */if(S.solo&&sec=='v'&&bar>=8){if(!acc)pchord(40+12+T,t0+sd*.5,sd*.2,.03);if(bar%2&&e>=5){rkLead([76,74,71][e-5]+T,t0,sd*.9)}}}}
function rkHold(L,e){let n=1;while(e+n<8&&!L[e+n])n++;return n}
/* SAUNA THUNDER: punk rock. Every eighth a downstroke, kick on 1 and 3, snare on 2 and 4, open hats all the way */
function punkStep(S,st,t0,sd){const bar=(st>>3)%32,e=st&7,sec=bar<2?'in':bar<12?'v':bar<20?'c':bar<24?'b':'c',ch=sec=='c'?S.cch:S.vch,r=ch[bar%4],fill=bar%4==3&&e>=6;
 if(sec=='b'){/* stop-time: everyone hits together on the one and the "and" of two */if(e==0||e==3){kick(t0,.7,rockG);pchord(r+12,t0,sd*.5,.06);nt(mF(r),t0,sd*.6,.17,'sawtooth',rockG,.005);nzb(t0,.12,.2,'bandpass',1900,rockG,.8)}if(bar==23&&e>=4)nzb(t0,.09,.12+e*.02,'bandpass',1700,rockG,.8);return}
 if(sec!='in'||bar==1){if(!fill){if(e%4==0)kick(t0,.62,rockG);if(e%4==2){nzb(t0,.14,.25,'bandpass',2100,rockG,.8);nt(220,t0,.06,.09,'triangle',rockG)}}else nzb(t0,.08,.15,'bandpass',2000,rockG,.8);
  nzb(t0,.06,sec=='c'?.09:.06,'highpass',sec=='c'?5000:7000,rockG)}
 if(e==0&&(bar==2||bar==12||bar==24))nzb(t0,1.2,.24,'highpass',4200,rockG);
 /* guitars: palm-muted first half of each verse, wide open in the chorus */const mute=sec=='v'&&bar<8;pchord(r+12,t0,sd*(mute?.3:.85),mute?.04:.05);if(sec!='in')nt(mF(r),t0,sd*.8,.15,'sawtooth',rockG,.005);
 const M=sec=='c'?S.cmel:sec=='v'?S.vmel:null;if(M){const L=M[bar%4],m=L[e];if(m)rkLead(m+(sec=='c'?12:0),t0,sd*rkHold(L,e)*.9)}}
/* RÖÖPERI: the gallop. Each beat is an eighth and two sixteenths on guitars, bass and (in the chorus) the kick */
function gallop(t0,sd,e,f){if(e%2==0)f(t0,sd*.85);else{f(t0,sd*.42);f(t0+sd*.5,sd*.42)}}
function gallopStep(S,st,t0,sd){const bar=(st>>3)%32,e=st&7,sec=bar<4?'in':bar<12?'v':bar<20?'c':bar<24?'b':'c',fill=bar%8==7&&e>=4;
 const r=(sec=='c'?S.cch:sec=='b'?S.br:S.vch)[bar%4];
 if(sec!='in'||bar>=2){if(!fill){if(sec=='c')gallop(t0,sd,e,t=>kick(t,.5,rockG));else if(e%2==0)kick(t0,.55,rockG);if(e==2||e==6){nzb(t0,.15,.26,'bandpass',1800,rockG,.8);nt(190,t0,.08,.1,'triangle',rockG)}}
   else{const f=[240,200,170,140][e-4];nt(f,t0,.14,.17,'sine',rockG);nt(f*.97,t0+sd*.5,.12,.13,'sine',rockG)}
  nzb(t0,.03,.06,'highpass',sec=='c'?5500:8000,rockG)}
 if(e==0&&(bar==4||bar==12||bar==20||bar==24))nzb(t0,1.5,.24,'highpass',4200,rockG);
 /* guitars and bass gallop on the chord root */gallop(t0,sd,e,(t,d)=>{pchord(r+12,t,d,.045);if(sec!='in'||bar>=2)nt(mF(r),t,d*.95,.15,'sawtooth',rockG,.004)});
 /* twin leads: the intro tune over the intro and the second half of each verse, the hook in the chorus, a solo over the bridge */
 const L=sec=='c'?S.cl[bar%4]:sec=='b'?S.solo[bar%4]:(sec=='in'||bar>=8)?S.il[bar%4]:null;if(L){const m=L[e];if(m){const d=sd*rkHold(L,e)*.95;rkLead(m,t0,d);if(sec!='b'||bar>=22)rkLead(EM_THIRD(m),t0,d)}}}
/* JÄRVILAPSET: a bright, glassy keyboard (two detuned squares) against the guitars */
function rkKeys(m,t0,dur,v){for(const d of[-7,7])nt(mF(m),t0,dur,v||.022,'square',rockG,.004,d)}
function deathStep(S,st,t0,sd){const bar=(st>>3)%32,e=st&7,sec=bar<4?'in':bar<12?'v':bar<20?'c':bar<24?'b':'c',h=sd*.5,fill=bar%8==7&&e>=6;
 const r=(sec=='c'?S.cch:S.vch)[bar%4],A=S.arp[r],full=sec!='in'||bar>=2;
 /* drums: double kick on every sixteenth, snare on 2 and 4 (every eighth in the chorus: a blast) */
 if(full){if(!fill){kick(t0,.4,rockG);kick(t0+h,.36,rockG);if(sec=='c'||e==2||e==6){nzb(t0,.11,sec=='c'?.2:.26,'bandpass',2000,rockG,.8);nt(210,t0,.06,.08,'triangle',rockG)}}
  else{nzb(t0,.07,.18,'bandpass',1600+e*200,rockG,.8);nzb(t0+h,.07,.18,'bandpass',1800+e*200,rockG,.8)}
  nzb(t0,.03,.05,'highpass',sec=='c'?5200:8500,rockG)}
 if(e==0&&(bar==2||bar==4||bar==12||bar==20||bar==24))nzb(t0,1.4,.24,'highpass',4200,rockG);
 /* guitars tremolo-pick the chord in sixteenths, the bass follows */if(full){for(const tt of[t0,t0+h]){pchord(r+12,tt,h*.8,.04);nt(mF(r),tt,h*.9,.13,'sawtooth',rockG,.003)}}
 /* keyboard: sixteenth arpeggios up and down the chord in the intro and verses */
 if(sec=='in'||sec=='v'){const P=[0,1,2,3,2,1];for(let k=0;k<2;k++){const i=e*2+k;rkKeys(A[P[i%6]]+12,t0+k*h,h*.9,.02)}}
 /* chorus: guitars in thirds on the hook, the keyboard holds the chord */
 if(sec=='c'){const L=S.cl[bar%4],m=L[e];if(m){const d=sd*rkHold(L,e)*.95;rkLead(m,t0,d);rkLead(HM_THIRD(m),t0,d)}if(e==0)for(const n of A)rkKeys(n+12,t0,sd*7.5,.01)}
 /* the duel over the bridge: two bars of guitar, two bars of keyboard, both running down and up the scale in sixteenths */
 if(sec=='b'){const g=bar<22,top=HM_SC.indexOf(83)+(bar%2?2:0);for(let k=0;k<2;k++){const i=e*2+k,step=i<8?top-i:top-8+(i-8),m=HM_SC[Math.max(0,step)];if(g)rkLead(m,t0+k*h,h*.9);else rkKeys(m+12,t0+k*h,h*.9,.024)}}}
/* rap channel: "SISU FLOW", 92 BPM boom-bap. Dusty electric-piano loop Am7-Am7-Fmaj7-E7, swung 16ths,
   vinyl crackle and a rapper in made-up syllables: lines end on a rhyme vowel, hook shouts SI-SU RAL-LY.
   32 bars: intro 4 - verse 12 - hook 4 - verse 8 - hook 4 */
/* second song "TALVI FLOW": 86 BPM, Dm7-Gm7-Bbmaj7-A7, the same flow over a darker loop */
const RAPS=[{n:'SISU FLOW',bpm:92,ch:[[57,60,64,67],[57,60,64,67],[53,57,60,64],[52,56,59,62]],b:[33,33,29,28]},
 {n:'TALVI FLOW',bpm:86,ch:[[57,60,62,65],[55,58,62,65],[53,57,58,62],[52,55,57,61]],b:[26,31,34,33]}];
let rapSong=(Math.random()*RAPS.length)|0;
const 
 RAP_FLOW=[[1,0,1,1,1,0,1,0,1,1,1,0,1,0,0,0],[0,0,1,0,1,1,1,0,1,0,1,1,1,0,0,0],[1,1,0,1,1,0,1,1,0,1,1,0,1,0,0,0],[0,1,1,1,0,1,1,1,0,1,1,1,1,0,1,0]],
 RAP_HOOK=[[1,0,0,1,0,0,1,0,1,0,0,0,0,0,0,0],[1,0,0,1,0,0,1,0,1,0,0,0,1,0,1,0]];
let rapG=null,rapRhyme=0;
function rapSyl(t,f0,d,v,vol){const o=AC.createOscillator(),gg=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*.9,t+d);
 gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(vol,t+.01);gg.gain.setValueAtTime(vol*.85,t+d*.7);gg.gain.linearRampToValueAtTime(0,t+d);
 for(const[fq,q,a]of[[v[0],7,1],[v[1],10,.6]]){const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=fq;bp.Q.value=q;const ga=AC.createGain();ga.gain.value=a*1.6;o.connect(bp);bp.connect(ga);ga.connect(gg)}
 gg.connect(rapG);o.start(t);o.stop(t+d+.02)}
function rapStep(st,t0,sd){const bar=(st>>4)%32,e=st&15,sec=bar<4?'in':bar<16?'v':bar<20?'h':bar<28?'v':'h',bi=bar%4,t=t0+(e&1?sd*.16:0);
 /* drums */const brk=sec=='in'&&bar<2;
 if(!brk){if(e==0||e==10&&bi%2==0||e==7&&bi%2==1||e==14&&bi==3)kick(t,.75,rapG);
  if(e==4||e==12){nzb(t,.14,.3,'bandpass',1800,rapG,.7);nt(190,t,.07,.12,'triangle',rapG);if(e==12&&bi==3)nzb(t+sd*2,.1,.15,'bandpass',2000,rapG,.7)}
  if(e%2==0)nzb(t,.025,e%4==2?.06:.04,'highpass',7500,rapG);if(e==14&&bi%2)nzb(t,.18,.05,'highpass',6000,rapG)}
 if(Math.random()<.35)nzb(t0+Math.random()*sd,.004,.05,'highpass',3000,rapG);
 /* keys and sub bass */
 const ch=RAPS[rapSong].ch[bi];if(e==0||e==6&&bi<2||e==11){const L=e==0?sd*5.5:sd*2.5;for(const m of ch){nt(mF(m),t,L,.03,'sine',rapG,.01);nt(mF(m+12),t,L*.6,.008,'triangle',rapG,.01)}}
 if(!brk&&(e==0||e==10&&bi%2==0||e==7&&bi%2==1))nt(mF(RAPS[rapSong].b[bi]+12),t,sd*(e==0?5:3),.2,'sine',rapG,.01);
 if(sec=='in'&&bar==3&&e>=8&&e%2==0){/* scratch */const s=AC.createBufferSource();s.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type='bandpass';f.Q.value=4;f.frequency.setValueAtTime(600,t);f.frequency.exponentialRampToValueAtTime(e%4?2600:300,t+sd*.9);
  const gg=AC.createGain();gg.gain.setValueAtTime(.25,t);gg.gain.linearRampToValueAtTime(0,t+sd*.9);s.connect(f);f.connect(gg);gg.connect(rapG);s.start(t);s.stop(t+sd)}
 /* vocals */
 if(sec=='v'){const F=RAP_FLOW[(bar*3+(bar>>2))%4];if(e==0&&bi%2==0)rapRhyme=(Math.random()*VOW.length)|0;
  if(F[e]){let n=1;while(e+n<16&&!F[e+n]&&n<2)n++;const end=!F.slice(e+1).some(x=>x),acc=e%4==0||end,v=end?VOW[rapRhyme]:VOW[(Math.random()*VOW.length)|0];
   if(Math.random()<.4)nzb(t,.03,.1,'highpass',3500,rapG,1.2);rapSyl(t,(acc?124:108)*(1+(Math.random()-.5)*.05),sd*n*(end?1.1:.85),v,acc?.5:.4)}}
 else if(sec=='h'){const H=RAP_HOOK[bar%2],k=H.slice(0,e+1).filter(x=>x).length-1;
  if(H[e]){const v=VOW[[2,4,0,2,0,2][k%6]];for(const[f,vo]of[[150,.5],[118,.35],[300,.15]])rapSyl(t,f,sd*1.6,v,vo);nzb(t,.04,.12,'highpass',3500,rapG,1.2)}}}
/* reggae channel: 16th grid, 32 bars: intro 4 (skank, drums from bar 2) - verse 12 - chorus 8 - dub 4 - chorus 4.
   One-drop or steppers drums, a deep round bass line, off-beat skank chops, organ bubble, melodica or horns on the hook,
   and in the dub section the band drops out to bass and drums with everything else thrown into the echo. */
const REGS=[
 {n:'SISU SUNSHINE',bpm:76,dr:'onedrop',ld:'melodica',ch:[[45,0],[50,0],[52,0],[50,0]],bs:[[0,0,4],[6,7,2],[8,12,2],[10,7,2],[14,4,2]],
  mel:[[[0,76,4],[4,73,2],[6,76,2],[8,78,4],[12,76,4]],[[0,74,6],[6,73,2],[8,71,4],[12,69,4]],[[0,71,4],[4,73,2],[6,76,2],[8,80,6],[14,78,2]],[[0,76,8],[8,74,4],[12,73,4]],
       [[0,76,4],[4,73,2],[6,76,2],[8,81,4],[12,80,4]],[[0,78,6],[6,76,2],[8,74,4],[12,73,4]],[[0,71,4],[4,74,4],[8,76,4],[12,80,4]],[[0,81,12]]]},
 {n:'KAAMOS DUB',bpm:68,dr:'onedrop',ld:'melodica',dub:1,ch:[[45,1],[50,1],[45,1],[52,1]],bs:[[0,0,6],[6,3,2],[8,7,4],[12,5,2],[14,3,2]],
  mel:[[[0,76,6],[6,74,2],[8,72,4],[12,69,4]],[[0,74,4],[4,77,4],[8,76,4],[12,74,4]],[[0,72,6],[6,74,2],[8,76,4],[12,72,4]],[[0,71,8],[12,74,4]],
       [[0,76,4],[4,79,4],[8,81,6],[14,79,2]],[[0,77,6],[6,76,2],[8,74,8]],[[0,72,4],[4,74,4],[8,76,4],[12,79,4]],[[0,76,12]]]},
 {n:'LAPLAND ROOTS',bpm:80,dr:'steppers',ld:'horns',ch:[[48,0],[53,0],[55,0],[53,0]],bs:[[0,0,3],[4,7,2],[6,12,2],[8,0,3],[12,4,2],[14,7,2]],
  mel:[[[0,72,2],[2,76,2],[4,79,4],[8,76,2],[10,77,2],[12,76,4]],[[0,77,4],[4,76,2],[6,74,2],[8,72,8]],[[0,74,2],[2,76,2],[4,79,4],[8,81,4],[12,79,4]],[[0,77,6],[6,76,2],[8,74,8]],
       [[0,72,2],[2,76,2],[4,79,4],[8,84,4],[12,83,4]],[[0,81,4],[4,79,4],[8,77,4],[12,76,4]],[[0,74,4],[4,76,4],[8,77,4],[12,79,4]],[[0,84,12]]]}];
let regSong=(Math.random()*REGS.length)|0,regG=null,regDly=null,regLp=null;
function regInit(){if(regG)return;regG=AC.createGain();regG.gain.value=0;regG.connect(radIn);
 regDly=AC.createDelay(1.5);const fb=AC.createGain(),wet=AC.createGain(),hp=AC.createBiquadFilter();fb.gain.value=.48;wet.gain.value=.55;hp.type='highpass';hp.frequency.value=300;
 regDly.connect(hp);hp.connect(fb);fb.connect(regDly);regDly.connect(wet);wet.connect(regG);
 regLp=AC.createBiquadFilter();regLp.type='lowpass';regLp.frequency.value=2200;regLp.Q.value=.8;regLp.connect(regG)}
function regSet(){if(regDly)regDly.delayTime.setValueAtTime(60/REGS[regSong].bpm*.75,AC.currentTime)}
function regLead(m,t0,dur,v,horns){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=5.2;lg.gain.value=dur>.4?14:3;l.connect(lg);
 const V=horns?[['sawtooth',-7,v],['sawtooth',7,v],['sawtooth',-1200,v*.6]]:[['square',-4,v],['sawtooth',5,v*.7]];
 for(const[ty,d,vv]of V){const o=nt(mF(m),t0,dur,vv,ty,regLp,horns?.02:.035,d);lg.connect(o.detune);const o2=nt(mF(m),t0,dur,vv*.5,ty,regDly,.03,d);lg.connect(o2.detune)}l.start(t0);l.stop(t0+dur+.05)}
function regStep(st,t0,sd){const S=REGS[regSong],bar=(st>>4)%32,e=st&15,sec=bar<4?'in':bar<16?'v':bar<24?'c':bar<28?'dub':'c',t=t0+(e&1?sd*.14:0),
  C=S.ch[bar%4],R=C[0],tri=C[1]?[0,3,7]:[0,4,7],fill=bar%8==7&&e>=12,dub=sec=='dub';
 /* drums */
 if(sec!='in'||bar>=2){const kicks=S.dr=='steppers'?e%4==0:e==8;if(kicks&&!fill)kick(t,.7,regG);
  if(e==8&&!fill){nzb(t,.05,.22,'bandpass',2800,regG,3);nt(820,t,.03,.06,'square',regG,.001);if(dub||S.dub&&bar%4==3)nzb(t,.05,.2,'bandpass',2800,regDly,3)}
  if(fill&&e%2==0){nzb(t,.05,.12+(e-12)*.03,'bandpass',2600,regG,3);nt(300-(e-12)*20,t,.1,.1,'sine',regG)}
  if(!(dub&&bar<26)){if(e%2==0)nzb(t,.025,e%4==2?.06:.03,'highpass',9000,regG);if(e==14&&bar%2)nzb(t,.12,.04,'highpass',7000,regG)}}
 /* bass: deep sine with a little edge on top so it carries on small speakers */
 if(sec!='in'||bar>=2){const b=S.bs.find(n=>n[0]==e);if(b){const m=R-12+b[1];nt(mF(m),t,sd*b[2]*.9,dub?.3:.24,'sine',regG,.01);nt(mF(m+12),t,sd*b[2]*.8,.035,'triangle',regG,.01)}}
 /* skank on the off-beats */
 if(e==4||e==12){if(!dub){for(const q of tri){nt(mF(R+12+q),t,sd*.55,.022,'square',regLp,.002);nt(mF(R+12+q),t,sd*.55,.03,'triangle',regG,.002)}nzb(t,.03,.05,'bandpass',2200,regG,2)}
  else if(e==4&&bar%2==0)for(const q of tri)nt(mF(R+12+q),t,sd*.5,.03,'square',regDly,.002)}
 /* organ bubble */
 if(!dub&&sec!='in'&&(e==6||e==7||e==14||e==15)){const q=tri[e%2?1:2]+(e%2?12:0);nt(mF(R+12+q),t,sd*.5,.016,'sine',regG,.004)}
 /* the hook: full in the chorus, answering phrases in the second half of the verse */
 const ML=S.mel[bar%8],m=ML.find(n=>n[0]==e);
 if(m&&(sec=='c'||(sec=='v'&&bar>=8&&bar%2)))regLead(m[1],t,sd*m[2]*.95,sec=='c'?.03:.02,S.ld=='horns');
 /* dub siren at the top of the dub section */
 if(dub&&bar==24&&e==0){const o=AC.createOscillator(),gg=AC.createGain(),lf=AC.createOscillator(),lg=AC.createGain();o.type='sine';o.frequency.setValueAtTime(500,t);o.frequency.exponentialRampToValueAtTime(1300,t+sd*12);
  lf.frequency.value=7;lg.gain.value=60;lf.connect(lg);lg.connect(o.frequency);gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.05,t+.1);gg.gain.linearRampToValueAtTime(0,t+sd*14);o.connect(gg);gg.connect(regDly);gg.connect(regG);o.start(t);o.stop(t+sd*15);lf.start(t);lf.stop(t+sd*15)}}
/* ---- title + race music: 90s console-racer acid / breakbeat / jungle ----
   one small synth engine, several songs. Each song loops a 32-bar arrangement:
   bars 0-7 drums + bass, 8-15 + stabs, 16-23 + lead hook, 24-31 breakdown, then the next song. */
let acG=null,acBass=null,acDly=null,acLast=null,psSong=0,psNow=null;
const AMEN={K:[[0,2,10,11],[0,2,10]],S:[[4,7,9,12,15],[4,7,9,12,14]],GH:[7,9,14,15]},
 FUNK={K:[[0,6,8,11],[0,3,8,10]],S:[[4,12],[4,12,15]],GH:[15]},
 TWOSTEP={K:[[0,10],[0,7,10]],S:[[4,12],[4,12]],GH:[]},
 BIGBEAT={K:[[0,3,8],[0,3,8,14]],S:[[4,12],[4,12]],GH:[]},
 FOUR={K:[[0,4,8,12],[0,4,8,12]],S:[[4,12],[4,12]],GH:[]},
 WAVE={K:[[0,8],[0,8,10]],S:[[4,12],[4,12]],GH:[]},
 /* disco: four on the floor, a clap on 2 and 4 and an open hi-hat between every kick */
 DISCO={K:[[0,4,8,12],[0,4,8,12]],S:[[4,12],[4,12]],GH:[],OH:1};
/* bass: [semitone, accent, slide] per 16th (acid) or [semitone, length in steps] (reese); null = rest.
   'pulse' (16th saw pulses) and 'oct' (bouncing octaves) need no pattern. q: 1 = major chord for that bar.
   mel: [step, midi, length] per bar, played as the lead in the sections listed in melSec.
   theme: plays a song built like the title theme (see themeStep). */
const PS_SONGS=[
 {n:'NEON HIGHWAY 1991',bpm:112,root:45,dr:WAVE,hat:16,bass:'pulse',cut:[380,1500],gate:1,
  tr:[0,-4,3,-2],q:[0,1,1,1],stab:'pad',padTy:'sawtooth',melSec:[1,2],
  mel:[[[0,76,6],[6,74,2],[8,72,4],[12,69,4]],[[0,72,6],[6,74,2],[8,76,8]],[[0,79,6],[6,76,2],[8,72,4],[12,76,4]],[[0,74,12],[12,71,4]],
       [[0,76,6],[6,74,2],[8,72,4],[12,76,4]],[[0,81,6],[6,79,2],[8,77,4],[12,76,4]],[[0,79,4],[4,76,4],[8,72,4],[12,76,4]],[[0,74,8],[8,79,8]]]},
 {n:'AURORA COAST',bpm:104,root:41,dr:WAVE,hat:16,bass:'pulse',cut:[300,1300],gate:1,
  tr:[0,-4,-2,-7],q:[0,1,1,0],stab:'pad',padTy:'sawtooth',melSec:[1,2],
  mel:[[[0,72,4],[4,75,4],[8,77,6],[14,75,2]],[[0,73,6],[6,72,2],[8,68,8]],[[0,70,4],[4,72,4],[8,75,4],[12,79,4]],[[0,77,8],[8,73,4],[12,72,4]],
       [[0,80,6],[6,79,2],[8,77,4],[12,75,4]],[[0,77,6],[6,73,2],[8,72,4],[12,73,4]],[[0,75,4],[4,79,4],[8,82,8]],[[0,77,12],[12,72,4]]]},
 {n:'SISU SPIRIT',bpm:146,theme:{root:[40,48,43,38],ch:[[55,59,64],[55,60,64],[55,59,62],[54,57,62]],
  A:[[[0,71,4],[4,76,4],[8,79,6],[14,78,2]],[[0,76,6],[6,72,2],[8,76,4],[12,79,4]],[[0,74,4],[4,79,4],[8,83,6],[14,81,2]],[[0,78,8],[8,74,4],[12,78,4]],
     [[0,71,4],[4,76,4],[8,79,6],[14,78,2]],[[0,76,6],[6,79,2],[8,84,4],[12,83,4]],[[0,83,4],[4,81,4],[8,79,4],[12,78,4]],[[0,79,6],[6,78,2],[8,76,8]]],
  B:[[[0,83,4],[4,81,2],[6,79,2],[8,83,8]],[[0,84,4],[4,83,2],[6,79,2],[8,76,8]],[[0,79,4],[4,83,4],[8,86,8]],[[0,86,6],[6,81,2],[8,78,4],[12,74,4]]]}},
 {n:'GRAVEL RUSH',bpm:128,root:40,dr:BIGBEAT,hat:8,bass:'acid',cut:[420,3200],dist:1,hoover:1,
  pat:[[[0,1,0],[0,0,0],null,[12,1,0],[0,0,0],null,[10,0,1],[12,0,0],[0,1,0],null,[0,0,0],[7,0,1],[5,1,0],null,[3,0,1],[0,0,0]],
       [[0,1,0],null,[0,0,0],[12,1,1],[10,0,0],[7,0,0],null,[0,0,0],[0,1,0],[3,0,1],[5,0,0],null,[7,1,0],[10,0,1],[12,1,0],null]],
  tr:[0,0,3,-2],stab:'saw',arp:[19,22,24,27,24,22,19,17],lead:'square'},
 {n:'TARMAC TRANCE',bpm:140,root:42,dr:TWOSTEP,hat:16,bass:'acid',cut:[300,1800],
  pat:[[null,null,[0,0,0],null,null,null,[0,1,0],null,null,null,[0,0,0],[12,0,1],null,null,[0,1,0],null],
       [null,null,[0,0,0],null,null,[12,1,0],[0,0,0],null,null,null,[3,0,0],[5,0,1],null,null,[7,1,0],null]],
  tr:[0,-4,-2,-5],q:[0,1,1,0],stab:'supersaw',arp:[24,31,27,36,24,31,27,34],lead:'sawarp',arpToo:1,oct:1,melSec:[1,2],
  /* F#m - D - E - C#m: a syncopated 3-3-2 anthem hook, answered an octave up the second time */
  mel:[[[0,73,3],[3,73,3],[6,76,2],[8,78,4],[12,76,2],[14,73,2]],[[0,74,3],[3,74,3],[6,73,2],[8,69,6],[14,71,2]],[[0,71,3],[3,71,3],[6,73,2],[8,76,4],[12,80,4]],[[0,80,6],[6,78,2],[8,76,4],[12,73,4]],
       [[0,73,3],[3,73,3],[6,76,2],[8,78,4],[12,76,2],[14,73,2]],[[0,74,3],[3,74,3],[6,78,2],[8,81,6],[14,78,2]],[[0,83,3],[3,81,3],[6,80,2],[8,76,4],[12,78,4]],[[0,80,8],[8,73,8]]]},
 {n:'TOUGE DRIFT EUROBEAT',bpm:156,root:38,dr:FOUR,hat:16,bass:'oct',cut:[500,2600],
  tr:[0,-4,-2,0],q:[0,1,1,0],stab:'supersaw',melSec:[1,2],
  mel:[[[0,74,2],[2,72,2],[4,74,2],[6,77,2],[8,74,2],[10,72,2],[12,69,4]],[[0,70,2],[2,72,2],[4,74,2],[6,77,2],[8,82,4],[12,81,2],[14,77,2]],
       [[0,79,2],[2,77,2],[4,76,2],[6,72,2],[8,76,2],[10,79,2],[12,84,4]],[[0,81,6],[6,77,2],[8,74,8]],
       [[0,74,2],[2,72,2],[4,74,2],[6,77,2],[8,74,2],[10,72,2],[12,69,4]],[[0,70,2],[2,74,2],[4,77,2],[6,82,2],[8,81,4],[12,79,2],[14,77,2]],
       [[0,76,2],[2,79,2],[4,84,4],[8,84,2],[10,82,2],[12,81,4]],[[0,81,4],[4,77,4],[8,74,8]]]},
 {n:'FROZEN FUNK',bpm:118,root:43,dr:FUNK,hat:16,bass:'acid',cut:[200,1500],
  pat:[[[0,1,0],null,null,[0,0,0],null,null,[12,0,1],[10,0,0],null,[7,1,0],null,[5,0,1],[3,0,0],null,[0,1,0],null],
       [[0,1,0],null,[0,0,0],null,[-2,0,1],[0,1,0],null,null,[3,0,0],null,[5,1,1],[7,0,0],null,[10,0,0],[12,1,0],null]],
  tr:[0,0,5,7],stab:'square',arp:[24,27,29,31,34,31,29,27],lead:'triangle'},
 /* ---- 80s synth: gated snares, pulsing bass, wide saw pads and a lead you can whistle ---- */
 {n:'POLAR NIGHT DRIVE',bpm:116,root:45,dr:WAVE,hat:16,bass:'pulse',cut:[340,1600],gate:1,
  tr:[0,-4,-7,-5],q:[0,1,0,1],stab:'pad',padTy:'sawtooth',melSec:[1,2],
  mel:[[[0,76,4],[4,72,2],[6,74,2],[8,76,6],[14,77,2]],[[0,77,4],[4,76,2],[6,72,2],[8,69,8]],[[0,74,4],[4,77,4],[8,81,6],[14,79,2]],[[0,80,8],[8,76,4],[12,71,4]],
       [[0,76,4],[4,72,2],[6,74,2],[8,76,4],[12,81,4]],[[0,81,6],[6,79,2],[8,77,4],[12,76,4]],[[0,77,4],[4,76,2],[6,74,2],[8,77,4],[12,74,4]],[[0,71,4],[4,76,4],[8,80,8]]]},
 {n:'KAAMOS LASER',bpm:124,root:40,dr:WAVE,hat:16,bass:'pulse',cut:[420,2000],gate:1,
  tr:[0,-4,-2,5],q:[0,1,1,0],stab:'square',melSec:[1,2],
  mel:[[[0,71,2],[2,74,2],[4,76,4],[8,79,4],[12,76,4]],[[0,76,2],[2,74,2],[4,72,4],[8,67,4],[12,72,4]],[[0,74,4],[4,78,4],[8,81,4],[12,78,4]],[[0,76,8],[8,72,4],[12,71,4]],
       [[0,71,2],[2,74,2],[4,76,4],[8,79,4],[12,83,4]],[[0,84,4],[4,83,2],[6,79,2],[8,76,8]],[[0,78,4],[4,81,4],[8,86,4],[12,83,4]],[[0,81,6],[6,79,2],[8,76,8]]]},
 {n:'VHS SUNSET',bpm:98,root:41,dr:WAVE,hat:16,bass:'pulse',cut:[280,1200],gate:1,
  tr:[0,-3,5,7],q:[1,0,1,1],stab:'pad',padTy:'sawtooth',melSec:[1,2],
  mel:[[[0,77,6],[6,76,2],[8,72,4],[12,69,4]],[[0,74,6],[6,72,2],[8,69,8]],[[0,70,4],[4,74,4],[8,77,4],[12,82,4]],[[0,79,12],[12,76,4]],
       [[0,77,6],[6,79,2],[8,81,4],[12,84,4]],[[0,81,6],[6,77,2],[8,74,8]],[[0,82,4],[4,81,4],[8,77,4],[12,74,4]],[[0,76,8],[8,79,4],[12,72,4]]]},
 /* ---- disco: octave bass, string-like saw stabs, claps and open hats ---- */
 {n:'SAUNA DISCO 1979',bpm:120,root:45,dr:DISCO,hat:16,bass:'oct',cut:[520,2400],funk:1,runs:1,cow:1,walk:1,build:1,lift:2,
  tr:[0,5,-2,3],q:[0,0,1,1],stab:'saw',melSec:[1,2],
  mel:[[[0,76,2],[2,76,2],[4,79,2],[6,76,2],[8,74,4],[12,72,4]],[[0,74,2],[2,74,2],[4,77,2],[6,74,2],[8,72,4],[12,69,4]],[[0,71,2],[2,74,2],[4,79,4],[8,74,4],[12,71,4]],[[0,72,8],[8,76,4],[12,79,4]],
       [[0,76,2],[2,76,2],[4,79,2],[6,76,2],[8,74,4],[12,81,4]],[[0,81,2],[2,81,2],[4,77,2],[6,74,2],[8,77,4],[12,74,4]],[[0,79,4],[4,83,4],[8,86,4],[12,83,4]],[[0,84,8],[8,79,8]]]},
 {n:'MIRRORBALL MIDNIGHT',bpm:124,root:38,dr:DISCO,hat:16,bass:'oct',cut:[480,2200],
  tr:[0,-4,-2,7],q:[0,1,1,1],stab:'supersaw',melSec:[1,2],
  mel:[[[0,74,3],[3,77,3],[6,81,2],[8,79,4],[12,77,4]],[[0,74,3],[3,77,3],[6,82,2],[8,81,4],[12,77,4]],[[0,79,3],[3,76,3],[6,72,2],[8,76,4],[12,79,4]],[[0,81,8],[8,76,4],[12,73,4]],
       [[0,74,3],[3,77,3],[6,81,2],[8,79,4],[12,77,4]],[[0,82,4],[4,81,4],[8,77,4],[12,74,4]],[[0,84,4],[4,79,4],[8,76,4],[12,79,4]],[[0,81,6],[6,79,2],[8,76,4],[12,73,4]]]},
 {n:'ITALO NIGHTS',bpm:122,root:40,dr:DISCO,hat:16,bass:'oct',cut:[460,2600],
  tr:[0,-4,3,-2],q:[0,1,1,1],stab:'pad',padTy:'sawtooth',melSec:[1,2],
  mel:[[[0,79,2],[2,78,2],[4,76,4],[8,71,4],[12,76,4]],[[0,79,2],[2,78,2],[4,76,4],[8,72,4],[12,76,4]],[[0,74,2],[2,76,2],[4,79,4],[8,83,4],[12,81,4]],[[0,78,8],[8,74,4],[12,81,4]],
       [[0,83,2],[2,81,2],[4,79,4],[8,76,4],[12,79,4]],[[0,84,4],[4,83,4],[8,79,4],[12,76,4]],[[0,79,2],[2,81,2],[4,83,4],[8,86,4],[12,83,4]],[[0,81,8],[8,78,8]]]},
 {n:'SISU RALLY THEME',bpm:140,theme:'title'}];
function initAcid(){acG=AC.createGain();acG.gain.value=0;/* split: straight to the speakers (race, title) or through the garage radio band */
 acMain=AC.createGain();acRad=AC.createGain();acRad.gain.value=0;acG.connect(acMain);acMain.connect(master);acG.connect(acRad);acRad.connect(radIn);
 const ws=AC.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*2.6)}ws.curve=cv;const bg=AC.createGain();bg.gain.value=.55;ws.connect(bg);bg.connect(acG);acBass=ws;
 acDly=AC.createDelay(1);acDly.delayTime.value=60/136*.75;const fb=AC.createGain();fb.gain.value=.38;const dl=AC.createBiquadFilter();dl.type='lowpass';dl.frequency.value=2400;const wet=AC.createGain();wet.gain.value=.45;
 acDly.connect(dl);dl.connect(fb);fb.connect(acDly);dl.connect(wet);wet.connect(acG)}
function psStart(i){psSong=((i%PS_SONGS.length)+PS_SONGS.length)%PS_SONGS.length;const S=PS_SONGS[psSong];if(acDly)acDly.delayTime.setValueAtTime(60/S.bpm*.75,AC.currentTime);psNow={n:S.n,f:fr}}
function acNote(m,t0,dur,acc,slide,cut,hard){const o=AC.createOscillator(),f=AC.createBiquadFilter(),gg=AC.createGain(),fq=mF(m);o.type=hard?'square':'sawtooth';
 if(slide&&acLast){o.frequency.setValueAtTime(acLast,t0);o.frequency.exponentialRampToValueAtTime(fq,t0+.06)}else o.frequency.setValueAtTime(fq,t0);acLast=fq;
 f.type='lowpass';f.Q.value=acc?17:12;const pk=Math.min(9000,cut*(acc?4.2:2.6));f.frequency.setValueAtTime(pk,t0);f.frequency.exponentialRampToValueAtTime(Math.max(120,cut*.7),t0+(acc?.22:.14));
 const v=(acc?.2:.13)*(hard?.7:1);gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(v,t0+.004);gg.gain.setValueAtTime(v,t0+dur*.8);gg.gain.exponentialRampToValueAtTime(.0001,t0+dur+(slide?.04:.01));
 o.connect(f);f.connect(gg);gg.connect(acBass);o.start(t0);o.stop(t0+dur+.08)}
/* reese: two detuned saws, slow filter wobble, long notes */
function reese(m,t0,dur,cut){const f=AC.createBiquadFilter(),gg=AC.createGain();f.type='lowpass';f.Q.value=3;f.frequency.setValueAtTime(cut*.6,t0);f.frequency.linearRampToValueAtTime(cut*1.5,t0+dur*.5);f.frequency.linearRampToValueAtTime(cut*.7,t0+dur);
 gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(.16,t0+.02);gg.gain.setValueAtTime(.16,t0+dur*.85);gg.gain.exponentialRampToValueAtTime(.0001,t0+dur+.05);
 for(const d of[-14,14]){const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=mF(m);o.detune.value=d;o.connect(f);o.start(t0);o.stop(t0+dur+.1)}
 const sb=AC.createOscillator(),sg=AC.createGain();sb.type='sine';sb.frequency.value=mF(m-12);sg.gain.setValueAtTime(0,t0);sg.gain.linearRampToValueAtTime(.18,t0+.02);sg.gain.setValueAtTime(.18,t0+dur*.85);sg.gain.exponentialRampToValueAtTime(.0001,t0+dur+.05);sb.connect(sg);sg.connect(acG);sb.start(t0);sb.stop(t0+dur+.1);
 f.connect(gg);gg.connect(acG)}
/* hoover: detuned saws dropping in pitch */
function hoover(m,t0){for(const d of[-20,0,20]){const o=AC.createOscillator(),gg=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(mF(m+7),t0);o.frequency.exponentialRampToValueAtTime(mF(m),t0+.35);o.detune.value=d;
 gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(.035,t0+.03);gg.gain.exponentialRampToValueAtTime(.0001,t0+1.4);o.connect(gg);gg.connect(acG);gg.connect(acDly);o.start(t0);o.stop(t0+1.5)}}
function sBass(m,t0,dur,cut,v){const o=AC.createOscillator(),f=AC.createBiquadFilter(),gg=AC.createGain();o.type='sawtooth';o.frequency.value=mF(m);f.type='lowpass';f.Q.value=5;
 f.frequency.setValueAtTime(cut*2.2,t0);f.frequency.exponentialRampToValueAtTime(cut,t0+dur);gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(v,t0+.004);gg.gain.setValueAtTime(v,t0+dur*.7);gg.gain.exponentialRampToValueAtTime(.0001,t0+dur+.02);
 o.connect(f);f.connect(gg);gg.connect(acG);o.start(t0);o.stop(t0+dur+.05)}
function acSnare(t0,v){nzb(t0,.16,.3*v,'bandpass',1800,acG,.7);nzb(t0,.06,.18*v,'highpass',5000,acG);nt(200,t0,.07,.12*v,'triangle',acG)}
const MINOR=[0,3,7],MINOR7=[0,3,7,10];
function psStep(st,t0,sd){const S=PS_SONGS[psSong];if(S.theme)return themeStep(st,t0,sd,S.theme=='title'?TH:S.theme);const e=st&15,bar=(st>>4)%32,b2=(st>>4)&1,sec=bar>>3,tr=S.tr[(st>>4)%4],fill=(bar&7)==7&&e>=8,brk=sec==3,R0=S.root+tr+(S.lift&&sec==2?S.lift:0);
 /* drums */
 if(!brk){const K=S.dr.K[b2],SN=S.dr.S[b2];
  if(K.includes(e)&&!fill)kick(t0,.6,acG);
  if(fill){if(e%2==0||e>=12)acSnare(t0,.45+(e-8)*.07)}else if(SN.includes(e)){acSnare(t0,S.dr.GH.includes(e)?.35:1);if(S.gate)nzb(t0,.3,.1,'bandpass',1400,acDly,.6)}
  if(S.hat==16)nzb(t0,.025,e%4==2?.07:.035,'highpass',8500,acG);else if(e%2==0)nzb(t0,.03,.06,'highpass',8000,acG);
  if(e==14||(S.hat==8&&e==6))nzb(t0,.16,.05,'highpass',7000,acG);
  if(S.dr.OH&&e%4==2&&!fill)nzb(t0,.14,.075,'highpass',6500,acG);if(S.dr.OH&&SN.includes(e))nzb(t0,.09,.12,'bandpass',1200,acG,1.2)}
 else if(e%4==0)nzb(t0,.05,.04,'highpass',8500,acG);
 if(brk&&S.build){if(bar>=29&&(e==4||e==12))nzb(t0,.09,.14,'bandpass',1200,acG,1.2);if(bar>=30&&e%4==0)kick(t0,.45,acG);if(bar==31&&e>=8)acSnare(t0,.3+(e-8)*.08);if(bar==31&&e==0)nzb(t0,1.9,.06,'bandpass',900,acDly,3)}
 /* disco extras */
 if(S.cow&&sec==2&&!fill&&(e==6||e==14)){nt(540,t0,.07,.04,'square',acG,.002);nt(800,t0,.07,.03,'square',acG,.002)}
 /* bass */
 const sw=.5-.5*Math.cos((st%256)/256*TAU),cut=brk?S.cut[0]*3+S.cut[1]*.6*Math.sin((st%128)/128*Math.PI):S.cut[0]+(S.cut[1]-S.cut[0])*sw*sw,P=S.pat?S.pat[(bar>>2)&1]:null,pt=P&&P[e];
 if(S.bass=='pulse'){if(!(brk&&e%4))sBass(R0+(e%8==6?12:0),t0,sd*.8,cut,.15)}
 else if(S.bass=='oct'){if(e%2==0&&!(fill&&e>=12)&&!(brk&&e%4))sBass(R0+(e%4==2?12:0),t0,sd*1.6,cut,.19);if(S.walk&&!brk&&!fill&&(e==7||e==15)&&bar>=4)sBass(R0+(e==7?10:7),t0,sd*.8,cut,.15)}
 else if(S.bass=='reese'){if(pt&&!(brk&&bar%2))reese(R0+pt[0],t0,sd*pt[1]*.98,cut)}
 else if(pt&&!(fill&&e>=12)){const nx=P[(e+1)&15],sl=nx&&nx[2];acNote(R0+pt[0],t0,sd*(sl?1.05:.55),pt[1],pt[2],cut,S.dist&&pt[1])}
 const maj=S.q&&S.q[(st>>4)%4],chd=maj?[0,4,7]:MINOR,PADC=maj?[0,4,7,11]:MINOR7;
 /* breakdown pad */
 if(brk&&e==0)for(const q of PADC)nt(mF(R0+24+q),t0,sd*15,.022,'sawtooth',acG,.4,(Math.random()-.5)*14);
 if(S.hoover&&e==0&&(bar==8||bar==16))hoover(R0+12,t0);
 /* stabs on the off-beats in sections 1 and 2 */
 if(sec==1||sec==2){if(S.stab=='pad'){const ty=S.padTy||'triangle',v=ty=='triangle'?1:.6,len=S.q?15:30;if(e==0&&(S.q||bar%2==0))for(const q of PADC){nt(mF(R0+24+q),t0,sd*len,.016*v,ty,acG,.6,ty=='triangle'?0:-8);nt(mF(R0+24+q),t0,sd*len,.012*v,ty,acDly,.6,7)}}
  else if(e==3||e==11||(e==14&&b2)){const ty=S.stab=='supersaw'||S.stab=='saw'?'sawtooth':'square',v=S.stab=='supersaw'?.018:.032;
   for(const q of chd){const n_=mF(R0+24+q);nt(n_,t0,sd*1.1,v,ty,acG,.003,(Math.random()-.5)*10);nt(n_,t0,sd*1.1,v*.7,ty,acDly,.003,8);if(S.stab=='supersaw'){nt(n_,t0,sd*1.1,v,ty,acG,.003,-18);nt(n_,t0,sd*1.1,v,ty,acG,.003,18)}}}}
 /* disco: chicken-scratch funk guitar on the 16ths, and a string run up into every new section */
 if(S.funk&&(sec==1||sec==2)){const F=[0,0,1,0,1,0,1,1,0,1,1,0,1,0,1,0];if(F[e]){const ch=maj?[4,7,12]:[3,7,12];for(const q of ch)nt(mF(R0+36+q),t0,sd*.22,.012,'square',acG,.001);nzb(t0,.02,.03,'bandpass',2600,acG,2)}}
 if(S.runs&&(bar&7)==7&&e>=8&&bar<31){const SC=[0,2,3,5,7,8,10,12],m=R0+24+SC[e-8];nt(mF(m),t0,sd*.9,.02,'sawtooth',acG,.004,-6);nt(mF(m+12),t0,sd*.9,.012,'sawtooth',acDly,.004,6)}
 /* lead hook: a written melody where the song has one, otherwise an arp in section 2 (16ths for the trance one, 8ths elsewhere) */
 if(S.mel){if(S.melSec.includes(sec)){const m=S.mel[bar%S.mel.length].find(n=>n[0]==e);if(m){thLead(m[1]+(S.lift&&sec==2?S.lift:0),t0,sd*m[2]*.95,sec==2?.03:.024);if(S.oct&&sec==2||S.lift&&sec==2)thLead(m[1]+12+(S.lift&&sec==2?S.lift:0),t0,sd*m[2]*.95,.011)}}}
 if(S.arpToo&&sec==2){/* chord-tone 16th arp under the hook, follows major/minor bars */const tn=[...chd,12],m=R0+24+tn[[0,2,1,3,0,2,1,2][(st+bar)&7]];nt(mF(m),t0,sd*.8,.009,'sawtooth',acG,.003);nt(mF(m),t0,sd*.8,.008,'sawtooth',acDly,.003)}
 else if(!S.mel&&sec==2){const every=S.lead=='sawarp'?1:2;if(e%every==every-1||every==1){const m=R0+S.arp[((st/every|0)+bar)%8]+12,ty=S.lead=='sawarp'?'sawtooth':S.lead,v=S.lead=='sawarp'?.014:.02;nt(mF(m),t0,sd*.8,v,ty,acG,.003);nt(mF(m),t0,sd*.8,v*.9,ty,acDly,.003)}}}
/* ---- title theme: "SISU RALLY", 140 BPM in A minor, Am-F-C-G.
   4-bar intro (pads + snare roll), A: the hook, B: the hook an octave up with stabs and arp, then a 4-bar breakdown and back to A ---- */
const TH_BPM=140,TH_ROOT=[45,41,48,43],TH_CH=[[57,60,64],[53,57,60],[55,60,64],[55,59,62]],
 /* melody per bar: [step, midi note, length in 16ths] */
 TH_A=[[[0,69,2],[2,72,2],[4,76,6],[10,74,2],[12,72,2],[14,74,2]],[[0,72,6],[6,69,2],[8,72,4],[12,77,4]],[[0,76,6],[6,72,2],[8,67,4],[12,72,4]],[[0,74,8],[8,71,4],[12,74,2],[14,79,2]],
  [[0,69,2],[2,72,2],[4,76,6],[10,74,2],[12,72,2],[14,74,2]],[[0,72,6],[6,69,2],[8,72,4],[12,77,4]],[[0,76,6],[6,79,2],[8,84,4],[12,83,4]],[[0,79,6],[6,77,2],[8,76,8]]],
 TH_B=[[[0,81,4],[4,79,2],[6,76,2],[8,79,8]],[[0,77,4],[4,76,2],[6,72,2],[8,77,8]],[[0,76,4],[4,79,4],[8,84,8]],[[0,83,6],[6,79,2],[8,74,4],[12,71,4]]],
 TH={root:TH_ROOT,ch:TH_CH,A:TH_A,B:TH_B};
function thLead(m,t0,dur,v){const f=AC.createBiquadFilter(),gg=AC.createGain();f.type='lowpass';f.Q.value=4;f.frequency.setValueAtTime(4200,t0);f.frequency.exponentialRampToValueAtTime(1600,t0+dur+.05);
 gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(v,t0+.01);gg.gain.setValueAtTime(v*.8,t0+dur*.85);gg.gain.exponentialRampToValueAtTime(.0001,t0+dur+.12);
 for(const d of[-9,9]){const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=mF(m);o.detune.value=d;
  /* a little vibrato on long notes */if(dur>.3){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=5.5;lg.gain.setValueAtTime(0,t0);lg.gain.linearRampToValueAtTime(14,t0+dur);l.connect(lg);lg.connect(o.detune);l.start(t0);l.stop(t0+dur+.15)}
  o.connect(f);o.start(t0);o.stop(t0+dur+.15)}
 const sq=AC.createOscillator(),sg=AC.createGain();sq.type='square';sq.frequency.value=mF(m-12);sg.gain.value=.35;sq.connect(sg);sg.connect(f);sq.start(t0);sq.stop(t0+dur+.15);
 f.connect(gg);gg.connect(acG);gg.connect(acDly)}
function themeStep(st,t0,sd,T){T=T||TH;if(st>=24*16)st=4*16+(st-4*16)%(20*16);const bar=st>>4,e=st&15,ci=bar%4,R0=T.root[ci],CH=T.ch[ci],intro=bar<4,sec=bar<12?'A':bar<20?'B':'D';
 if(intro){if(e==0)for(const q of CH)nt(mF(q),t0,sd*16,.02,'sawtooth',acG,.5,(Math.random()-.5)*16);if(e==0)nt(mF(R0),t0,sd*15,.08,'triangle',acG,.3);
  if(bar>=2&&e%4==0)nzb(t0,.03,.02+bar*.01,'highpass',8000,acG);if(bar==3&&(e%2==0||e>=8))acSnare(t0,.25+e*.04);if(bar==3&&e==0)hoover(R0+12,t0);return}
 if(sec=='D'){if(e==0){for(const q of CH){nt(mF(q+12),t0,sd*16,.018,'sawtooth',acG,.4,-12);nt(mF(q+12),t0,sd*16,.018,'sawtooth',acG,.4,12)}nt(mF(R0-12),t0,sd*15,.1,'sine',acG,.2)}
  const m=T.A[ci].find(n=>n[0]==e);if(m&&bar<23)thLead(m[1],t0,sd*m[2]*.95,.022);if(e%4==0)nzb(t0,.04,.03,'highpass',9000,acG);if(bar==23&&e>=4&&(e%2==0||e>=12))acSnare(t0,.3+e*.04);return}
 /* drums: big beat */
 if(e==0||e==8||(e==10&&bar%2)||(e==14&&bar%4==3))kick(t0,.62,acG);if(e==4||e==12)acSnare(t0,1);if(e==15&&bar%2)acSnare(t0,.3);
 nzb(t0,.025,e%4==2?.075:.035,'highpass',8500,acG);if(e==6||e==14)nzb(t0,.14,.05,'highpass',7000,acG);if(e==0&&ci==0)nzb(t0,.9,.06,'highpass',5000,acG);
 /* driving octave bass in 16ths */
 if(e%2==0||sec=='B')acNote(R0+(e%4==2?12:0),t0,sd*.55,e%8==0,0,sec=='B'?700:450);
 /* lead */
 const L=sec=='A'?T.A[(bar-4)%8]:T.B[ci],m=L.find(n=>n[0]==e);if(m)thLead(m[1],t0,sd*m[2]*.95,sec=='B'?.03:.034);
 if(sec=='B'){if(e==3||e==6||e==11)for(const q of CH){nt(mF(q),t0,sd*1.1,.022,'square',acG,.003,(Math.random()-.5)*10);nt(mF(q),t0,sd*1.1,.016,'square',acDly,.003,8)}
  if(e%2==1)nt(mF(CH[(st>>1)%3]+24),t0,sd*.7,.012,'triangle',acDly,.003);if(bar==12&&e==0)hoover(R0+12,t0)}}
/* ---- garage radio: several stations, one click tunes to the next ---- */
const psIdx=n=>PS_SONGS.findIndex(s=>s.n==n);
/* the cheerful ones, for the results screen */
const WIN_SONGS=['SAUNA DISCO 1979','ITALO NIGHTS','NEON HIGHWAY 1991','TOUGE DRIFT EUROBEAT'].map(psIdx).filter(i=>i>=0);
const RCH=[{n:'RADIO KAAMOS 94.2',k:'sch'},{n:'TEKNO FM 101.6',k:'tek',pl:['GRAVEL RUSH','TARMAC TRANCE','FROZEN FUNK','TOUGE DRIFT EUROBEAT'].map(psIdx)},
 {n:'NEON 88.8',k:'wave',pl:['NEON HIGHWAY 1991','AURORA COAST','POLAR NIGHT DRIVE','KAAMOS LASER','VHS SUNSET'].map(psIdx)},
 {n:'DISCO 79.0',k:'disco',pl:['SAUNA DISCO 1979','MIRRORBALL MIDNIGHT','ITALO NIGHTS'].map(psIdx)},{n:'ROCK SAUNA 97.0',k:'rock'},{n:'REGGAE 103.7',k:'reg'},/* the last two are the hidden stations: never chosen at random */{n:'RÄPPI FM 93.3',k:'rap'},{n:'RADIO JUTTU 89.3',k:'talk'}];
/* the tempo of what the garage radio is playing, for the radio's little dance */
function radioBpm(){const C=RCH[rCh];return C.k=='tek'||C.k=='wave'||C.k=='disco'?PS_SONGS[psSong].bpm:C.k=='rock'?RKS[rkSong].bpm:C.k=='rap'?RAPS[rapSong].bpm:C.k=='reg'?REGS[regSong].bpm:C.k=='sch'?SONGS[rSong].bpm:0}
function radioNow(){const C=RCH[rCh];return C.n+(C.k=='sch'?' - '+SONGS[rSong].n:C.k=='tek'||C.k=='wave'||C.k=='disco'?' - '+PS_SONGS[psSong].n:C.k=='rock'?' - '+RKS[rkSong].n:C.k=='rap'?' - '+RAPS[rapSong].n:C.k=='reg'?' - '+REGS[regSong].n:' - TALK')}
/* stations play their songs in random order: never the same song twice in a row, and tuning in starts on a random one */
function shufNext(i,n){return n<2?0:i==null?(Math.random()*n)|0:(i+1+((Math.random()*(n-1))|0))%n}
function radioTune(){const C=RCH[rCh];if(C.pl){if(!acG)initAcid();let i=shufNext(rPi[C.k],C.pl.length);if(C.pl[i]==psSong)i=shufNext(i,C.pl.length);rPi[C.k]=i;psStart(C.pl[i])}
 else if(C.k=='rock')rkSong=shufNext(rkSong,RKS.length);
 else if(C.k=='talk'){if(!talkBus){talkBus=AC.createGain();talkBus.gain.value=0;const sh=AC.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*3)}sh.curve=cv;const o=AC.createGain();o.gain.value=.5;talkBus.connect(sh);sh.connect(o);o.connect(radIn)}talkT=0}
 else if(C.k=='rap'){if(!rapG){rapG=AC.createGain();rapG.gain.value=0;rapG.connect(radIn)}rapSong=shufNext(rapSong,RAPS.length)}
 else if(C.k=='reg'){regInit();regSong=shufNext(regSong,REGS.length);regSet()}
 else if(C.k=='sch'){rPos=0;rSong=shufNext(rSong,SONGS.length)}}
/* talk radio: two hosts chatting in made-up syllables, now and then a station jingle */
function talkPhrase(t,base,n){const hi=base>150?1.15:1;for(let i=0;i<n;i++){const v=VOW[(Math.random()*VOW.length)|0],d=.07+Math.random()*.08,f0=base*(1+.1*Math.sin(i*1.3)+(Math.random()-.5)*.08)*(i==n-1?.88:1);
  if(Math.random()<.5){nzb(t,.035,.12,Math.random()<.5?'highpass':'bandpass',2500+Math.random()*2500,talkBus,1.2);t+=.03}
  const o=AC.createOscillator(),gg=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*(i==n-1?.8:.95+Math.random()*.1),t+d);
  gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.5,t+.015);gg.gain.setValueAtTime(.45,t+d*.7);gg.gain.linearRampToValueAtTime(0,t+d);
  for(const[fq,q,a]of[[v[0]*hi,7,1],[v[1]*hi,10,.6]]){const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=fq;bp.Q.value=q;const ga=AC.createGain();ga.gain.value=a*1.6;o.connect(bp);bp.connect(ga);ga.connect(gg)}
  gg.connect(talkBus);o.start(t);o.stop(t+d+.02);t+=d+(i%4==3?.09:.01)}return t}
function talkTick(t){if(!talkBus||talkT>t+.3)return;let s=Math.max(t+.05,talkT);
 if(Math.random()<.06){for(let i=0;i<4;i++)nt(mF([72,76,79,84][i]),s+i*.12,.16,.06,'square',talkBus,.005);s+=.75}
 if(Math.random()<.3)talkSp^=1;talkT=talkPhrase(s,talkSp?195:112,4+(Math.random()*10|0))+.18+Math.random()*.5}
let wasInG=false;
/* every visit to the garage starts with the radio on, on a random music station: never on the talk station and never
   switched off - those happen only when the player tunes there by hand during the visit */
function garageRadioIn(){radioOn=true;const mus=RCH.map((c,i)=>i).filter(i=>RCH[i].k!='talk'&&RCH[i].k!='rap');rCh=mus[(Math.random()*mus.length)|0];if(mGenre=='radio')rReset=true}
function musicTick(){const t=AC.currentTime,inG=['garage','depart','tune','parts','paint','dealer','notebook','data','events','shelf','stats','records','trophies','sponsors','world','wrank','lbname','settings','patch','loading'].includes(scr),genre=!musicOn?'none':(scr=='race'||scr=='replay')?(raceMusic?'ps1':'none'):scr=='results'?'win':scr=='title'?'theme':inG?(radioOn?'radio':'none'):'calm';
 if(inG&&!wasInG&&musicOn){wasInG=true;garageRadioIn();return}wasInG=inG;
 if(genre=='radio'&&mGenre=='radio'&&rReset){mNext=t+.15;mStep=0;radioTune()}rReset=false;
 if(genre!=mGenre){if(genre=='radio')radioTune();mGenre=genre;mNext=t+.15;mStep=0;if(genre=='ps1')psStart(psSong+1+(Math.random()*3|0));if(genre=='theme'){if(!acG)initAcid();acDly.delayTime.setValueAtTime(60/TH_BPM*.75,t);psNow={n:'SISU RALLY THEME',f:fr}}
  /* after a race: a fanfare, then something cheerful while the results are up */if(genre=='win'){if(!acG)initAcid();psStart(WIN_SONGS[(Math.random()*WIN_SONGS.length)|0]);if(typeof sfxFanfare=='function')sfxFanfare();mNext=t+2.4}nextChord=t+.15}
 musG.gain.setTargetAtTime(genre=='calm'?.75:0,t,.5);const rk=genre=='radio'?RCH[rCh].k:'';radG.gain.setTargetAtTime(rk=='sch'?.6:0,t,.4);radHiss.gain.setTargetAtTime(genre=='radio'?.0012:0,t,.4);if(genre=='twang'&&!twG)initTwang();if(twG)twG.gain.setTargetAtTime(genre=='twang'?.5:0,t,.4);
 rockG.gain.setTargetAtTime(rk=='rock'?.55:0,t,.3);if(talkBus)talkBus.gain.setTargetAtTime(rk=='talk'?1:0,t,.2);if(rapG)rapG.gain.setTargetAtTime(rk=='rap'?.6:0,t,.3);if(regG)regG.gain.setTargetAtTime(rk=='reg'?.62:0,t,.3);if(genre=='ps1'&&!acG){initAcid();psStart(psSong)}
 if(acG){const rad=(rk=='tek'||rk=='wave'||rk=='disco'),on=genre=='ps1'||genre=='theme'||genre=='win'||rad;acG.gain.setTargetAtTime(genre=='ps1'||genre=='win'?.6:rad?.7:on?.45:0,t,on?.3:.15);acMain.gain.setTargetAtTime(rad?0:1,t,.05);acRad.gain.setTargetAtTime(rad?1:0,t,.05)}
 if(genre=='calm')return calmTick();if(genre=='none')return;if(rk=='talk'){mNext=t;return talkTick(t)}
 while(mNext<t+.25){const sd=(rk=='tek'||rk=='wave'||rk=='disco')?60/PS_SONGS[psSong].bpm/4:rk=='rock'?60/RKS[rkSong].bpm/2:rk=='rap'?60/RAPS[rapSong].bpm/4:rk=='reg'?60/REGS[regSong].bpm/4:genre=='radio'?60/SONGS[rSong].bpm/2:genre=='twang'?60/152/2:genre=='ps1'||genre=='win'?60/PS_SONGS[psSong].bpm/4:genre=='theme'?60/TH_BPM/4:60/132/2;if((rk=='tek'||rk=='wave'||rk=='disco')){psStep(mStep,mNext,sd);if(mStep==511){mStep=-1;radioTune()}}else if(rk=='rock'){rockStep(mStep,mNext,sd);if(mStep==255){mStep=-1;rkSong=shufNext(rkSong,RKS.length)}}else if(rk=='rap'){rapStep(mStep,mNext,sd);if(mStep==511){mStep=-1;rapSong=shufNext(rapSong,RAPS.length)}}else if(rk=='reg'){regStep(mStep,mNext,sd);if(mStep==511){mStep=-1;regSong=shufNext(regSong,REGS.length);regSet()}}else if(genre=='radio')radioStep(mNext,sd);else if(genre=='twang')twangStep(mStep,mNext,sd);else if(genre=='theme')themeStep(mStep,mNext,sd);else if(genre=='ps1'){psStep(mStep,mNext,sd);if(mStep==511){mStep=-1;psStart(psSong+1)}}else if(genre=='win'){psStep(mStep,mNext,sd);if(mStep==511){mStep=-1;psStart(WIN_SONGS[(Math.random()*WIN_SONGS.length)|0])}}else rockStep(mStep,mNext,sd);mStep++;mNext+=sd}}
function calmTick(){const t=AC.currentTime;if(t<nextChord-.15)return;const ch=CHORDS[chordI++%4],t0=Math.max(t,nextChord);
 for(const f of ch){tone(f*.5,t0,5.4,.045,'sine',musG);tone(f,t0,5,.016,'triangle',musG)}
 for(let i=0;i<4;i++)if(Math.random()<.55)tone(PENT[(Math.random()*PENT.length)|0]*(Math.random()<.3?.5:1),t0+i*1.2+Math.random()*.15,1.8,.03,'sine',musG);
 nextChord=t0+4.8}
function crow(vol){const t=AC.currentTime,n=2+(Math.random()*2|0),bp=AC.createBiquadFilter(),out=AC.createGain();bp.type='bandpass';bp.frequency.value=1050;bp.Q.value=2.2;out.gain.value=vol*(.6+Math.random()*.4);bp.connect(out);
 if(AC.createStereoPanner){const pn=AC.createStereoPanner();pn.pan.value=Math.random()*1.6-.8;out.connect(pn);pn.connect(master)}else out.connect(master);
 for(let i=0;i<n;i++){const t0=t+i*(.36+Math.random()*.12),o=AC.createOscillator(),gg=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(600+Math.random()*90,t0);o.frequency.linearRampToValueAtTime(420,t0+.3);
  gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(.14,t0+.03);gg.gain.exponentialRampToValueAtTime(.001,t0+.32);
  lfo.frequency.value=48+Math.random()*20;lg.gain.value=.07;lfo.connect(lg);lg.connect(gg.gain);
  o.connect(gg);gg.connect(bp);o.start(t0);o.stop(t0+.34);lfo.start(t0);lfo.stop(t0+.34)}}
function bubble(v){const t=AC.currentTime,o=AC.createOscillator(),gg=AC.createGain(),f=130+Math.random()*190;o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*2.3,t+.05);
 gg.gain.setValueAtTime(v,t);gg.gain.exponentialRampToValueAtTime(.0001,t+.07);o.connect(gg);gg.connect(master);o.start(t);o.stop(t+.09)}
/* phone ringtone: tinny monophonic 90s mobile beeps, an original little tune */
/* ringtones from the old brick phone: each new call picks a different one. These are the classical pieces
   that shipped in its tone list (public-domain melodies, written out from the original scores), played the way
   the phone did: one square-wave voice, short staccato notes. [midi, length in steps], 0 = rest */
const RINGS=[
 {n:'GRANDE VALSE',st:.105,mel:[[88,1],[86,1],[78,2],[80,2],[85,1],[83,1],[74,2],[76,2],[83,1],[81,1],[73,2],[76,2],[81,5]]},
 {n:'ELISE',st:.095,mel:[[88,1],[87,1],[88,1],[87,1],[88,1],[83,1],[86,1],[84,1],[81,2],[0,1],[72,1],[76,1],[81,1],[83,2],[0,1],[76,1],[80,1],[83,1],[84,2],[0,1],[76,1],[88,1],[87,1],[88,1],[87,1],[88,1],[83,1],[86,1],[84,1],[81,3]]},
 {n:'MOZART 40',st:.12,mel:[[87,1],[86,1],[86,2],[87,1],[86,1],[86,2],[87,1],[86,1],[86,2],[94,3],[0,1],[94,1],[93,1],[91,2],[91,1],[89,1],[87,2],[87,1],[86,1],[84,2],[84,3]]},
 {n:'TURKISH MARCH',st:.08,mel:[[83,1],[81,1],[80,1],[81,1],[84,3],[0,1],[86,1],[84,1],[83,1],[84,1],[88,3],[0,1],[89,1],[88,1],[87,1],[88,1],[95,1],[93,1],[92,1],[93,1],[95,1],[93,1],[92,1],[93,1],[96,4]]},
 {n:'TOREADOR',st:.11,mel:[[84,3],[86,1],[84,2],[81,2],[81,2],[81,1],[79,1],[81,1],[82,1],[81,4],[82,3],[79,1],[84,2],[81,2],[77,3],[74,1],[79,2],[72,4]]},
 {n:'WILLIAM TELL',st:.085,mel:[[83,1],[83,1],[83,2],[83,1],[83,1],[83,2],[83,1],[83,1],[88,2],[90,2],[92,2],[83,1],[83,1],[83,2],[83,1],[83,1],[88,2],[92,1],[92,1],[90,2],[87,2],[83,3]]},
 {n:'BADINERIE',st:.075,mel:[[95,2],[98,1],[95,1],[90,2],[95,1],[90,1],[86,2],[90,1],[86,1],[83,4],[78,1],[83,1],[86,1],[83,1],[85,1],[83,1],[85,1],[83,1],[82,1],[85,1],[88,1],[85,1],[86,2],[83,2]]}];
let ringFor=null,ringI=(Math.random()*RINGS.length)|0;
/* plays the current call's tone once and returns how long it lasts */
function ring(){const C=save&&save.callQ&&save.callQ[0];if(C!==ringFor){ringFor=C;ringI=(ringI+1+((Math.random()*(RINGS.length-1))|0))%RINGS.length}
 const R=RINGS[ringI],t=AC.currentTime+.02,st=R.st;let u=0;
 for(const[m,l]of R.mel){if(m){const t0=t+u*st,o=AC.createOscillator(),gg=AC.createGain(),hp=AC.createBiquadFilter();o.type='square';o.frequency.value=mF(m);hp.type='highpass';hp.frequency.value=700;
  gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(.045,t0+.004);gg.gain.setValueAtTime(.045,t0+l*st*.78);gg.gain.linearRampToValueAtTime(0,t0+l*st*.9);o.connect(hp);hp.connect(gg);gg.connect(master);o.start(t0);o.stop(t0+l*st)}u+=l}
 return u*st}
/* thunder: a low rolling rumble; a close strike starts with a sharp crack */
function thunderSfx(delay,v){if(!AC||!noiseBuf)return;const t=AC.currentTime+delay,s=AC.createBufferSource();s.buffer=noiseBuf;s.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(200+700*v,t);f.frequency.exponentialRampToValueAtTime(70,t+3);
 const gg=AC.createGain();gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.5*v,t+.08);gg.gain.setTargetAtTime(.25*v,t+.3,.5);gg.gain.setTargetAtTime(0,t+1.4,.9);s.connect(f);f.connect(gg);gg.connect(master);s.start(t);s.stop(t+6);
 if(v>.75)nzb(t,.3,.3*v,'highpass',1400,master)}
/* crash sounds: a low thump for every hit, then the material - wood knocks and twigs crack, a bush rustles,
   a rock thuds, metal crunches and rings, car on car scrapes; a hard hit adds a tinkle of glass */
function sfxCrash(f,mat){if(!AC)return;const t=AC.currentTime,v=clamp(f/14,.15,1);kick(t,.55*v,master);
 if(mat=='wood'){nzb(t,.18,.28*v,'bandpass',420,master,1.2);nzb(t+.01,.05,.2*v,'highpass',2500,master);if(f>6)for(let i=0;i<3;i++)nzb(t+.08+i*.05+Math.random()*.04,.04,.13*v,'bandpass',1800+Math.random()*800,master,3)}
 else if(mat=='bush')nzb(t,.32,.2*v,'bandpass',2600,master,.6);
 else if(mat=='rock'){nzb(t,.12,.34*v,'lowpass',700,master);nzb(t,.04,.2*v,'highpass',3000,master)}
 else if(mat=='car'){nzb(t,.32,.32*v,'bandpass',900,master,.7);for(const fq of[220,345,520,810])nt(fq*(1+(Math.random()-.5)*.08),t+.01,.3,.028*v,'sawtooth',master,.002)}
 else{nzb(t,.22,.3*v,'bandpass',1100,master,.9);for(const fq of[310,467,733,1130])nt(fq*(1+(Math.random()-.5)*.06),t,.25+v*.2,.03*v,'square',master,.002)}
 if(f>9)for(let i=0;i<6;i++)nt(3000+Math.random()*3500,t+.05+Math.random()*.35,.06,.022*v,'sine',master,.001)}
function speak(t){if(muted||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.rate=1.3;u.pitch=.85;u.volume=.95;const v=speechSynthesis.getVoices().find(v=>/^en/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
function buzz(){const t=AC.currentTime,o=AC.createOscillator(),gg=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain(),d=.8+Math.random()*1.4;o.type='sawtooth';o.frequency.value=200+Math.random()*60;l.frequency.value=9+Math.random()*6;lg.gain.value=25;l.connect(lg);lg.connect(o.frequency);
 gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.006,t+.2);gg.gain.setValueAtTime(.006,t+d-.2);gg.gain.linearRampToValueAtTime(0,t+d);o.connect(gg);gg.connect(master);o.start(t);o.stop(t+d+.05);l.start(t);l.stop(t+d+.05)}
function applyMute(){if(master)master.gain.value=muted?0:.7;try{localStorage.setItem('sunrise_mute',muted?'1':'0')}catch(e){}}
function blip(f,d,v,type){if(!AC)return;const o=AC.createOscillator(),gg=AC.createGain(),t=AC.currentTime;o.type=type||'triangle';o.frequency.value=f;gg.gain.setValueAtTime(v||.06,t);gg.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gg);gg.connect(master);o.start();o.stop(t+d+.02)}
/* the engine catching and revving once: the sound of the START button */
function sfxRev(){if(!AC)return;const t=AC.currentTime,f=AC.createBiquadFilter(),gg=AC.createGain();f.type='lowpass';f.Q.value=3;f.frequency.setValueAtTime(420,t);f.frequency.linearRampToValueAtTime(1700,t+.4);f.frequency.linearRampToValueAtTime(520,t+1.2);
 gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.2,t+.04);gg.gain.setValueAtTime(.2,t+.55);gg.gain.exponentialRampToValueAtTime(.001,t+1.4);f.connect(gg);gg.connect(master);
 for(const [d,ty,v] of [[-9,'sawtooth',.5],[9,'sawtooth',.5],[0,'square',.3]]){const o=AC.createOscillator(),og=AC.createGain();o.type=ty;o.detune.value=d;const q=o.frequency;q.setValueAtTime(30,t);q.exponentialRampToValueAtTime(44,t+.1);q.exponentialRampToValueAtTime(132,t+.42);q.exponentialRampToValueAtTime(58,t+.9);q.exponentialRampToValueAtTime(44,t+1.4);og.gain.value=v;o.connect(og);og.connect(f);o.start(t);o.stop(t+1.45)}
 nzb(t,.12,.08,'bandpass',900,master,1)}
const sfxSel=()=>blip(560,.05,.035),sfxOk=()=>{blip(440,.08,.05);setTimeout(()=>blip(660,.1,.05),60)},sfxNo=()=>blip(140,.18,.06,'square'),sfxPage=()=>blip(900,.04,.02,'sine'),
 sfxCash=()=>{blip(880,.08,.05);setTimeout(()=>blip(1175,.08,.05),70);setTimeout(()=>blip(1568,.15,.05),140)},sfxThump=v=>blip(70+Math.random()*20,.25,v||.08,'sine'),
 sfxCrack=v=>{if(!AC||muted)return;const t=AC.currentTime;nzb(t,.06,.35*v,'highpass',4200,master,.7);nzb(t+.015,.12,.18*v,'bandpass',6500,master,3);for(let i=0;i<5;i++)blip(2600+Math.random()*2600,.04,.012*v,'triangle')};

const KEYMAP={KeyP:'p',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Enter:'enter',Space:'enter',Escape:'esc',Backspace:'esc',KeyC:'c',KeyR:'r',KeyM:'m',KeyT:'t',KeyB:'b',KeyE:'e'};
addEventListener('keydown',e=>{const code=e.code;
 /* Ctrl+E: preview the Flying Finn crowning */
 if(e.ctrlKey&&code=='KeyE'){e.preventDefault();initAudio();if(save&&!fade&&scr!='race'&&scr!='crown'&&scr!='title'&&scr!='replay')startCrown(true);return}
 if(typeof lbKeyDown=='function'&&lbKeyDown(e)){initAudio();return}
 if(textEdit&&scr=='paint'&&draft){e.preventDefault();initAudio();if(code=='Enter'||code=='NumpadEnter'||code=='Escape'){textEdit=false;sfxOk();return}if(code=='Backspace'){draft.txt=(draft.txt||'').slice(0,-1);return}let ch=(e.key||'').toUpperCase();ch=({'Ä':'A','Å':'A','Ö':'O','Ü':'U'})[ch]||ch;if(ch.length==1&&FONT[ch]&&(draft.txt||'').length<10){draft.txt=(draft.txt||'')+ch;sfxSel()}return}
if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter','Backspace'].includes(code))e.preventDefault();initAudio();lastInput='key';
 const first=!K[code];K[code]=true;if(!first||fade)return;let k=KEYMAP[code];if(code=='KeyD'&&scr=='results')k='d';if(!k)return;if(k=='p'&&scr!='results')return;
 if(k=='m'){muted=!muted;applyMute();return}
 if(scr=='race'&&RS.phase!='pause'&&k!='esc'&&k!='c'&&k!='r'&&k!='e')return;
 SCREENS[scr].key(k)});
addEventListener('keyup',e=>{K[e.code]=false});addEventListener('blur',()=>{for(const k in K)K[k]=false});
c.addEventListener('mousemove',e=>{const r=c.getBoundingClientRect();MX=(e.clientX-r.left)/r.width*LW;MY=(e.clientY-r.top)/r.height*LH;lastInput='mouse';ptrMove()});
function ptrMove(){
 if(mDrag){if(scr=='paint'){paintRot-=(MX-mLastX)*.03;paintHold=fr}else carRot-=(MX-mLastX)*.03;mLastX=MX;return}
 const h=hotAt(MX,MY);if(h&&h.i!=null&&sel!=h.i&&!fade&&!h.noHover)sel=h.i;c.style.cursor=h&&!h.drag?'pointer':(scr=='garage'?'grab':'default')}
c.addEventListener('mousedown',e=>{c.focus();initAudio();{const r=c.getBoundingClientRect();MX=(e.clientX-r.left)/r.width*LW;MY=(e.clientY-r.top)/r.height*LH;lastInput='mouse'}if(e.button!=0)return;ptrDown()});
function ptrDown(){if(fade)return;const h=hotAt(MX,MY);
 if(scr=='garage'&&(!h||h.drag)){if(driveIn>=1){mDrag=true;mLastX=MX;c.style.cursor='grabbing'}return}
 if(scr=='paint'&&h&&h.drag){mDrag=true;mLastX=MX;paintHold=fr;c.style.cursor='grabbing';return}
 if(!h)return;if(h.click){h.click();return}
 if(h.i!=null){if(h.lab&&MX<h.lr){sel=h.i;SCREENS[scr].key('right');return}
  if(h.lr!=null&&MX>=h.lr){sel=h.i;SCREENS[scr].key(MX<(h.lr+h.x+h.w)/2?'left':'right');return}
  if(h.noHover){if(sel!=h.i||!picked)sfxSel();sel=h.i;picked=true;return}
  if(sel==h.i||h.act){sel=h.i;if(!h.noEnter)SCREENS[scr].key('enter')}else{sel=h.i;sfxSel()}}}
c.addEventListener('dblclick',e=>{if(fade)return;const h=hotAt(MX,MY);if(h&&h.dbl&&h.i!=null){sel=h.i;picked=true;SCREENS[scr].key('enter')}});
addEventListener('mouseup',()=>{if(mDrag){mDrag=false;c.style.cursor='grab'}});c.addEventListener('mouseleave',()=>{MX=MY=-1});

/* ---- touch: taps work like clicks in the menus; while driving the screen corners are pedals and steering buttons ---- */
let touchUI=false,TOUCH=new Map(),TCH=null,tapId=null,firstTouch=true;
const TZONES={left:[2,106,54,76],right:[58,106,54,76],gas:[264,100,54,82],brake:[206,142,56,40],hb:[206,100,56,38]};
function inZ(z,x,y){const q=TZONES[z];return x>=q[0]-2&&x<=q[0]+q[2]+2&&y>=q[1]-2&&y<=q[1]+q[3]+(q[1]+q[3]>170?20:2)}
function touchDriving(){return scr=='race'&&RS&&RS.phase!='pause'&&RS.phase!='done'}
function tPos(t){const r=c.getBoundingClientRect();return[(t.clientX-r.left)/r.width*LW,(t.clientY-r.top)/r.height*LH]}
function touchPoll(){if(!touchUI||!touchDriving()){TCH=null;return}let l=0,r=0,thr=0,brk=0,hb=false;
 for(const p of TOUCH.values()){if(p.ui)continue;if(inZ('left',p.x,p.y))l=1;else if(inZ('right',p.x,p.y))r=1;else if(inZ('gas',p.x,p.y))thr=1;else if(inZ('brake',p.x,p.y))brk=1;else if(inZ('hb',p.x,p.y))hb=true}
 TCH={steer:r-l,thr,brk,hb}}
function touchFirst(){if(!firstTouch)return;firstTouch=false;const d=document.documentElement;try{const q=d.requestFullscreen&&d.requestFullscreen({navigationUI:'hide'});if(q&&q.then)q.then(()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch(e){}}).catch(()=>{})}catch(e){}}
c.addEventListener('touchstart',e=>{e.preventDefault();initAudio();touchUI=true;lastInput='touch';touchFirst();
 for(const t of e.changedTouches){const[x,y]=tPos(t),h=hotAt(x,y),ui=!touchDriving()||!!(h&&h.touch);TOUCH.set(t.identifier,{x,y,ui});
  if(ui&&tapId==null){tapId=t.identifier;MX=x;MY=y;const hv=hotAt(x,y);if(hv&&hv.i!=null&&!hv.noHover&&!hv.lr&&!hv.act&&sel!=hv.i){sel=hv.i;picked=true}ptrDown()}}},{passive:false});
c.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches){const p=TOUCH.get(t.identifier);if(!p)continue;const[x,y]=tPos(t);p.x=x;p.y=y;if(t.identifier==tapId&&mDrag){MX=x;MY=y;ptrMove()}}},{passive:false});
function touchEnd(e){e.preventDefault();for(const t of e.changedTouches){TOUCH.delete(t.identifier);if(t.identifier==tapId){tapId=null;if(mDrag)mDrag=false;MX=MY=-1}}}
c.addEventListener('touchend',touchEnd,{passive:false});c.addEventListener('touchcancel',touchEnd,{passive:false});
addEventListener('keydown',()=>{touchUI=false},true);addEventListener('mousemove',e=>{if(e.movementX||e.movementY)touchUI=false});
/* on-screen buttons, drawn over everything when the last input was a touch */
function tBtn(x,y,w,h,lab,on,sz){g.fillStyle=on?'rgba(240,200,64,.42)':'rgba(10,14,28,.34)';g.fillRect(x,y,w,h);g.strokeStyle=on?'rgba(255,230,140,.9)':'rgba(220,228,255,.4)';g.lineWidth=.8;g.strokeRect(x+.5,y+.5,w-1,h-1);txt(lab,x+w/2,y+h/2+(sz||8)*.36,on?'#ffffff':'rgba(235,240,255,.8)',sz||8,'center',0)}
function drawTouchUI(){if(!touchUI)return;uiT();
 if(scr=='race'&&RS){const R=RS;if(R.phase!='pause'&&R.phase!='done'){const T=TCH||{steer:0,thr:0,brk:0,hb:false},Z=TZONES;
   tBtn(...Z.left,'◀',T.steer<0,14);tBtn(...Z.right,'▶',T.steer>0,14);tBtn(...Z.gas,'GAS',T.thr>0,7);tBtn(...Z.brake,'BRAKE',T.brk>0,6);tBtn(...Z.hb,'HAND',T.hb,6);}
  if(R.phase!='pause'&&R.phase!='done'){hot(LW-22,13,20,13,{touch:1,click:()=>SCREENS.race.key('esc')});tBtn(LW-22,13,20,13,'II',false,6);hot(LW-46,13,22,13,{touch:1,click:()=>SCREENS.race.key('c')});tBtn(LW-46,13,22,13,'CAM',false,5);if(R.phase=='go'){hot(LW-76,13,28,13,{touch:1,click:()=>SCREENS.race.key('r')});tBtn(LW-76,13,28,13,'RESET',false,5)}}
  return}
 if(scr=='garage'&&!callOpen&&!visitOpen&&driveIn>=1){hot(2,LH-46,30,12,{click:()=>SCREENS.garage.key('esc')});tBtn(2,LH-46,30,12,'< MENU',false,5)}
 if(scr=='depart'){hot(0,0,LW,LH,{click:()=>SCREENS.depart.key('enter')})}
 if(scr=='replay'){hot(2,LH-26,30,12,{touch:1,click:()=>SCREENS.replay.key('c')});tBtn(2,LH-26,30,12,'CAM',false,5)}}

/* ---- co-driver on the intercom: made-up gibberish syllables through a crackly radio band ---- */
let voxBus=null,voxT=0;
function initVox(){voxBus=AC.createGain();voxBus.gain.value=1;const sh=AC.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*5)}sh.curve=cv;
 const hp=AC.createBiquadFilter();hp.type='highpass';hp.frequency.value=480;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2500;lp.Q.value=1.4;const pk=AC.createBiquadFilter();pk.type='peaking';pk.frequency.value=1400;pk.gain.value=7;pk.Q.value=1;
 const out=AC.createGain();out.gain.value=.15;voxBus.connect(sh);sh.connect(hp);hp.connect(pk);pk.connect(lp);lp.connect(out);out.connect(master)}
const VOW=[[730,1090],[530,1840],[270,2290],[570,840],[300,870],[660,1700],[400,1500]];
function voxCall(nSyl,urgent){if(!AC||muted)return;if(!voxBus)initVox();const now=AC.currentTime;let t=Math.max(now+.02,voxT);if(t>now+2.5)return;
 nzb(t,.05,.5,'bandpass',2600,voxBus,.6);t+=.08;const t0=t,base=128+(urgent?24:0)+Math.random()*10,spd=urgent?.8:1;
 for(let i=0;i<nSyl;i++){const v=VOW[(Math.random()*VOW.length)|0],d=(.07+Math.random()*.07)*spd,f0=base*(1+.12*Math.sin(i*1.7)+(Math.random()-.5)*.08)*(i==nSyl-1?.9:1);
  if(Math.random()<.65){nzb(t,.03,.35,Math.random()<.5?'highpass':'bandpass',2500+Math.random()*2500,voxBus,1.2);t+=.03}
  const o=AC.createOscillator(),gg=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*(i==nSyl-1?.82:.96+Math.random()*.1),t+d);
  gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.5,t+.015);gg.gain.setValueAtTime(.45,t+d*.7);gg.gain.linearRampToValueAtTime(0,t+d);
  for(const[fq,q,a]of[[v[0],7,1],[v[1],10,.6]]){const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=fq;bp.Q.value=q;const ga=AC.createGain();ga.gain.value=a*1.6;o.connect(bp);bp.connect(ga);ga.connect(gg)}
  gg.connect(voxBus);o.start(t);o.stop(t+d+.02);t+=d+(i%3==2?.06:.008)}
 {const sN=AC.createBufferSource();sN.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;f.Q.value=.5;const gg=AC.createGain();gg.gain.value=.05;sN.connect(f);f.connect(gg);gg.connect(voxBus);sN.start(t0-.06,Math.random());sN.stop(t+.02)}
 nzb(t,.14,.4,'bandpass',3000,voxBus,.5);voxT=t+.22}

/* ---- title music: an original twangy instrumental in E minor, guitar with tremolo picking and slapback echo ---- */
let twG=null,twLead=null;
function initTwang(){twG=AC.createGain();twG.gain.value=0;twG.connect(master);twLead=AC.createGain();twLead.gain.value=1;
 const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3200;lp.Q.value=2;const sh=AC.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;cv[i]=Math.tanh(x*1.8)}sh.curve=cv;
 const dl=AC.createDelay(1),fb=AC.createGain(),wet=AC.createGain();dl.delayTime.value=.29;fb.gain.value=.32;wet.gain.value=.4;
 twLead.connect(sh);sh.connect(lp);lp.connect(twG);lp.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(twG)}
const TW_CH={Em:[52,55,59,64],C:[48,55,60,64],D:[50,57,62,66],B7:[47,54,57,63],Am:[45,52,57,60]},TW_BASS={Em:40,C:36,D:38,B7:35,Am:33};
const TW_BARS=['Em','C','D','B7','Em','C','B7','Em','Am','Em','Am','B7','C','D','B7','Em'];
/* eighth notes per bar; negative = tremolo picked */
const TW_MEL=[[71,0,0,0,76,0,74,0],[72,0,0,0,0,0,71,72],[74,0,0,0,78,0,76,74],[75,0,0,0,0,0,71,0],[71,0,0,0,76,0,79,0],[79,0,78,0,76,0,72,0],[-78,0,0,0,-75,0,0,0],[76,0,0,0,0,0,0,0],
 [69,0,72,0,76,0,0,0],[79,0,0,0,76,0,71,0],[69,0,72,0,76,0,81,0],[78,0,0,0,0,0,0,0],[-79,0,0,0,0,0,76,0],[-78,0,0,0,0,0,74,0],[-75,0,0,0,-78,0,-81,0],[-76,0,0,0,0,0,0,0]];
function twPluck(m,t0,dur,vol){const f=mF(m),gg=AC.createGain();gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(vol,t0+.004);gg.gain.exponentialRampToValueAtTime(vol*.45,t0+.12);gg.gain.setValueAtTime(vol*.45,t0+Math.max(.12,dur*.8));gg.gain.exponentialRampToValueAtTime(.0001,t0+dur+.08);
 const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=5.4;lg.gain.setValueAtTime(0,t0);lg.gain.linearRampToValueAtTime(dur>.5?16:4,t0+Math.min(.6,dur));lfo.connect(lg);
 for(const[ty,a,dt]of[['sawtooth',.55,0],['square',.3,4],['triangle',.6,-3]]){const o=AC.createOscillator();o.type=ty;o.frequency.value=f;o.detune.setValueAtTime(dt-35,t0);o.detune.linearRampToValueAtTime(dt,t0+.05);lg.connect(o.detune);const ga=AC.createGain();ga.gain.value=a;o.connect(ga);ga.connect(gg);o.start(t0);o.stop(t0+dur+.1)}
 lfo.start(t0);lfo.stop(t0+dur+.1);gg.connect(twLead)}
function twangStep(st,t0,sd){const bar=(st>>3)%16,e=st&7,ch=TW_BARS[bar],root=TW_BASS[ch];
 if(e==0||e==4)kick(t0,.5,twG);if(e==2||e==6){nzb(t0,.12,.18,'bandpass',1800,twG,.7);nt(200,t0,.06,.05,'triangle',twG)}
 if(bar==15&&e>=5)nzb(t0+sd*.5,.08,.12,'bandpass',1700,twG,.7);
 nzb(t0,.03,e%2?.03:.05,'highpass',8000,twG);
 const bn=e==0?root:e==4?root+7:e==6?root+(bar%2?5:12):0;if(bn)nt(mF(bn),t0,sd*1.7,.15,'triangle',twG,.005);
 if(e%2)for(const q of TW_CH[ch])nt(mF(q),t0,sd*.45,.018,'square',twG,.004);
 const mel=TW_MEL[bar],q=mel[e];if(q){let n=1;while(e+n<8&&!mel[e+n])n++;const m=Math.abs(q),dur=sd*n;
  if(q<0){const k=Math.round(n*3);for(let i=0;i<k;i++)twPluck(m,t0+i*sd/3,sd/3*.9,.07*(i%3?.8:1))}else twPluck(m,t0,dur*.95,.085)}}

/* ---- garage ambience: occasional gusts, the coffee maker, Loki, the neighbour's cows and someone fixing a car next door ---- */
let ambGust=0,ambGustL=1,ambGustV=0,nextGust=0,nextSnore=0,nextPerc=0,nextRepair=0,nextMoo=0;
function snore(){const t=AC.currentTime,sN=AC.createBufferSource();sN.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=380;f.Q.value=4;const gg=AC.createGain();
 gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.05,t+.7);gg.gain.linearRampToValueAtTime(0,t+1.2);const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=28;lg.gain.value=.025;lfo.connect(lg);lg.connect(gg.gain);
 sN.connect(f);f.connect(gg);gg.connect(master);sN.start(t,Math.random());sN.stop(t+1.25);lfo.start(t);lfo.stop(t+1.25);
 nzb(t+1.6,.9,.012,'bandpass',900,master,.7)}
function whimper(){const t=AC.currentTime;for(let i=0;i<2+(Math.random()*2|0);i++){const t0=t+i*.32,o=AC.createOscillator(),gg=AC.createGain();o.type='sine';o.frequency.setValueAtTime(760,t0);o.frequency.linearRampToValueAtTime(980,t0+.12);o.frequency.linearRampToValueAtTime(700,t0+.24);
 gg.gain.setValueAtTime(0,t0);gg.gain.linearRampToValueAtTime(.018,t0+.04);gg.gain.linearRampToValueAtTime(0,t0+.25);o.connect(gg);gg.connect(master);o.start(t0);o.stop(t0+.27)}}
function moo(){const t=AC.currentTime,o=AC.createOscillator(),f=AC.createBiquadFilter(),gg=AC.createGain(),d=1.4+Math.random()*.6;o.type='sawtooth';o.frequency.setValueAtTime(118,t);o.frequency.linearRampToValueAtTime(132,t+.3);o.frequency.linearRampToValueAtTime(96,t+d);
 f.type='lowpass';f.frequency.setValueAtTime(300,t);f.frequency.linearRampToValueAtTime(700,t+.4);f.frequency.linearRampToValueAtTime(320,t+d);gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.03,t+.25);gg.gain.setValueAtTime(.03,t+d-.4);gg.gain.linearRampToValueAtTime(0,t+d);
 o.connect(f);f.connect(gg);gg.connect(master);o.start(t);o.stop(t+d+.05)}
function percolate(){const n=8+(Math.random()*10|0);for(let i=0;i<n;i++)setTimeout(()=>AC&&bubble(.022+Math.random()*.02),i*(70+Math.random()*60));setTimeout(()=>AC&&nzb(AC.currentTime,.5,.006,'highpass',5000,master),n*80)}
function clank(t0,v){for(const[f,d]of[[820+Math.random()*80,.25],[1930,.16],[3150,.09]]){const o=AC.createOscillator(),gg=AC.createGain();o.type='sine';o.frequency.value=f;gg.gain.setValueAtTime(v*(f<1000?1:.5),t0);gg.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(gg);gg.connect(master);o.start(t0);o.stop(t0+d+.02)}nzb(t0,.03,v*1.4,'lowpass',400,master)}
function repairSound(){const t=AC.currentTime,k=Math.random();
 if(k<.4){const n=6+(Math.random()*8|0);for(let i=0;i<n;i++)nzb(t+i*.075,.018,.06,'highpass',3800,master)}
 else if(k<.75){const n=2+(Math.random()*3|0);for(let i=0;i<n;i++)clank(t+i*(.32+Math.random()*.1),.03)}
 else{const o=AC.createOscillator(),f=AC.createBiquadFilter(),gg=AC.createGain(),d=.5+Math.random()*.5;o.type='sawtooth';o.frequency.value=70+Math.random()*20;f.type='bandpass';f.frequency.value=900;f.Q.value=1.5;
  gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(.025,t+.04);gg.gain.setValueAtTime(.025,t+d-.05);gg.gain.linearRampToValueAtTime(0,t+d);o.connect(f);f.connect(gg);gg.connect(master);o.start(t);o.stop(t+d+.05)}}
function garageAmb(t){if(!nextSnore){nextSnore=t+3;nextPerc=t+2;nextRepair=t+6;nextMoo=t+14;nextGust=t+10}
 if(t>nextSnore){Math.random()<.85?snore():whimper();nextSnore=t+3.5+Math.random()*3}
 if(t>nextPerc){percolate();nextPerc=t+5+Math.random()*6}
 if(t>nextRepair){repairSound();nextRepair=t+7+Math.random()*12}
 if(t>nextMoo){moo();nextMoo=t+25+Math.random()*30}
 if(t>nextGust&&ambGust<=0){ambGust=ambGustL=180+Math.random()*200;ambGustV=.03+Math.random()*.04;nextGust=t+18+Math.random()*25}}
function sfxWiper(){if(!AC||muted)return;const t=AC.currentTime,o=AC.createOscillator(),gn=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(90,t);o.frequency.linearRampToValueAtTime(70,t+.35);gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(.025,t+.05);gn.gain.linearRampToValueAtTime(0,t+.4);o.connect(gn);gn.connect(AC.destination);o.start(t);o.stop(t+.45)}
function fadeTo(cb){fade={t:0,cb}}
/* ---- game controller (standard mapping): RT gas, LT brake, A handbrake, Y camera, X wipers, BACK reset, START pause ---- */
let PAD=null;const padPrev=[],padRep={};
function padKey(k){if(fade||!SCREENS[scr])return;initAudio();lastInput='pad';if(scr=='race'&&RS&&RS.phase!='pause'&&k!='esc'&&k!='c'&&k!='r'&&k!='e')return;SCREENS[scr].key(k)}
function pollPad(){const gs=navigator.getGamepads?navigator.getGamepads():[];let gp=null;for(const q of gs)if(q&&q.connected){gp=q;break}if(!gp){PAD=null;return}
 const v=i=>gp.buttons[i]?gp.buttons[i].value:0,b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),ax=gp.axes[0]||0,ay=gp.axes[1]||0,dz=x=>Math.abs(x)<.15?0:Math.sign(x)*Math.pow((Math.abs(x)-.15)/.85,1.4);
 const driving=scr=='race'&&RS&&RS.phase!='pause';PAD={steer:dz(ax)+(b(15)?1:0)-(b(14)?1:0),thr:driving?v(7):0,brk:driving?v(6):0,hb:driving&&(b(0)||b(5))};if(!driving){PAD.thr=PAD.brk=0}
 const edge=(i,k)=>{const on=b(i);if(on&&!padPrev[i])padKey(k);padPrev[i]=on};
 if(driving){edge(9,'esc');edge(3,'c');edge(2,'e');edge(8,'r')}
 else{edge(0,'enter');edge(1,'esc');edge(9,scr=='race'?'esc':'enter');edge(3,'c');
  const dirs=[['up',b(12)||ay<-.6],['down',b(13)||ay>.6],['left',b(14)||ax<-.6],['right',b(15)||ax>.6]];
  for(const[k,on]of dirs){if(on){padRep[k]=(padRep[k]||0)+1;if(padRep[k]==1||(padRep[k]>20&&padRep[k]%7==0))padKey(k)}else padRep[k]=0}}}
/* brake squeal: now and then a press of the brake pedal makes the pads sing, loudest as the car slows down */
let sqO=null,sqG=null,sqWas=false,sqOn=false;
function brakeSqueal(t,p){if(!sqO){sqO=AC.createOscillator();sqO.type='triangle';const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=7.5;lg.gain.value=28;l.connect(lg);lg.connect(sqO.detune);l.start();
  const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=3200;bp.Q.value=2;sqG=AC.createGain();sqG.gain.value=0;sqO.connect(bp);bp.connect(sqG);sqG.connect(master);sqO.start()}
 const brk=!!(p&&p.brkOn&&!p.off&&RS.phase=='go');if(brk&&!sqWas){sqOn=Math.random()<.3;if(sqOn){const f=2500+Math.random()*1300;sqO.frequency.setValueAtTime(f,t)}}sqWas=brk;
 const v=brk&&sqOn&&p.spd>1.2?.004+.014*clamp((18-p.spd)/14,0,1):0;sqG.gain.setTargetAtTime(v,t,v?.06:.03);if(v)sqO.frequency.setTargetAtTime(sqO.frequency.value*(1+(Math.random()-.5)*.004),t,.1)}
let scrO=null,scrF=null,scrG=null;
function audioUpdate(){if(!AC)return;const t=AC.currentTime;let eg=0,ef=40,sk=0,hum=0,scrch=0;
 if(scr=='race'&&RS){const p=RS.player,ratio=RS.phase=='count'?(p.lrpm||0)*.85:clamp(Math.abs(p.u)/p.vmax,0,1),gear=Math.min(4,Math.floor(ratio*5)),w=ratio*5-gear;
  ef=27+w*46+gear*6+(p.thrOn?5:0)+(p.spin?14:0)+(p.lim?((fr>>1)&1)*9:0)+(p.thrOn&&p.spd>6?clamp(Math.atan2(Math.abs(p.vlat),Math.abs(p.u)+1)*55,0,24):0);/* sliding on the throttle: the wheels spin up and the engine screams */eg=RS.phase=='pause'?0:(p.thrOn?.11:.07);engF.frequency.setTargetAtTime(330+ratio*1100+(p.thrOn?380:0),t,.05);
  if(gear!=lastGear){if(p.thrOn&&gear>lastGear)engCut=6;lastGear=gear}if(engCut>0){engCut--;eg*=.3}sk=RS.phase=='pause'?0:clamp(Math.abs(p.vlat)*.03+(p.off?p.spd*.004:0),0,.22);
  /* on tarmac a slide is a tyre screech, not a gravel hiss */if(groundKind(p)=='tarmac'){scrch=RS.phase=='pause'?0:clamp((Math.abs(p.vlat)-1.2)*.012,0,.05)+(p.spin&&p.spd>2?.02:0);sk*=.2}}
 const inG=['garage','depart','tune','parts','paint','dealer','notebook','data','events','results','shelf','stats','records','trophies','sponsors','world','wrank','lbname','settings','patch','loading'].includes(scr);if(inG)hum=.004;
 if(inG&&driveIn<1&&driveIn>.15&&driveIn<.85){const q=clamp((driveIn-.2)/.58,0,1);eg=.12*(1-q*.6);ef=52-q*26;engF.frequency.setTargetAtTime(760-q*400,t,.05)}
 {let tg=0,tf=60;if(scr=='title'&&!fade){const x=titleCarX();if(x!=null){const d=(x-LW/2)/(LW/2+40);tg=.035*Math.max(0,1-Math.abs(d))**1.5;const ph=((x+40)/70)%1;tf=(70+ph*55)*(d<0?1.08:.92)}}
  if(!tEng){tEng=AC.createOscillator();tEng.type='sawtooth';const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=700;tEngG=AC.createGain();tEngG.gain.value=0;tEng.connect(f);f.connect(tEngG);tEngG.connect(master);tEng.start()}
  tEngG.gain.setTargetAtTime(tg,t,.12);tEng.frequency.setTargetAtTime(tf,t,.04)}
 if(scr=='garage'&&Math.random()<.002)buzz();
 musicTick();
 if(t>nextCrow){if(nextCrow>0)crow(inG?.18:scr=='race'?.3:.45);nextCrow=t+6+Math.random()*14}
 if(scr=='garage'&&save&&save.callQ&&save.callQ.length&&!callOpen&&t>nextRing){nextRing=t+ring()+1.4}
 if(inG)garageAmb(t);if(ambGust>0)ambGust--;
 if(scr=='race'&&RS)brakeSqueal(t,RS.player);else if(sqG){sqG.gain.setTargetAtTime(0,t,.03);sqWas=false}
 {if(!scrO){scrO=AC.createOscillator();scrO.type='sawtooth';scrO.frequency.value=1000;scrF=AC.createBiquadFilter();scrF.type='bandpass';scrF.frequency.value=1150;scrF.Q.value=5;scrG=AC.createGain();scrG.gain.value=0;scrO.connect(scrF);scrF.connect(scrG);scrG.connect(master);scrO.start()}
  scrG.gain.setTargetAtTime(scrch,t,.05);if(scrch>0){scrO.frequency.setTargetAtTime(900+Math.random()*260,t,.02);scrF.frequency.setTargetAtTime(1050+Math.random()*250,t,.03)}}
 engG.gain.setTargetAtTime(eg,t,.08);eng.frequency.setTargetAtTime(ef,t,.05);eng2.frequency.setTargetAtTime(ef*.5,t,.05);eng3.frequency.setTargetAtTime(ef*1.5,t,.05);skG.gain.setTargetAtTime(sk,t,.05);if(echoIn)echoIn.gain.setTargetAtTime(scr=='race'&&RS&&RS.player&&TUN[RS.player.idx]?.8:0,t,.12);humG.gain.setTargetAtTime(hum,t,.2);
 const gust=.045+.03*Math.sin(fr*.004)+.02*Math.sin(fr*.0173)+.012*Math.sin(fr*.041);windG.gain.setTargetAtTime(inG?.003+(ambGust>0?ambGustV*Math.sin(Math.PI*ambGust/ambGustL):0):Math.max(.01,gust)+(scr=='race'&&TI==1?.03:0),t,.3)}

function step(){fr++;
 for(const f of FLAKES){f.y+=.12+f.z*.33;f.x+=Math.sin(fr*.01+f.z*10)*.1-.08*f.z;if(f.y>LH){f.y=-2;f.x=Math.random()*LW}if(f.x<-2)f.x=LW+1}
 if(fade){fade.t++;if(fade.t==20)fade.cb();if(fade.t>=40)fade=null}
 pollPad();touchPoll();if(scr=='race'&&RS)stepRace();if(scr=='replay')stepReplay();if(scr=='depart'){if(leaveFn){driveIn=Math.max(.02,driveIn-1/190);if(driveIn<=.02){const f=leaveFn;leaveFn=null;f()}}}else if(driveIn<1)driveIn=Math.min(1,driveIn+1/230);audioUpdate()}
function draw(){HOT=[];rawT();g.fillStyle='#000';g.fillRect(0,0,W,H);uiT();SCREENS[scr].draw();
 if(fade){uiT();const a=fade.t<20?fade.t/20:(40-fade.t)/20;g.fillStyle='rgba(0,0,0,'+a.toFixed(3)+')';g.fillRect(0,0,LW,LH)}
 drawTouchUI();uiT();drawSaveNote();
 if(showFps){/* small, in the bottom left corner, clear of the HUD */uiT();const f=Math.round(FPS),t=f+' FPS'+(DET<.99?' D'+Math.round(DET*100):''),lw=t.length*3.05+3,yb=scr=='race'&&RS&&camMode!=2&&RS.phase!='done'?LH-16:LH;g.fillStyle='rgba(4,6,12,.6)';g.fillRect(0,yb-8,lw,8);txt(t,1.6,yb-2,f<30?'#ff6050':f<45?'#e8c040':'#c8d0e0',5,'left',0)}}
let last=performance.now(),acc=0,FPS=60,fpsN=0,fpsT=performance.now(),fpsGood=0,DET=1,showFps=(()=>{try{return localStorage.getItem('sisurally_fps2')=='1'}catch(e){return false}})();
function fpsTick(now){fpsN++;if(now-fpsT<500)return;FPS=fpsN*1000/(now-fpsT);fpsN=0;fpsT=now;
 if(scr!='race')return;if(FPS<34){DET=Math.max(.35,DET-(FPS<25?.15:.08));fpsGood=0}else if(FPS>52){if(++fpsGood>=4&&DET<1){DET=Math.min(1,DET+.05);fpsGood=2}}else fpsGood=0}
function loop(now){acc+=Math.min(100,now-last);last=now;fpsTick(now);let n=0;const SD=1000/60/(scr=='race'?1.15:1);while(acc>=SD&&n<5){step();acc-=SD;n++}if(n==5)acc=0;
 try{draw()}catch(e){console.error(e);rawT()}requestAnimationFrame(loop)}
save=loadSave();sel=0;c.focus();requestAnimationFrame(loop);
/* start the music straight away: browsers that allow autoplay play it at once, the rest stay suspended
   until the very first key, click or touch anywhere on the page, not only a click on the title screen */
initAudio();for(const ev of['pointerdown','mousedown','keydown','touchstart','touchend'])document.addEventListener(ev,()=>{initAudio()},{capture:true,passive:true});
