'use strict';
/* Screens: title, story, garage, events, tuning, parts, dealer, notebook, data, results, ending, HUD. */
let scr='title',sel=0,callOpen=null,evMode=0,evSel=0,tuneRet=null,pending=null,briefT=0,driveIn=1,carRot=0,gsel=0,cameFromRace=false,RES=null,storyT=0,tuneTrack=0,nbPage=0,evTrack=0,wipeAsk=false,tipIdx=0,msgBox=null,loadT=0,camMode=(()=>{try{const v=localStorage.getItem('sunrise_cam2');return v==null?2:+v}catch(e){return 2}})();
const FLAKES=[];for(let i=0;i<220;i++)FLAKES.push({x:Math.random()*LW,y:Math.random()*LH,z:Math.random()});

/* ---------- save ---------- */
const SAVE_KEY='sunrise_rally_save_v1';
let save=null;
function newSave(){const s={money:2000,cls:0,car:'ladja',owned:{ladja:newOwn()},results:{},best:[],beat:[],raceN:0,legend:false,ended:false,sponsors:[],callQ:[],called:[]};
 const early=SPONSORS.filter(q=>q.cls==0).sort(()=>Math.random()-.5);s.callQ=[{t:'misc',i:0},early[0].id,early[1].id,early[2].id];return s}
function queueCall(){save.callQ=save.callQ||[];save.called=save.called||[];save.sponsors=save.sponsors||[];const cc=save.cls,c=SPONSORS.filter(q=>q.cls<=cc&&q.cls>=cc-1&&!save.sponsors.includes(q.id)&&!save.called.includes(q.id)&&!save.callQ.includes(q.id));if(c.length)save.callQ.push(c[(Math.random()*c.length)|0].id)}
function callOf(e){return typeof e=='string'?{t:'offer',id:e}:e}
function queueMisc(){save.callQ=save.callQ||[];let i;do{i=(Math.random()*MISC.length)|0}while(i==save.lastMisc&&MISC.length>1);save.lastMisc=i;save.callQ.push({t:'misc',i})}
function sponsorMood(pos){const ch=pos>=4?.25:pos==3?.1:pos==2?.04:0;for(const id of (save.sponsors||[]).slice())if(Math.random()<ch){save.sponsors.splice(save.sponsors.indexOf(id),1);save.called.push(id);save.callQ.push({t:'quit',id,why:'lose'});return}}
function answerCall(yes){const e=callOf(save.callQ.shift());callOpen=null;
 if(e.t=='offer'){const sp=SPONSORS.find(q=>q.id==e.id);save.called.push(e.id);
  if(yes){const rv=save.sponsors.filter(id=>{const q=SPONSORS.find(z=>z.id==id);return q&&q.cat==sp.cat});save.sponsors.push(e.id);msgBox=sp.n+' is now on your car. They pay '+mk(sp.per)+' every race.';
   for(const r of rv)if(Math.random()<.6){save.sponsors.splice(save.sponsors.indexOf(r),1);save.callQ.push({t:'quit',id:r,why:'rival',rival:e.id})}
   sfxCash()}else{msgBox='Pena: You said no to '+sp.n+'? Brave.';sfxSel()}}
 else if(e.t=='quit'){const sp=SPONSORS.find(q=>q.id==e.id);msgBox='Pena: '+(sp?sp.n:'They')+' pulled out? Their sticker comes off with a hair dryer. Others will call.';sfxSel()}
 else{const m=MISC[e.i]||MISC[0];if(m.mk){save.money=Math.max(0,save.money+m.mk);m.mk>0?sfxCash():sfxSel()}else sfxSel();msgBox=null}
 writeSave()}
function newOwn(){return{parts:{},tyres:['winter','gravel'],setups:{}}}
function hasSave(){try{return !!localStorage.getItem(SAVE_KEY)}catch(e){return false}}
function loadSave(){try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&s.owned){s.sponsors=s.sponsors||[];s.callQ=s.callQ||[];s.called=s.called||[];return s}}catch(e){}return null}
function writeSave(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}}
const curDef=()=>carBy(save.car),curOwn=()=>{const o=save.owned[save.car];if(!o.look)o.look=defLook(curDef());fixLook(o.look);if(!o.tyres.includes('winter'))o.tyres.unshift('winter');return o};
function getSetup(ti){const o=curOwn();if(!o.setups[ti]){const rt=recTyre(TRACKS[ti]);o.setups[ti]=Object.assign({},DEF_SETUP,{tyre:o.tyres.includes(rt)?rt:'winter'})}return o.setups[ti]}

/* ---------- backgrounds ---------- */
const mStars=[],farT=[],nearT=[];(()=>{const r=rng(11);for(let i=0;i<80;i++)mStars.push({x:r()*LW|0,y:r()*100|0,p:r()*240|0,c:r()<.3?'#8f9cb8':'#4a5674'});
 for(let x=0;x<LW;x+=3+r()*4)farT.push({x,h:4+r()*7});for(let i=0;i<8;i++){nearT.push({x:r()*46,h:34+r()*34,b:168+r()*12});nearT.push({x:LW-r()*46,h:34+r()*34,b:168+r()*12})}nearT.sort((a,b)=>a.b-b.b)})();
const hillY=x=>104+Math.sin(x*.021)*7+Math.sin(x*.053+1)*4,groundY=x=>146+Math.sin(x*.03+2)*3;
function spruceSil(x,b,h,c1,c2){c1=c1||'#22304a';c2=c2||'#e8d8d8';g.fillStyle=c1;g.fillRect(x-1,b-h*.12,2,h*.12);for(let k=0;k<4;k++){const by=b-h*(.08+k*.21),ty=by-h*.32,w=h*(.3-k*.06);g.fillStyle=c1;tri(x,ty,x-w,by,x+w,by);g.fillStyle=c2;tri(x,ty,x-w*.8,by-h*.03,x-w*.1,by-h*.07)}}
function drawNight(){
 const gr=g.createLinearGradient(0,0,0,118);gr.addColorStop(0,'#3e5a96');gr.addColorStop(.45,'#9c8cbc');gr.addColorStop(.8,'#f0aa8c');gr.addColorStop(1,'#ffd49a');g.fillStyle=gr;g.fillRect(0,0,LW,118);
 g.fillStyle='rgba(255,255,255,.04)';for(let y=0;y<118;y+=3)g.fillRect(0,y,LW,1);
 for(const s of mStars)if(s.y<26){g.fillStyle='rgba(255,255,255,'+(.25+.2*Math.sin(fr*.02+s.p)).toFixed(2)+')';g.fillRect(s.x,s.y,1,1)}
 const sx=196,sy=102+Math.sin(fr*.002)*1.5;for(const [r,a] of [[70,.08],[40,.14],[22,.3]]){g.fillStyle='rgba(255,214,150,'+a+')';g.beginPath();g.arc(sx,sy,r,0,TAU);g.fill()}g.fillStyle='#fff3d8';g.beginPath();g.arc(sx,sy,11,0,TAU);g.fill();
 g.fillStyle='#8a80b0';g.beginPath();g.moveTo(0,LH);for(let x=0;x<=LW;x+=4)g.lineTo(x,hillY(x));g.lineTo(LW,LH);g.fill();
 g.fillStyle='#6e6a9c';for(const t of farT){const y=hillY(t.x)+1;tri(t.x,y-t.h,t.x-t.h*.3,y,t.x+t.h*.3,y)}
 g.fillStyle='#dcd2e2';g.beginPath();g.moveTo(0,LH);for(let x=0;x<=LW;x+=4)g.lineTo(x,groundY(x));g.lineTo(LW,LH);g.fill();
 g.fillStyle='#fbe6d6';for(let x=0;x<LW;x+=4)g.fillRect(x,groundY(x)|0,4,1.2);
 g.fillStyle='rgba(120,110,170,.22)';for(const t of nearT){const dir=t.x<LW/2?-1:1;g.beginPath();g.moveTo(t.x-3,t.b);g.lineTo(t.x+3,t.b);g.lineTo(t.x+dir*t.h*1.4,t.b+6);g.lineTo(t.x+dir*t.h*1.4-6*dir,t.b+8);g.fill()}
 for(const t of nearT)spruceSil(t.x,t.b,t.h);
 for(let i=0;i<40;i++){const f=FLAKES[i];g.fillStyle='rgba(255,255,255,'+(.4+f.z*.5).toFixed(2)+')';const s=f.z>.8?1.4:.8;g.fillRect(f.x,f.y,s,s)}}
function waveTitle(t,y,sz,cw){g.font='bold '+sz+'px monospace';g.textAlign='left';const x0=(LW-t.length*cw)/2;
 for(let i=0;i<t.length;i++){const yy=y+Math.sin(fr*.035+i*.55)*2.5,x=x0+i*cw;g.fillStyle='#03060c';g.fillText(t[i],x+1.5,yy+1.5);g.fillStyle='#33456a';g.fillText(t[i],x+.8,yy+.8);g.fillStyle='#e4eaf4';g.fillText(t[i],x,yy)}}

/* ---------- garage scene ---------- */
const GRR=rng(99),KNOTS=[],OIL=[];for(let i=0;i<34;i++)KNOTS.push([GRR()*320|0,GRR()*120|0]);for(let i=0;i<9;i++)OIL.push([124+GRR()*180,138+GRR()*52,5+GRR()*14,1.5+GRR()*3.5]);
function sign(x,y,w,h,bg,bd,lines,col,sz){g.fillStyle=bd;g.fillRect(x-1,y-1,w+2,h+2);g.fillStyle=bg;g.fillRect(x,y,w,h);const lh=sz+1.5,y0=y+h/2-(lines.length*lh)/2+sz*.82;lines.forEach((l,i)=>txt(l,x+w/2,y0+i*lh,col,sz,'center',0));g.fillStyle='#8a8a86';g.fillRect(x+1.5,y+1.5,1,1);g.fillRect(x+w-2.5,y+1.5,1,1)}
let garageParts=null,garageKey='';
function drawGarage(lookOv){const look=Object.assign({},lookOv||curOwn().look,{spon:save.sponsors||[]});
 const key=save.car+JSON.stringify(curOwn().parts)+JSON.stringify(look);if(key!=garageKey){garageKey=key;garageParts=carParts(curDef(),look,curOwn().parts)}
 const flick=false;
 g.fillStyle='#4a3c30';g.fillRect(0,0,LW,126);
 for(let x=0;x<LW;x+=13){g.fillStyle='#3a2f26';g.fillRect(x,0,1,126);g.fillStyle='#58483a';g.fillRect(x+1,0,1,126)}
 g.fillStyle='#1d1814';for(const [x,y] of KNOTS)g.fillRect(x,y,2,1);
 g.fillStyle='rgba(255,236,210,.05)';tri(195,14,110,126,300,126);
 g.fillStyle='#17130f';g.fillRect(0,122,LW,5);
 ['#666a72','#62666e','#5e626a','#5a5e66','#565a62','#52565e'].forEach((cl,i)=>{g.fillStyle=cl;g.fillRect(0,127+i*13,LW,13)});
 g.strokeStyle='rgba(20,22,26,.55)';g.lineWidth=.5;for(let x=-240;x<=560;x+=46){g.beginPath();g.moveTo(200+(x-200)*.35,127);g.lineTo(x,200);g.stroke()}
 g.beginPath();g.moveTo(0,158);g.lineTo(LW,158);g.stroke();
 for(const [x,y,rx,ry] of OIL){g.fillStyle='rgba(8,8,10,.45)';g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill()}
 g.fillStyle='#1c1e22';g.fillRect(150,184,22,6);g.fillStyle='#2e3036';for(let i=0;i<5;i++)g.fillRect(151+i*4.3,185,2,4);
 const wx=254,wy=22,ww=56,wh=42;g.fillStyle='#46372a';g.fillRect(wx-3,wy-3,ww+6,wh+6);
 g.save();g.beginPath();g.rect(wx,wy,ww,wh);g.clip();
 ['#6a86c0','#b49cc0','#f0b090','#ffd8a0'].forEach((cl,i)=>{g.fillStyle=cl;g.fillRect(wx,wy+i*11,ww,11)});
 g.fillStyle='rgba(255,220,160,.4)';g.beginPath();g.arc(wx+18,wy+34,9,0,TAU);g.fill();g.fillStyle='#fff3d8';g.beginPath();g.arc(wx+18,wy+34,4.5,0,TAU);g.fill();
 g.fillStyle='#3e4c72';for(let i=0;i<7;i++){const tx=wx+4+i*9,th=14+(i*7)%9;tri(tx,wy+wh-th,tx-4,wy+wh,tx+4,wy+wh)}
 g.fillStyle='#f4e2da';g.fillRect(wx,wy+wh-4,ww,4);
 for(let i=0;i<40;i++){const f=FLAKES[i];g.fillStyle='rgba(220,230,245,.85)';g.fillRect(wx+f.x*ww/LW,wy+f.y*wh/LH,.8,.8)}
 g.restore();
 g.fillStyle='#46372a';g.fillRect(wx+ww/2-1,wy,2,wh);g.fillRect(wx,wy+wh/2-1,ww,2);g.fillStyle='#5a4632';g.fillRect(wx-5,wy+wh+3,ww+10,3);
 g.fillStyle='rgba(230,238,250,.55)';for(let i=0;i<10;i++){g.fillRect(wx+(i*3)%9,wy+wh-2-(i*5)%8,1,1);g.fillRect(wx+ww-1-(i*3)%9,wy+(i*5)%8,1,1)}
 g.fillStyle='rgba(255,206,150,.13)';g.beginPath();g.moveTo(wx,wy+wh);g.lineTo(wx+ww,wy+wh);g.lineTo(wx-40,200);g.lineTo(wx-150,200);g.closePath();g.fill();
 g.fillStyle='rgba(255,230,190,.5)';for(let i=0;i<14;i++){const t=(fr*.002+i*.37)%1,mx=wx+20-t*130+Math.sin(fr*.01+i)*6,my=wy+wh+t*120;g.fillRect(mx,my,.8,.8)}
 g.fillStyle='#2a2420';g.beginPath();g.arc(130,27,8.5,0,TAU);g.fill();g.fillStyle='#ece6d6';g.beginPath();g.arc(130,27,7.5,0,TAU);g.fill();g.strokeStyle='#222';g.lineWidth=.8;
 {const mn=20+((fr/600)|0)%40,ha=(7+mn/60)/12*TAU-Math.PI/2,ma=mn/60*TAU-Math.PI/2;g.beginPath();g.moveTo(130,27);g.lineTo(130+Math.cos(ha)*4,27+Math.sin(ha)*4);g.moveTo(130,27);g.lineTo(130+Math.cos(ma)*6,27+Math.sin(ma)*6);g.stroke()}
 sign(254,71,56,13,'#dcdcd2','#2f7a3a',['SMOKING','RECOMMENDED'],'#2f7a3a',5.5);
 g.fillStyle='#8a8a86';g.fillRect(205,38,2,3);g.fillStyle='#ece8dc';g.fillRect(190,41,32,42);g.fillStyle='#c4c0b4';g.fillRect(190,81,32,2);g.fillStyle='#a03028';g.fillRect(190,41,32,11);txt('1996',206,48,'#f6eee6',7,'center',0);txt('JANUARY',206,58,'#3a3a3a',5,'center',0);
 g.fillStyle='#55555a';for(let r=0;r<4;r++)for(let cc=0;cc<7;cc++)g.fillRect(193+cc*3.8,62+r*4.6,2.2,2.2);g.strokeStyle='#c03028';g.lineWidth=.7;g.strokeRect(203.8,66,4.4,4.2);
 g.fillStyle='#6a5638';g.fillRect(122,62,60,32);g.fillStyle='#4a3c28';for(let x=124;x<182;x+=4)for(let y=64;y<94;y+=4)g.fillRect(x,y,.8,.8);
 g.fillStyle='#9aa0a8';for(let i=0;i<4;i++){g.fillRect(128+i*6,67,1.6,16-i*2);g.beginPath();g.arc(128.8+i*6,67,2,0,TAU);g.fill()}
 g.fillStyle='#5a3a22';g.fillRect(156,66,1.8,18);g.fillStyle='#8a8a90';g.fillRect(152.5,65,9,3.5);g.fillStyle='#b04030';g.fillRect(166,68,10,3);g.fillStyle='#9aa0a8';g.fillRect(170,71,2,12);
 g.fillStyle='#5a4630';g.fillRect(118,100,72,5);g.fillStyle='#3a2c1e';g.fillRect(120,105,3,18);g.fillRect(185,105,3,18);g.fillRect(118,114,72,2);
 g.fillStyle='#4a5a6a';g.fillRect(124,95,10,5);g.fillRect(127,93,4,2);
 g.fillStyle='#141416';g.fillRect(153,98,18,2.5);g.fillStyle='#1e1e22';g.fillRect(164,80,7,19);g.fillStyle='#2a2a30';g.fillRect(153,79,18,6);g.fillStyle='#3a3a42';g.fillRect(153,79,18,1.2);
 g.fillStyle='rgba(150,170,190,.55)';g.fillRect(154.5,88,9,10);g.fillStyle='#3a1e0c';g.fillRect(155,92+Math.sin(fr*.01)*.4,8,5.6);g.fillStyle='#5a3218';g.fillRect(155,92,8,1);
 g.fillStyle='rgba(255,236,200,.7)';for(let i=0;i<3;i++){const t=((fr*.03+i*.33)%1);g.fillRect(156+((i*3+fr*.01)%6),97-t*5,.8,.8)}
 g.fillStyle='#1e1e22';g.fillRect(154,86.5,10,1.5);g.fillRect(162.5,89,1.5,6);g.fillStyle=(fr>>5)&1?'#ff3a2a':'#c02818';g.fillRect(166.5,95,2,1.6);
 for(let i=0;i<7;i++){const t=(fr*.012+i/7)%1,x=158+Math.sin(t*7+i*1.7)*3*t+t*2,y=79-t*24,r=.8+t*2.4;g.fillStyle='rgba(235,238,242,'+(.42*(1-t)).toFixed(3)+')';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
 g.fillStyle='#6a3a2a';g.fillRect(172,94,14,6);g.fillStyle='#c8b070';g.fillRect(174,95.5,6,2);g.fillStyle='#222';g.fillRect(182,95,2,4);
 g.fillStyle='#6a2a22';g.fillRect(262,98,20,28);g.fillStyle='#521e18';for(const y of[104,112,120])g.fillRect(262,y,20,1.5);g.fillStyle='#7a3428';g.fillRect(262,98,3,28);txt('OIL',272,111,'#d8b46a',5.5,'center',0);
 g.save();g.translate(0,5);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(257,97,30,2);g.fillStyle='#e8e2ce';g.beginPath();g.moveTo(256,97);g.lineTo(287,95);g.lineTo(285,80);g.lineTo(257,82);g.closePath();g.fill();g.strokeStyle='#b8b09a';g.lineWidth=.5;g.stroke();
 g.fillStyle='#2a2a30';g.fillRect(259,82.5,24,3.2);txt('CLASSIFIEDS',271,85.3,'#e8e2ce',3.2,'center',0);g.fillStyle='#6a6a72';for(let r=0;r<4;r++)for(let cc=0;cc<3;cc++)g.fillRect(259.5+cc*8,87.5+r*2,6.5-((r+cc)%2)*2,.7);g.fillStyle='#b03028';g.fillRect(275,93.3,7,1.4);g.restore();
 g.fillStyle='rgba(10,8,6,.6)';g.beginPath();g.ellipse(276,130,9,2.5,0,0,TAU);g.fill();
 for(let i=0;i<4;i++){const y=118-i*8;g.fillStyle='#16161a';g.fillRect(285,y,28,8);g.fillStyle='#24242a';g.fillRect(285,y,28,1.2);g.fillStyle='#0c0c0e';g.fillRect(285,y+6.5,28,1.5)}
 g.fillStyle='#202024';g.beginPath();g.ellipse(299,94,14,3.5,0,0,TAU);g.fill();g.fillStyle='#0a0a0c';g.beginPath();g.ellipse(299,94,7,1.8,0,0,TAU);g.fill();
 g.fillStyle='#7a2a20';g.fillRect(240,112,12,14);g.fillStyle='#5a1e18';g.fillRect(242,109,6,3);g.fillRect(240,118,12,1);
 g.fillStyle='#3a3a3a';g.fillRect(150,11,90,3);g.fillStyle=flick?'#6a7268':'#eef4e6';g.fillRect(152,14,86,1.6);
 g.fillStyle='#2a4a7a';g.fillRect(138,95.5,13,4.5);g.fillStyle='#e8e0c8';g.fillRect(139,95,11,1.2);g.fillStyle='#b04030';g.fillRect(148,95,1,5);
 drawLeftWall();
 drawDog();
 {const CX=214,CY=132,SC=290,pj=showPj(CX,CY,SC),st_=floorAt(CX,CY,SC,-40,122),sx=st_[0],sz=st_[1],hm=Math.atan2(-sz,-sx),q=clamp((driveIn-.2)/.58,0,1),e=1-Math.pow(1-q,3);let th=-2.5+carRot,ox=0,oz=0;
  if(driveIn<1){const b=clamp((q-.55)/.45,0,1),bb=b*b*(3-2*b);ox=sx*(1-e);oz=sz*(1-e);th=hm+wrapA(th-hm)*bb}
  g.save();g.beginPath();g.moveTo(0,142);g.lineTo(30,127);g.lineTo(LW,127);g.lineTo(LW,LH);g.lineTo(0,LH);g.closePath();g.clip();drawSnowTracks(pj,sx,sz,ox,oz);g.restore();
  if(driveIn<1){g.save();g.beginPath();g.rect(30,0,LW-30,LH);g.moveTo(3,20);g.lineTo(27,26);g.lineTo(27,127);g.lineTo(3,138);g.closePath();g.moveTo(0,142);g.lineTo(30,127);g.lineTo(30,LH);g.lineTo(0,LH);g.closePath();g.clip('nonzero');drawShowCar(CX,CY,SC,th,garageParts,1,0,ox,oz);g.restore()}else drawShowCar(CX,CY,SC,th,garageParts,1,0,ox,oz)}
 drawFlies();
 if(flick){g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,0,LW,LH)}}
function drawPhone(){const rg=save&&save.callQ&&save.callQ.length&&!callOpen,sh=rg&&(fr>>2)&1?1:0,x=44+sh,y=71;
 g.fillStyle='#7a6a50';g.fillRect(x-1,y-1,12,19);g.fillStyle='#a83228';g.fillRect(x,y,10,17);g.fillStyle='#e6dcc4';g.beginPath();g.arc(x+5,y+11,3.4,0,TAU);g.fill();g.fillStyle='#a83228';g.beginPath();g.arc(x+5,y+11,1.3,0,TAU);g.fill();
 g.fillStyle='#2a2422';for(let i=0;i<8;i++){const a=i/8*TAU;g.fillRect(x+5+Math.cos(a)*2.4-.4,y+11+Math.sin(a)*2.4-.4,.8,.8)}
 g.fillStyle='#8a2620';g.fillRect(x-1,y+1+(rg&&(fr>>1)&1?-1.5:0),12,3);g.strokeStyle='#5a1a14';g.lineWidth=.6;g.beginPath();for(let i=0;i<10;i++){g.lineTo(x+10+Math.sin(i*1.6)*1.2,y+4+i*1.6)}g.stroke();
 if(rg){txt('RING!',x+5+(sh?1:-1),y-4,'#ffe080',5.5,'center',0)}}
function floorAt(cx,cy,sc,x,y){const a=(x-cx)/sc,b=-(y-cy)/sc,dir=[MF[0]+MR[0]*a+MU[0]*b,MF[1]+MR[1]*a+MU[1]*b,MF[2]+MR[2]*a+MU[2]*b],t=-ME[1]/dir[1];return[ME[0]+dir[0]*t,ME[2]+dir[2]*t]}
function doorOpen(){const p=driveIn;if(p>=1)return 0;return p<.18?p/.18:p<.82?1:Math.max(0,1-(p-.82)/.14)}
let trackSeed=1;
function drawSnowTracks(pj,sx,sz,ox,oz){const L=Math.hypot(sx,sz)||1,dx=-sx/L,dz=-sz/L,nx=-dz,nz=dx,R=rng(trackSeed),done=1-Math.hypot(ox,oz)/L;
 for(const side of[-1,1])for(let t=0;t<done-.04;t+=.016){const a=R()*.08,px=sx+(-sx)*t+nx*side*.46+(R()-.5)*.05,pz=sz+(-sz)*t+nz*side*.46+(R()-.5)*.05,al=.9*(1-t*.55)*(.65+R()*.35);if(al<.05)continue;
  const w=.2+a,ln=.24,c=[[px-dx*ln-nx*w,0,pz-dz*ln-nz*w],[px+dx*ln-nx*w,0,pz+dz*ln-nz*w],[px+dx*ln+nx*w,0,pz+dz*ln+nz*w],[px-dx*ln+nx*w,0,pz-dz*ln+nz*w]].map(pj);g.fillStyle='rgba(244,247,252,'+al.toFixed(2)+')';
  g.beginPath();c.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()}
 if(driveIn>=1){const c=pj([0,0,0]);g.fillStyle='rgba(30,40,60,.18)';g.beginPath();g.ellipse(c[0],c[1]+2,70,10,0,0,TAU);g.fill()}}
function drawDog(){const x=100,y=163,b=1+.05*Math.sin(fr*.045);g.fillStyle='#4a5a7a';g.beginPath();g.ellipse(x,y+3,22,6,0,0,TAU);g.fill();g.fillStyle='#5a6a8a';g.beginPath();g.ellipse(x,y+2,20,4.5,0,0,TAU);g.fill();
 g.fillStyle='#c86a24';g.beginPath();g.ellipse(x+2,y-3*b,13,6*b,0,0,TAU);g.fill();g.fillStyle='#e08a3c';g.beginPath();g.ellipse(x+3,y-4*b,11,4.6*b,0,0,TAU);g.fill();
 g.strokeStyle='#c86a24';g.lineWidth=3;g.beginPath();g.arc(x+4,y-1,11,.15,1.3);g.stroke();g.fillStyle='#f6e2c8';g.beginPath();g.ellipse(x-7,y+.5,4,2.4,0,0,TAU);g.fill();
 g.fillStyle='#d47830';g.beginPath();g.ellipse(x-10,y-2,6,4.4,-.2,0,TAU);g.fill();g.fillStyle='#f0b070';g.beginPath();g.ellipse(x-15,y-.5,3.2,2.2,0,0,TAU);g.fill();g.fillStyle='#2a1a10';g.fillRect(x-18,y-1.2,1.4,1.2);
 g.fillStyle='#9a4a18';tri(x-11,y-6,x-6,y-6.5,x-7,y-1.5);g.strokeStyle='#2a1a10';g.lineWidth=.6;g.beginPath();g.moveTo(x-13,y-3);g.lineTo(x-11,y-2.6);g.stroke();
 for(let i=0;i<3;i++){const t=((fr*.006)+i/3)%1;g.globalAlpha=1-t;txt('z',x-14+t*8+i,y-8-t*16,'#e8eef8',4+t*3,'center',0);g.globalAlpha=1}}
function drawFlies(){g.strokeStyle='#4a4a4a';g.lineWidth=.4;const sw=Math.sin(fr*.012)*1.2;g.beginPath();g.moveTo(246,0);g.lineTo(246+sw*.4,10);g.stroke();
 g.save();g.translate(246+sw*.4,10);g.rotate(sw*.03);g.fillStyle='#b8902c';g.fillRect(-1.6,0,3.2,26);g.fillStyle='#d8b048';g.fillRect(-1.6,0,1,26);g.fillStyle='#1a1a1a';for(const [fx_,fy_] of[[-.6,4],[.7,9],[-.3,15],[.5,19],[0,23]])g.fillRect(fx_-.5,fy_,1.1,.9);g.restore();
 for(let i=0;i<1;i++){const s1=1+i*.31,x=170+70*Math.sin(fr*.011*s1+i*2.1)+9*Math.sin(fr*.13*s1+i),y=58+26*Math.sin(fr*.016*s1+i*1.3)+4*Math.sin(fr*.17+i*3);g.fillStyle='rgba(220,225,235,.6)';g.fillRect(x-1.2,y-1.1+((fr>>1)&1)*.4,1,.7);g.fillRect(x+.3,y-1.1+((fr>>1)&1)*.4,1,.7);g.fillStyle='#111';g.fillRect(x-.6,y-.5,1.3,1)}}
function drawLeftWall(){
 {const o=doorOpen();g.fillStyle='#3a3028';g.beginPath();g.moveTo(0,0);g.lineTo(30,6);g.lineTo(30,127);g.lineTo(0,142);g.closePath();g.fill();
  const L=(t,y0,y1)=>[3+t*24,y0+(y1-y0)*0],top=t=>20+t*6,bot=t=>138-t*11;
  g.save();g.beginPath();g.moveTo(3,top(0));g.lineTo(27,top(1));g.lineTo(27,bot(1));g.lineTo(3,bot(0));g.closePath();g.clip();
  const sg=g.createLinearGradient(0,20,0,140);sg.addColorStop(0,'#9cc0e8');sg.addColorStop(.55,'#f6d2b0');sg.addColorStop(.56,'#f2f0f6');sg.addColorStop(1,'#dcdce8');g.fillStyle=sg;g.fillRect(0,0,30,142);
  g.fillStyle='#2e3a5a';for(let i=0;i<4;i++)tri(6+i*6,88-i*2,2+i*6,96,10+i*6,96);
  const hh=1-o;for(let i=0;i<14;i++){const f0=i/14,f1=(i+1)/14;if(f0>=hh)break;const yA=t=>top(t)+(bot(t)-top(t))*f0,yB=t=>top(t)+(bot(t)-top(t))*Math.min(f1,hh);
   g.fillStyle=i%2?'#7a8270':'#848c7a';g.beginPath();g.moveTo(3,yA(0));g.lineTo(27,yA(1));g.lineTo(27,yB(1));g.lineTo(3,yB(0));g.closePath();g.fill()}
  g.restore();g.strokeStyle='#1e1812';g.lineWidth=1.4;g.beginPath();g.moveTo(3,top(0));g.lineTo(27,top(1));g.lineTo(27,bot(1));g.lineTo(3,bot(0));g.closePath();g.stroke();
  if(o>0){g.fillStyle='rgba(255,236,210,'+(.16*o).toFixed(3)+')';g.beginPath();g.moveTo(27,bot(1));g.lineTo(3,bot(0));g.lineTo(120,200);g.lineTo(200,200);g.closePath();g.fill()}}
 g.fillStyle='#6a4a2a';g.fillRect(50,46,16,22);g.fillStyle='#f0ece0';g.fillRect(52,50,12,16);g.fillStyle='#8a8a90';g.fillRect(55,44,6,4);
 g.fillStyle='#7a7a84';for(let i=0;i<5;i++)g.fillRect(53.5,53+i*2.6,9-(i%2)*3,.7);g.fillStyle='#b04030';g.fillRect(53.5,63.5,5,.8);
 g.fillStyle='#5a4632';g.fillRect(70,62,44,3);g.fillStyle='#3a2c1e';g.fillRect(73,65,2,5);g.fillRect(109,65,2,5);
 for(const [x,cl] of [[73,'#c03028'],[83,'#2c5aa8'],[93,'#e0b030'],[103,'#e8e8e4']]){g.fillStyle='#8a8a90';g.fillRect(x,52,8,10);g.fillStyle=cl;g.fillRect(x,54,8,6);g.fillStyle='#b0b0b6';g.fillRect(x,51,8,1.5);g.fillStyle=cl;g.fillRect(x+2,60,1,3)}
 g.fillStyle='#606068';g.fillRect(80,40,11,4);g.fillRect(82,44,3,6);g.fillStyle='#909098';g.fillRect(90,41,6,2);
 g.fillStyle='#8a2420';g.fillRect(58,88,50,38);g.fillStyle='#a8302a';g.fillRect(58,88,50,4);
 for(let i=0;i<5;i++){g.fillStyle='#6a1a18';g.fillRect(60,95+i*6,46,.8);g.fillStyle='#c8c8cc';g.fillRect(78,97+i*6,10,1.2)}
 g.fillStyle='#202022';g.fillRect(60,126,4,3);g.fillRect(102,126,4,3);g.fillStyle='#b8b8c0';g.fillRect(55,90,2,14);
 g.fillStyle='#9aa0a8';g.fillRect(64,85.5,14,1.6);g.fillStyle='#d0a030';g.fillRect(84,84.5,4,2.2);g.fillStyle='#9aa0a8';g.fillRect(88,85.2,10,1);drawPhone()}
const GSPOTS=[
 {id:'race',x:187,y:37,w:38,h:49,tip:'GO RACING - THE RACE CALENDAR',act:()=>go('events',evSel)},
 {id:'tune',x:56,y:82,w:54,h:46,tip:'TUNE THE CAR - TOOL CHEST',act:()=>{tuneTrack=0;go('tune')}},
 {id:'tune',x:121,y:61,w:62,h:34,tip:'TUNE THE CAR - TOOL BOARD',act:()=>{tuneTrack=0;go('tune')}},
 {id:'parts',x:255,y:84,w:61,h:44,tip:'BUY PARTS - THE NEWSPAPER CLASSIFIEDS',act:()=>go('parts')},
 {id:'paint',x:68,y:36,w:48,h:34,tip:'PAINT & BODY SHOP',act:()=>{draft=Object.assign({},curOwn().look);go('paint')}},
 {id:'dealer',x:250,y:18,w:64,h:52,tip:'CAR DEALER - SEE CARS FOR SALE',act:()=>{go('dealer');sel=CARS.findIndex(x=>x.id==save.car)}},
 {id:'notebook',x:135,y:91,w:19,h:11,tip:'PENA\'S NOTEBOOK',act:()=>go('notebook')},
 {id:'data',x:47,y:42,w:22,h:28,tip:'LAST RUN DATA - CLIPBOARD',act:()=>go('data')},
 {id:'dog',x:76,y:151,w:48,h:20,tip:'SHH... LOKI IS SLEEPING',act:()=>{msgBox='Pena: That is Loki. He has slept through three engine rebuilds and one small fire.'}},
 {id:'coffee',x:152,y:76,w:20,h:25,tip:'COFFEE MAKER - HAVE A CUP',act:()=>{msgBox='Pena: '+PENA_TIPS[(Math.random()*PENA_TIPS.length)|0];for(let i=0;i<8;i++)setTimeout(()=>AC&&bubble(.035),i*60)}},
 {id:'phone',x:42,y:66,w:15,h:26,tip:'TELEPHONE',act:()=>{if(save.callQ&&save.callQ.length)callOpen=save.callQ[0];else msgBox='Pena: Nobody is calling right now.'}},
 {id:'radio',x:171,y:90,w:18,h:12,tip:'RADIO ON / OFF',act:()=>{radioOn=!radioOn;sfxSel()}},
 {id:'quit',x:0,y:8,w:28,h:128,tip:'GARAGE DOOR - SAVE & QUIT',act:()=>{writeSave();go('title')}}];
const GORDER=['race','tune','parts','paint','dealer','notebook','data','phone','coffee','radio','quit'];
function garageSpots(){hot(130,80,190,90,{drag:1,tip:'DRAG TO TURN THE CAR'});for(const sp of GSPOTS)hot(sp.x,sp.y,sp.w,sp.h,{click:()=>{if(driveIn<1)return;sfxOk();msgBox=sp.id=='coffee'?msgBox:null;sp.act()},tip:sp.tip,gid:sp.id});
 let h=hotAt(MX,MY);if(lastInput=='key'){const id=GORDER[gsel%GORDER.length];h=HOT.find(q=>q.gid==id)}
 if(!h||!h.tip)return;const pc=pulseCol();g.lineWidth=1;g.strokeStyle=pc;if(!h.drag)g.strokeRect(h.x+.5,h.y+.5,h.w-1,h.h-1);
 const tw=h.tip.length*4.3+10,tx=clamp((lastInput=='key'?h.x+h.w/2:MX)-tw/2,2,LW-tw-2),ty=clamp((lastInput=='key'?h.y:MY)-16,12,LH-14);
 g.fillStyle='rgba(6,8,14,.92)';g.fillRect(tx,ty,tw,11);g.strokeRect(tx+.5,ty+.5,tw-1,10);txt(h.tip,tx+tw/2,ty+8,'#fff0d0',7,'center',0)}
function backBtn(){const x=LW-48,y=186,w=44,h=11,on=hot(x,y,w,h,{click:()=>SCREENS[scr].key('esc')});g.fillStyle=on?PAL.sel:'rgba(6,10,20,.9)';g.fillRect(x,y,w,h);g.strokeStyle=on?pulseCol():PAL.bd;g.lineWidth=.8;g.strokeRect(x+.5,y+.5,w-1,h-1);txt('< BACK',x+w/2,y+8,PAL.txt,7,'center',0)}
function btn(label,x,y,w,cb){const on=hot(x,y,w,11,{click:cb});g.fillStyle=on?PAL.sel:'rgba(6,10,20,.9)';g.fillRect(x,y,w,11);g.strokeStyle=on?pulseCol():PAL.bd;g.lineWidth=.8;g.strokeRect(x+.5,y+.5,w-1,10);txt(label,x+w/2,y+8,PAL.txt,7,'center',0)}
function keycap(x,y,lab,w){w=w||Math.max(12,lab.length*4.6+6);g.fillStyle='#d8d4c8';g.fillRect(x,y,w,11);g.fillStyle='#a8a498';g.fillRect(x,y+9,w,2);g.strokeStyle='#4a4840';g.lineWidth=.6;g.strokeRect(x+.3,y+.3,w-.6,10.4);txt(lab,x+w/2,y+7.6,'#222',6.5,'center',0);return w}
function briefState(){const P=pending,tr=TRACKS[P.ti],own=curOwn(),su=getSetup(P.ti),rec=recTyre(tr),hasRec=own.tyres.includes(rec),part=PARTS.find(q=>q.tyre==rec),cost=part?partCost(part,curDef()):0;
 return{P,tr,own,su,rec,hasRec,cost,canStart:hasRec||save.money<cost}}
function drawBrief(){briefT++;drawNight();dim();const B=briefState(),P=B.P,tr=B.tr;panel(10,10,300,186,'STAGE  -  '+tr.n);
 stageMap(P.ti,16,26,112,62);let y=98;
 txt(P.mode=='race'?'RACE · 4 CARS':P.mode=='practice'?'PRACTICE':'RECORD RUN',16,y,PAL.warm,7.5);y+=9;txt(SURF[tr.surf].n+' · '+tr.bumpTxt,16,y,PAL.txt,6);y+=8;txt(tr.w,16,y,PAL.dim,6);y+=8;txt('WEATHER: '+(WXS[P.wx]||WXS.clear).n,16,y,P.wx&&P.wx!='clear'?PAL.warm:PAL.dim,6);y+=8;txt(stageKm(P.ti)+' KM · RECORD '+fmt(tr.rec),16,y,PAL.dim,6);
 para(tr.ch,136,32,164,PAL.txt,10,7);
 g.fillStyle='rgba(22,32,58,.95)';g.fillRect(14,132,292,30);g.strokeStyle=PAL.bd;g.lineWidth=.8;g.strokeRect(14.5,132.5,291,29);
 txt('TIRES',20,142,PAL.warm,7.5);txt('RECOMMENDED FOR '+SURF[tr.surf].n+':',56,142,PAL.lab,6);txt(tyreBy(B.rec).n,202,142,B.hasRec?PAL.grn:PAL.red,6.5);
 txt('FITTED',20,155,PAL.lab,6.5);{const on=hot(54,147,118,11,{click:()=>SCREENS.brief.key(MX<113?'left':'right')});if(on){g.fillStyle=PAL.sel;g.fillRect(54,147,118,11)}txt('<  '+tyreBy(B.su.tyre).n+'  >',113,155,PAL.txt,6.5,'center')}
 if(!B.hasRec)btn('BUY '+tyreBy(B.rec).n.split(' ')[0]+' '+mk(B.cost),180,147,120,()=>SCREENS.brief.key('b'));
 else txt(B.su.tyre==B.rec?'GOOD CHOICE':'NOT THE RECOMMENDED TIRES',240,155,B.su.tyre==B.rec?PAL.grn:PAL.red,6,'center');
 const pr=1;
 btn('TUNE CAR (T)',136,168,72,()=>SCREENS.brief.key('t'));
 if(pr>=1){if(B.canStart)btn(B.hasRec?'START (ENTER)':'START ANYWAY',214,168,88,()=>SCREENS.brief.key('enter'));else txt('BUY THE TIRES FIRST',258,176,PAL.red,6.5,'center')}
 backBtn()}
function stageKm(ti){const t=TRACKS[ti];if(t._km)return t._km;let L=0,p0=null;const n=240;for(let i=0;i<=n;i++){const p=t.open?t.path(i/n):t.path(i/n*TAU);if(p0)L+=Math.hypot(p[0]-p0[0],p[1]-p0[1]);p0=p}if(t.open)L*=(PN-114)/PN;t._km=(L*2.3/1000).toFixed(1);return t._km}
function stageMap(ti,x,y,w,h){const t=TRACKS[ti],sx=w/N,sy=h/N;
 g.fillStyle=t.surf=='gravel'?'#6e9a58':t.surf=='ice'?'#d4dcea':'#e4e8f0';g.fillRect(x,y,w,h);
 if(t.lake){g.fillStyle='#9ab4d4';g.beginPath();g.ellipse(x+N/2*sx,y+N/2*sy,t.lake[0]*sx,t.lake[1]*sy,0,0,TAU);g.fill()}
 const R=rng(ti*13+7);g.fillStyle=t.surf=='gravel'?'#3e6a3a':'#5a7a64';for(let i=0;i<70;i++)g.fillRect(x+R()*(w-2),y+R()*(h-2),1.2,1.6);
 const pts=[];for(let i=0;i<=140;i++){const p=t.open?t.path(i/140):t.path(i/140*TAU);pts.push([x+p[0]*sx,y+p[1]*sy])}
 g.lineJoin='round';g.lineCap='round';g.strokeStyle='#1a1a20';g.lineWidth=3;g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.stroke();
 g.strokeStyle=t.surf=='gravel'?'#d8b080':t.surf=='ice'?'#7a9ac8':'#ffffff';g.lineWidth=1.6;g.stroke();g.lineCap='butt';g.lineJoin='miter';
 const st=t.open?pts[Math.round(140*24/PN)]:pts[0],fi=t.open?pts[Math.round(140*(PN-90)/PN)]:pts[0];
 for(let k=0;k<4;k++){g.fillStyle=k%3?'#fff':'#111';g.fillRect(fi[0]-2+(k&1)*2,fi[1]-2+(k>>1)*2,2,2)}
 g.fillStyle='#20c050';g.beginPath();g.arc(st[0],st[1],2.4,0,TAU);g.fill();g.strokeStyle='#0a3018';g.lineWidth=.6;g.stroke();
 g.strokeStyle='#2e3b58';g.lineWidth=.8;g.strokeRect(x+.5,y+.5,w-1,h-1)}
function unlockedStages(){return TRACKS.map((t,i)=>i)}
function sponPlate(sp,cx,y){const s=sp.s,lg=LOGOS[sp.logo],cw=(lg?6:0)+s.length*4-1,px=1.6,w=cw*px+8,x=cx-w/2;g.fillStyle=rgbs(...sp.col);g.fillRect(x,y,w,5*px+6);g.strokeStyle='#000';g.lineWidth=.6;g.strokeRect(x,y,w,5*px+6);g.fillStyle=rgbs(...sp.tc);
 const put=(c0,c1,r)=>g.fillRect(x+4+c0*px,y+3+r*px,(c1-c0)*px,px);if(lg)for(const[c0,c1,r]of bmRuns(lg))put(c0,c1,r);for(const[c0,c1,r]of txtRuns(s))put(c0+(lg?6:0),c1+(lg?6:0),r)}
function drawCall(){const e=callOf(save.callQ[0]||'');g.fillStyle='rgba(2,4,8,.55)';g.fillRect(0,0,LW,LH);panel(40,30,240,140,'INCOMING CALL');let y;
 if(e.t=='offer'){const sp=SPONSORS.find(q=>q.id==e.id);if(!sp){save.callQ.shift();callOpen=null;return}txt(sp.n,LW/2,52,PAL.warm,9,'center');sponPlate(sp,LW/2,56);y=78;y+=para('"'+sp.text+'"',52,y,216,PAL.txt,9,6.8)+5;
  txt('OFFER: '+mk(sp.per)+' PER RACE + '+mk(sp.win)+' PER WIN',LW/2,y,PAL.grn,6.8,'center');y+=9;
  const n=(save.sponsors||[]).length,rv=(save.sponsors||[]).map(id=>SPONSORS.find(q=>q.id==id)).filter(q=>q&&q.cat==sp.cat);
  txt('ON YOUR CAR: '+(n?n+' SPONSOR'+(n>1?'S':''):'NOBODY YET'),LW/2,y,PAL.lab,5.8,'center');y+=8;
  if(rv.length)txt('RIVAL OF '+rv.map(q=>q.n).join(', ')+' - THEY MAY QUIT!',LW/2,y,PAL.red,5.6,'center');
  btn('ACCEPT',84,152,70,()=>answerCall(true));btn('DECLINE',166,152,70,()=>answerCall(false))}
 else if(e.t=='quit'){const sp=SPONSORS.find(q=>q.id==e.id)||SPONSORS[0],rv=e.rival?SPONSORS.find(q=>q.id==e.rival):null;txt(sp.n,LW/2,52,PAL.red,9,'center');sponPlate(sp,LW/2,56);y=78;
  const t=(e.why=='rival'&&rv?QUIT_RIVAL:QUIT_LOSE[sp.id.length%QUIT_LOSE.length]).replace('{N}',sp.n).replace('{R}',rv?rv.n:'');y+=para('"'+t+'"',52,y,216,PAL.txt,9,6.8)+6;
  txt('SPONSOR DEAL ENDED',LW/2,y,PAL.red,7,'center');btn('HANG UP',125,152,70,()=>answerCall(true))}
 else{const m=MISC[e.i]||MISC[0];txt(m.who,LW/2,54,PAL.warm,9,'center');y=70;y+=para('"'+m.text+'"',52,y,216,PAL.txt,9,6.8)+6;
  if(m.mk)txt(m.mk>0?'+'+mk(m.mk):'-'+mk(-m.mk),LW/2,y,m.mk>0?PAL.grn:PAL.red,7.5,'center');btn('HANG UP',125,152,70,()=>answerCall(true))}}
function noteIcon(cx,cy,n,col){g.strokeStyle=col;g.fillStyle=col;g.lineWidth=2;g.lineCap='round';
 if(n.type=='jump'){g.beginPath();g.moveTo(cx-9,cy+6);g.lineTo(cx-2,cy+6);g.lineTo(cx+2,cy+1);g.lineTo(cx+9,cy+6);g.stroke();g.beginPath();g.arc(cx,cy-3,4,Math.PI*1.1,Math.PI*1.9);g.stroke();g.lineCap='butt';return}
 const ang={EASY:.6,MEDIUM:1.2,SHARP:1.9,HAIRPIN:2.9}[n.sev]||1,d=n.dir>0?1:-1,r=6;g.lineWidth=2.6;g.beginPath();g.moveTo(cx-d*4,cy+10);g.lineTo(cx-d*4,cy+1);
 const ox=cx-d*4+d*r,oy=cy+1;let a0=d>0?Math.PI:0,a1=a0+d*ang;for(let i=0;i<=8;i++){const a=a0+(a1-a0)*i/8;g.lineTo(ox+Math.cos(a)*r,oy-Math.sin(a)*r*(d>0?1:1))}g.stroke();
 const ex=ox+Math.cos(a1)*r,ey=oy-Math.sin(a1)*r,ta=Math.atan2(-Math.cos(a1)*d,-Math.sin(a1)*d);g.beginPath();g.moveTo(ex+Math.cos(ta)*5,ey+Math.sin(ta)*5);g.lineTo(ex+Math.cos(ta+2.4)*5,ey+Math.sin(ta+2.4)*5);g.lineTo(ex+Math.cos(ta-2.4)*5,ey+Math.sin(ta-2.4)*5);g.closePath();g.fill();g.lineCap='butt'}
function topBar(){g.fillStyle='rgba(4,6,12,.9)';g.fillRect(0,0,LW,10);const d=curDef();txt(mk(save.money),4,7.5,PAL.warm,7);txt('CLASS '+CLASSES[save.cls].id+'  ·  '+d.n,LW/2,7.5,PAL.txt,7,'center');txt('SPONSORS: '+(save.sponsors||[]).length+([0,1,2].some(i=>save.beat[i])?'  RECORDS '+[0,1,2].filter(i=>save.beat[i]).length+'/3':''),LW-4,7.5,PAL.dim,7,'right')}
function penaTip(){if(save.callQ&&save.callQ.length)return 'The phone is ringing! Are you going to answer it?';if(!LAST&&save.raceN==0)return 'Morning! Calendar = races, tool chest = tuning, newspaper = parts, window = cars. Drag the car to turn it.';
 return PENA_TIPS[tipIdx%PENA_TIPS.length]}
function penaBox(s){g.fillStyle='rgba(6,8,14,.9)';g.fillRect(6,172,308,25);g.strokeStyle='#4a3c2a';g.lineWidth=.8;g.strokeRect(6.5,172.5,307,24);txt('PENA:',11,181,PAL.warm,7);para(s,40,181,268,'#d6dde9',8,7)}
function dim(){g.fillStyle='rgba(2,4,8,.6)';g.fillRect(0,0,LW,LH)}

/* ---------- screens ---------- */
const GMENU=['RACE EVENTS','TUNE CAR','BUY PARTS','PAINT & BODY','CAR DEALER','NOTEBOOK','LAST RUN DATA','SAVE & QUIT'];
function titleOpts(){const o=[];if(hasSave())o.push('CONTINUE');o.push('NEW CAREER');o.push('SOUND: '+(muted?'OFF':'ON'));return o}
const SCROLL='      GOOD MORNING.   THE SUN IS UP OVER THE SPRUCES, THE COFFEE IS ON AND JANKKO’S GARAGE DOOR IS OPEN.   THE LAP RECORDS ARE WAITING.   ALL THREE STILL BELONG TO TIMO MÄKINEN AND HIS LITTLE MINI.   NOT FOR LONG ...      ';

const SCREENS={
 title:{draw(){drawNight();waveTitle('SISU RALLY',40,24,17);
  const o=titleOpts();g.fillStyle='rgba(20,24,50,.55)';g.fillRect(104,80,112,o.length*14+8);o.forEach((s,i)=>{const y=94+i*14;selRow(108,y-9,104,12,sel==i);hot(108,y-9,104,12,{i,act:1});txt(s,LW/2,y,sel==i?PAL.txt:'#c8cce0',8,'center')});
  if(wipeAsk)txt('PRESS ENTER AGAIN TO ERASE THE OLD CAREER',LW/2,150,PAL.red,7,'center');
  txt('(C) 2026 JP HAKOLUOTO',LW/2,170,'#5a5a86',6,'center',0);txt('V'+VERSION,LW-4,LH-4,'#5a5a86',6,'right',0);
  g.font='bold 8px monospace';const cw=5.2,tot=SCROLL.length*cw+LW,xs=LW-(fr*.45)%tot;for(let i=0;i<SCROLL.length;i++){const x=xs+i*cw;if(x<-8||x>LW)continue;const y=188+Math.sin(fr*.03+x*.03)*2,e=Math.min(1,Math.min(x,LW-x)/40);g.fillStyle='rgba(52,58,96,'+e.toFixed(2)+')';g.fillText(SCROLL[i],x,y)}},
  key(k){const o=titleOpts();if(k=='up'){sel=(sel+o.length-1)%o.length;wipeAsk=false;sfxSel()}else if(k=='down'){sel=(sel+1)%o.length;wipeAsk=false;sfxSel()}
   else if(k=='enter'){const s=o[sel];if(s=='CONTINUE'){save=loadSave()||newSave();go('garage')}
    else if(s=='NEW CAREER'){if(hasSave()&&!wipeAsk){wipeAsk=true;sfxNo();return}save=newSave();writeSave();wipeAsk=false;storyT=0;go('story')}
    else{muted=!muted;applyMute();sfxSel()}}}},
 story:{draw(){hot(0,0,LW,LH,{click:()=>SCREENS.story.key('enter')});drawNight();dim();panel(30,20,260,160,null);storyT+=1.2;const s=STORY.slice(0,storyT|0);para(s,40,36,240,'#d6dde9',9);if(storyT>=STORY.length&&(fr>>4)&1)txt('PRESS ENTER',LW/2,172,PAL.warm,7,'center')},
  key(k){if(k=='enter'||k=='esc'){if(storyT<STORY.length)storyT=STORY.length;else go('garage')}}},
 ending:{draw(){hot(0,0,LW,LH,{click:()=>SCREENS.ending.key('enter')});drawNight();dim();panel(30,24,260,150,null);storyT+=1;para(ENDING.slice(0,storyT|0),40,40,240,'#e4eaf4',9);if(storyT>=ENDING.length&&(fr>>4)&1)txt('PRESS ENTER',LW/2,166,PAL.warm,7,'center')},
  key(k){if(k=='enter'){if(storyT<ENDING.length)storyT=ENDING.length;else{save.ended=true;writeSave();go('garage')}}}},
 garage:{draw(){drawGarage();if(!callOpen)garageSpots();topBar();penaBox(msgBox||penaTip());if(callOpen)drawCall()},
  key(k){if(driveIn<1)return;if(callOpen){if(k=='enter')answerCall(true);else if(k=='esc')answerCall(false);return}if(k=='left'||k=='up'){gsel=(gsel+GORDER.length-1)%GORDER.length;sfxSel()}else if(k=='right'||k=='down'){gsel=(gsel+1)%GORDER.length;sfxSel()}
   else if(k=='enter'){const sp=GSPOTS.find(q=>q.id==GORDER[gsel]);sfxOk();if(sp.id!='coffee')msgBox=null;sp.act()}
   else if(k=='esc'){writeSave();go('title')}}},
 events:{draw(){drawGarage();dim();const d=curDef(),C=CLASSES[save.cls];panel(8,14,304,172,'CHOOSE A STAGE  -  CLASS '+C.id+': '+C.n);
  TRACKS.forEach((tr,i)=>{const y=37+i*11.6;selRow(12,y-8.3,152,11,sel==i);hot(12,y-8.3,152,11,{i,act:1});g.fillStyle=tr.surf=='gravel'?'#b08a5a':tr.surf=='ice'?'#7a9ac8':tr.surf=='packed'?'#c8d0dc':'#ffffff';g.fillRect(16,y-6,4,4);
   txt(tr.n,24,y,sel==i?PAL.txt:PAL.dim,7);const res=save.results[i+'_'+save.cls];txt((res?['1ST','2ND','3RD','4TH'][res-1]:'')+(save.beat[i]?' REC':''),160,y,res==1||save.beat[i]?PAL.grn:PAL.dim,6,'right')});
  {const wins=TRACKS.filter((t,i)=>save.results[i+'_'+save.cls]==1).length;let yy=114;txt('CLASS '+C.id+' WINS: '+wins+' / '+TRACKS.length,16,yy,PAL.warm,7);yy+=10;yy+=para(save.cls<3?'WIN EVERY STAGE TO MOVE UP TO CLASS '+CLASSES[save.cls+1].id+' - '+CLASSES[save.cls+1].n+'.':'TOP CLASS. NOW GO FOR THE MÄKINEN RECORDS.',16,yy,148,PAL.dim,7.5,6)+4;
   if(d.cls<save.cls)para('YOUR '+d.n+' IS ONLY A CLASS '+CLASSES[d.cls].id+' CAR. TOUGH FIGHT AHEAD.',16,yy,148,PAL.red,7.5,6)}
  evSel=sel;const tr=TRACKS[sel];panel(168,30,140,150,null);stageMap(sel,173,35,130,56);let y=100;
  txt(tr.n,174,y,PAL.txt,8);y+=9;txt(SURF[tr.surf].n+' · '+tr.bumpTxt,174,y,PAL.warm,6);y+=8;txt(stageKm(sel)+' KM · '+(tr.open?'POINT TO POINT':'CIRCUIT'),174,y,PAL.dim,6);y+=8;y+=para(tr.ch,174,y,130,PAL.dim,7,6)+1;
  txt('RECORD '+fmt(tr.rec)+' T. MÄKINEN',174,145,save.beat[sel]?PAL.dim:PAL.warm,6);txt('YOUR BEST '+fmt(save.best[sel])+(save.beat[sel]?'  RECORD TAKEN!':''),174,152,save.beat[sel]?PAL.grn:PAL.dim,6);
  btn('START RACE',196,157,84,()=>SCREENS.events.key('enter'));txt('PRIZES '+C.prize.slice(0,3).map(q=>(q/1000)+'K').join(' / ')+' MK',238,178,PAL.lab,5.5,'center');
  txt('CLICK A STAGE TO START THE RACE',LW/2-20,195,PAL.lab,6,'center');backBtn()},
  key(k){if(k=='up'){sel=(sel+TRACKS.length-1)%TRACKS.length;sfxSel()}else if(k=='down'){sel=(sel+1)%TRACKS.length;sfxSel()}
   else if(k=='esc'){go('garage',0)}
   else if(k=='enter'){sfxOk();evSel=sel;pending={mode:'race',ti:sel,cls:save.cls,slot:0,wx:pickWeather(TRACKS[sel])};
    const su=getSetup(sel),rt=recTyre(TRACKS[sel]);if(curOwn().tyres.includes(rt))su.tyre=rt;briefT=0;fadeTo(()=>go('brief'))}}},
 loading:{draw(){loadT++;const P=pending,tr=TRACKS[P.ti],wx=WXS[P.wx]||WXS.clear,ready=loadT>=110;drawNight();dim();panel(10,10,300,186,'NEXT STAGE  -  '+tr.n);
  stageMap(P.ti,16,26,132,70);let y=106;
  txt(SURF[tr.surf].n+' · '+tr.bumpTxt,16,y,PAL.txt,6.5);y+=9;txt(stageKm(P.ti)+' KM · '+tr.w,16,y,PAL.dim,6);y+=13;
  txt('WEATHER',16,y,PAL.lab,6);txt(wx.n,54,y,wx.k=='clear'?PAL.grn:PAL.warm,7);y+=9;y+=para(WXTIP[wx.k],16,y,132,PAL.dim,7,6)+5;
  txt('STAGE RECORD',16,y,PAL.lab,6);txt(fmt(tr.rec)+'  T. MÄKINEN',148,y,save.beat[P.ti]?PAL.dim:PAL.warm,6.5,'right');y+=9;
  txt('YOUR BEST',16,y,PAL.lab,6);txt(save.best[P.ti]?fmt(save.best[P.ti])+(save.beat[P.ti]?'  RECORD!':''):'-',148,y,save.beat[P.ti]?PAL.grn:PAL.txt,6.5,'right');
  g.fillStyle='rgba(22,32,58,.9)';g.fillRect(156,24,148,130);g.strokeStyle=PAL.bd;g.lineWidth=.8;g.strokeRect(156.5,24.5,147,129);
  txt('CONTROLS',230,34,PAL.warm,7.5,'center');const rows=[[['↑','W'],'ACCELERATE'],[['↓','S'],'BRAKE / REVERSE'],[['←','→'],'STEER (A / D)'],[['SPACE'],'HANDBRAKE'],[['E'],'WIPERS ON / OFF'],[['C'],'CHANGE CAMERA'],[['R'],'BACK ON THE ROAD'],[['ESC'],'PAUSE'],[['M'],'SOUND ON / OFF']];
  rows.forEach(([ks,lab],i)=>{const yy=39+i*12.6;let x=162;for(const k of ks)x+=keycap(x,yy,k)+3;txt(lab,200,yy+8,PAL.txt,6.5)});
  if(!ready){const pr=loadT/110;g.fillStyle='#1c2640';g.fillRect(166,166,128,6);g.fillStyle=PAL.warm;g.fillRect(166,166,128*pr,6);txt('LOADING...',230,183,PAL.lab,6.5,'center')}
  else{btn('START',182,162,96,()=>SCREENS.loading.key('enter'));txt('PRESS ENTER WHEN YOU ARE READY',230,186,(fr>>4)&1?PAL.warm:PAL.lab,5.8,'center')}},
  key(k){if(k=='enter'){if(loadT>=110&&!fade){const Q=pending;sfxOk();fadeTo(()=>{WX=WXS[Q.wx]||WXS.clear;startSession(Q.mode,Q.ti,Q.cls,Q.slot)})}}else if(k=='esc'&&!fade){go('brief')}}},
 brief:{draw(){drawBrief()},key(k){const B=briefState();
  if(k=='esc'){pending=null;go('events',evSel)}
  else if(k=='enter'){if(B.canStart){sfxOk();loadT=0;fadeTo(()=>go('loading'))}else sfxNo()}
  else if(k=='t'){tuneTrack=pending.ti;tuneRet='brief';go('tune',1)}
  else if(k=='b'){if(!B.hasRec&&save.money>=B.cost){save.money-=B.cost;curOwn().tyres.push(B.rec);B.su.tyre=B.rec;writeSave();sfxCash()}else sfxNo()}
  else if(k=='left'||k=='right'){const T_=curOwn().tyres,i=T_.indexOf(B.su.tyre);B.su.tyre=T_[(i+(k=='left'?-1:1)+T_.length)%T_.length];sfxSel()}}},
 tune:{draw(){drawGarage();dim();const d=curDef(),own=curOwn(),su=getSetup(tuneTrack),tr=TRACKS[tuneTrack];panel(8,14,304,172,'TUNE - '+d.n);
  const rows=tuneRows();rows.forEach((r,i)=>{const y=39+i*12.5;selRow(12,y-8.5,160,11.5,sel==i);hot(12,y-8.5,160,11.5,{i,lr:112,noEnter:1});if(sel==i&&r.k!='track'){txt('<',114,y,PAL.lab,7,'left',0)}
   if(r.k=='track'){txt('SETUP FOR',16,y,sel==i?PAL.txt:PAL.dim,7);txt('< '+tr.n+' >',168,y,PAL.warm,7,'right');return}
   const locked=r.req&&!own.parts[r.req];txt(r.n,16,y,locked?'#4a5470':(sel==i?PAL.txt:PAL.dim),7);
   txt(locked?'LOCKED':r.f(su[r.k]),168,y,locked?'#4a5470':PAL.txt,7,'right')});
  const r=rows[sel];panel(176,30,132,140,null);let y=42;
  if(r.k=='track'){txt('TRACK NOTES',182,y,PAL.warm,7);y+=10;txt(SURF[tr.surf].n,182,y,PAL.txt,7);y+=9;txt(tr.bumpTxt,182,y,PAL.txt,7);y+=10;y+=para(tr.ch,182,y,120,PAL.dim,8,6.5)+6;
   para('Each track keeps its own setup. Pick a track, then work down the list.',182,y,120,PAL.dim,8,6.5)}
  else{txt(r.n,182,y,PAL.warm,7);y+=11;y+=para(r.info,182,y,120,PAL.txt,8,6.5)+6;
   if(r.req&&!own.parts[r.req]){y+=para('NEEDS: '+PARTS.find(p=>p.id==r.req).n+' (BUY PARTS)',182,y,120,PAL.red,8,6.5)+4}
   if(r.k=='tyre')para('OWNED: '+own.tyres.map(t=>tyreBy(t).n).join(', '),182,y,120,PAL.dim,8,6.5)}
  txt(d.drive+' · '+Math.round(d.wf*100)+'% WEIGHT ON FRONT',242,162,PAL.lab,6,'center');
  txt('CLICK LEFT/RIGHT OF A VALUE TO CHANGE IT   R: RESET',LW/2-20,195,PAL.lab,6,'center');backBtn()},
  key(k){const rows=tuneRows(),r=rows[sel],own=curOwn(),su=getSetup(tuneTrack);
   if(k=='up'){sel=(sel+rows.length-1)%rows.length;sfxSel()}else if(k=='down'){sel=(sel+1)%rows.length;sfxSel()}
   else if(k=='esc'){writeSave();if(tuneRet){const r=tuneRet;tuneRet=null;go(r)}else go('garage',1)}
   else if(k=='r'){curOwn().setups[tuneTrack]=Object.assign({},DEF_SETUP,{tyre:su.tyre});sfxOk()}
   else if(k=='left'||k=='right'){const dir=k=='left'?-1:1;
    if(r.k=='track'){const UL=unlockedStages(),i=Math.max(0,UL.indexOf(tuneTrack));tuneTrack=UL[(i+dir+UL.length)%UL.length];sfxSel();return}
    if(r.req&&!own.parts[r.req]){sfxNo();return}
    if(r.k=='tyre'){const i=own.tyres.indexOf(su.tyre);su.tyre=own.tyres[(i+dir+own.tyres.length)%own.tyres.length];sfxSel();return}
    su[r.k]=Math.round(clamp(su[r.k]+dir*r.st,r.min,r.max)*100)/100;sfxSel()}}},
 parts:{draw(){drawGarage();dim();const d=curDef(),own=curOwn();panel(8,14,304,172,'THE CLASSIFIEDS - PARTS & TIRES FOR '+d.n);
  PARTS.forEach((p,i)=>{const y=37+i*11,st=partState(p);selRow(12,y-8,170,10.5,sel==i);hot(12,y-8,170,10.5,{i,noEnter:1});txt(p.n,16,y,st=='own'?PAL.lab:(sel==i?PAL.txt:PAL.dim),6.8);
   txt(st=='own'?'OWNED':st=='req'?'NEEDS '+PARTS.find(q=>q.id==p.req).n.replace('WEIGHT REDUCTION','WT').replace('ENGINE STAGE','STAGE'):mk(partCost(p,d)),178,y,st=='own'?PAL.grn:st=='req'?'#4a5470':(save.money>=partCost(p,d)?PAL.warm:PAL.red),6.5,'right')});
  const p=PARTS[sel];panel(186,30,122,114,null);txt(p.n,192,42,PAL.warm,6.5);para(p.d,192,54,112,PAL.txt,8,6.5);
  txt('CASH',192,124,PAL.lab,6.5);txt(mk(save.money),192,133,PAL.warm,7.5);
  {const st=partState(p);if(st=='buy')btn('BUY '+mk(partCost(p,d)),192,150,110,()=>SCREENS.parts.key('enter'));else txt(st=='own'?'OWNED':'NEEDS ANOTHER PART FIRST',247,158,st=='own'?PAL.grn:PAL.red,6.5,'center')}
  txt('SELECT A PART, THEN PRESS BUY',LW/2-20,195,PAL.lab,6,'center');backBtn()},
  key(k){if(k=='up'){sel=(sel+PARTS.length-1)%PARTS.length;sfxSel()}else if(k=='down'){sel=(sel+1)%PARTS.length;sfxSel()}else if(k=='esc')go('garage',2);
   else if(k=='enter'){const p=PARTS[sel],d=curDef(),own=curOwn(),cost=partCost(p,d),st=partState(p);if(st!='buy'||save.money<cost){sfxNo();return}
    save.money-=cost;if(p.tyre){own.tyres.push(p.tyre);for(const t in own.setups)own.setups[t].tyre=own.setups[t].tyre}else own.parts[p.id]=1;writeSave();sfxCash()}}},
 paint:{draw(){drawGarage(draft);const RH=8.2,Y0=35;panel(6,16,150,170,'PAINT & BODY');const own=curOwn();
  BODYROWS.forEach((r,i)=>{const y=Y0+i*RH;selRow(10,y-6.6,142,RH-.2,sel==i);
   if(r.k=='txt')hot(10,y-6.6,142,RH-.2,{i,click:()=>{sel=i;textEdit=true;sfxSel()}});else hot(10,y-6.6,142,RH-.2,{i,lr:84,noEnter:1});
   txt(r.n,14,y,sel==i?PAL.txt:PAL.dim,6);const v=draft[r.k],ov=own.look[r.k];
   if(r.k=='txt'){const cur=textEdit&&fr%40<20?'_':'';txt((v||(textEdit?'':'(NONE)'))+cur,148,y,textEdit||(v||'')!=(ov||'')?PAL.warm:PAL.txt,6,'right')}
   else if(PAINTKEYS.includes(r.k)){g.fillStyle=rgbs(...PAINTS[v||0][1]);g.fillRect(140,y-5.4,8,5.6);g.strokeStyle='#000';g.lineWidth=.5;g.strokeRect(140,y-5.4,8,5.6);txt(PAINTS[v||0][0],136,y,(v||0)!=(ov||0)?PAL.warm:PAL.txt,6,'right')}
   else txt(KIT[r.k].o[v||0],148,y,(v||0)!=(ov||0)?PAL.warm:PAL.txt,6,'right')});
  const r=BODYROWS[sel],price=rowPrice(r.k,draft[r.k]),yb=Y0+BODYROWS.length*RH+2,cost=bodyCost(own.look,draft);
  txt(textEdit?'TYPE, ENTER = DONE':'THIS ITEM: '+(price?mk(price):'FREE'),14,yb,textEdit?PAL.warm:PAL.dim,6);
  txt('TOTAL: '+mk(cost),14,yb+10,cost>save.money?PAL.red:PAL.warm,7);txt('CASH '+mk(save.money),14,yb+19,PAL.lab,6);
  btn('PAY & APPLY',86,yb+4,64,()=>payBody());
  txt(r.k=='txt'?'CLICK THE ROW OR PRESS ENTER TO TYPE - MAX 10 LETTERS':'CLICK LEFT/RIGHT OF A VALUE TO CHANGE IT',LW/2-20,195,PAL.lab,6,'center');backBtn()},
  key(k){const r=BODYROWS[sel];textEdit=false;
   if(k=='up'){sel=(sel+BODYROWS.length-1)%BODYROWS.length;sfxSel()}else if(k=='down'){sel=(sel+1)%BODYROWS.length;sfxSel()}
   else if(k=='left'||k=='right'){if(r.k=='txt')return;const n=PAINTKEYS.includes(r.k)?PAINTS.length:KIT[r.k].o.length,d=k=='left'?-1:1;draft[r.k]=((draft[r.k]||0)+d+n)%n;sfxSel()}
   else if(k=='enter'){if(r.k=='txt'){textEdit=true;sfxSel();return}payBody()}
   else if(k=='esc'){draft=null;go('garage',3)}}},
 dealer:{draw(){drawGarage();dim();panel(8,14,304,172,'CAR DEALER');
  CARS.forEach((d,i)=>{const y=33+i*8.8,lock=d.cls>save.cls&&!save.owned[d.id],own=!!save.owned[d.id];selRow(12,y-6.8,150,8.6,sel==i);hot(12,y-6.8,150,8.6,{i,noEnter:1});
   txt(CLASSES[d.cls].id+' '+d.n,16,y,lock?'#4a5470':(sel==i?PAL.txt:PAL.dim),6);
   txt(save.car==d.id?'DRIVING':own?'OWNED':lock?'LOCKED':mk(d.price),158,y,save.car==d.id?PAL.grn:own?PAL.txt:lock?'#4a5470':(save.money>=d.price?PAL.warm:PAL.red),6,'right')});
  const d=CARS[sel];g.save();g.beginPath();g.rect(166,30,142,78);g.clip();g.fillStyle='#10182a';g.fillRect(166,30,142,78);drawShowCar(237,88,170,fr*.012,dealerParts(d),1);g.restore();
  let y=116;txt(d.n,170,y,PAL.warm,7);y+=10;txt(Math.round(d.kw*1.36)+' HP · '+d.kg+' KG · '+d.drive,170,y,PAL.txt,6.5);y+=9;y+=para(d.desc,170,y,136,PAL.dim,8,6.5);
  txt('CLASS '+CLASSES[d.cls].id+' CAR - '+CLASSES[d.cls].n,170,158,PAL.lab,6);
  {const d=CARS[sel];if(d.cls>save.cls&&!save.owned[d.id])txt('WIN CLASS '+CLASSES[d.cls-1].id+' TO UNLOCK',272,172,PAL.red,6,'center');else btn(save.owned[d.id]?(save.car==d.id?'DRIVING':'DRIVE THIS'):'BUY '+mk(d.price),226,164,78,()=>SCREENS.dealer.key('enter'))}txt('SELECT A CAR, THEN PRESS BUY',LW/2-20,195,PAL.lab,6,'center');backBtn()},
  key(k){if(k=='up'){sel=(sel+CARS.length-1)%CARS.length;sfxSel()}else if(k=='down'){sel=(sel+1)%CARS.length;sfxSel()}else if(k=='esc')go('garage',4);
   else if(k=='enter'){const d=CARS[sel];if(save.owned[d.id]){save.car=d.id;writeSave();sfxOk();return}
    if(d.cls>save.cls||save.money<d.price){sfxNo();return}save.money-=d.price;save.owned[d.id]=newOwn();save.car=d.id;queueCall();writeSave();sfxCash()}}},
 notebook:{draw(){drawGarage();dim();drawNotebook();hot(14,12,146,170,{click:()=>SCREENS.notebook.key('left')});hot(160,12,146,170,{click:()=>SCREENS.notebook.key('right')});backBtn()},
  key(k){if(k=='left'){nbPage=(nbPage+NOTEBOOK.length-1)%NOTEBOOK.length;sfxPage()}else if(k=='right'){nbPage=(nbPage+1)%NOTEBOOK.length;sfxPage()}else if(k=='esc'||k=='enter')go('garage',5)}},
 data:{draw(){drawGarage();dim();drawData();backBtn()},key(k){if(k=='esc'||k=='enter')go('garage',6)}},
 results:{draw(){drawGarage();dim();drawResults();btn('CONTINUE',LW/2-70,172,64,()=>SCREENS.results.key('enter'));btn('RUN DATA',LW/2+6,172,64,()=>SCREENS.results.key('d'))},
  key(k){if(k=='enter'||k=='esc'){if(RES&&RES.all&&!save.ended){storyT=0;go('ending')}else go('garage',0)}else if(k=='d')go('data')}},
 race:{draw(){const R=RS,cp=camMode==2&&R.phase!='done';HIDECAR=cp?R.player:null;FOGOV=cp?[Math.min(12,T.fogD[0]),Math.min(34,T.fogD[1])]:null;renderWorld(R.camP||[0,9,0],R.camT||[0,0,1],R.cars,R.player,R.shake,FLAKES);uiT();hud();if(R.phase=='pause')pauseMenu()},
  key(k){const R=RS;if(R.phase=='pause'){const o=pauseOpts();if(k=='up'){sel=(sel+o.length-1)%o.length;sfxSel()}else if(k=='down'){sel=(sel+1)%o.length;sfxSel()}
    else if(k=='esc'){R.phase=R.prevPhase;}else if(k=='enter'){const s=o[sel];if(s=='RESUME')R.phase=R.prevPhase;else if(s=='RESTART'){const m=R.mode,t=R.ti,cl=R.cls;fadeTo(()=>startSession(m,t,cl,R.slot))}else if(s=='END SESSION'){fadeTo(()=>finishSession(false))}else fadeTo(()=>finishSession(true))}return}
   if(k=='esc'){R.prevPhase=R.phase;R.phase='pause';sel=0;sfxSel()}else if(k=='c'){camMode=(camMode+1)%3;R.camP=null;try{localStorage.setItem('sunrise_cam2',camMode)}catch(e){}}
   else if(k=='e'){WS.on=!WS.on;R.msg=WS.on?'WIPERS ON':'WIPERS OFF';R.msg2='';R.msgT=60;sfxSel()}
   else if(k=='r'&&R.phase=='go'&&R.player.fin==null){fadeTo(()=>{resetCar(R.player);R.camP=null;R.msg='BACK ON THE ROAD';R.msg2='';R.msgT=90})}}}};
function go(s,sl){if(s=='garage'&&(['title','story','ending','results'].includes(scr)||cameFromRace)){driveIn=0;trackSeed=(Math.random()*1e6)|0;cameFromRace=false;msgBox=null}scr=s;sel=sl||0;if(s=='garage')tipIdx++}
function evRows(){const d=curDef(),C=CLASSES[d.cls],rows=[],UL=unlockedStages();if(!UL.includes(evTrack))evTrack=UL[0];
 C.stages.forEach((st,t)=>{const res=save.results[d.cls*3+t];rows.push({type:'race',ti:st,slot:t,label:'RACE '+(t+1)+'  '+TRACKS[st].n,right:res?['1ST','2ND','3RD','4TH'][res-1]:'-',rc:res==1?PAL.grn:PAL.dim})});
 rows.push({type:'prac',ti:evTrack,label:'PRACTICE  < '+TRACKS[evTrack].n+' >'});
 rows.push({type:'rec',ti:evTrack,label:'RECORD  < '+TRACKS[evTrack].n+' >',right:save.beat[evTrack]?'TAKEN':'',rc:PAL.grn});return rows}
const TUNE=[
 {k:'tyre',n:'TIRES',f:v=>tyreBy(v).n,info:'The tires fitted for this track. Different compounds suit different surfaces. Buy more sets in BUY PARTS.'},
 {k:'p',n:'TIRE PRESSURE',min:1,max:2.8,st:.1,f:v=>v.toFixed(1)+' BAR',info:'Lower pressure gives a bigger, softer footprint. Higher pressure gives a narrow, sharp one. Every surface has its own sweet spot.'},
 {k:'fd',n:'FINAL DRIVE',min:3,max:6,st:.1,f:v=>v.toFixed(1),req:'gear',info:'Higher number = shorter gearing: harder acceleration, lower top speed. Lower number = longer gearing.'},
 {k:'spring',n:'SPRINGS',min:1,max:10,st:1,f:v=>v+'/10',req:'coil',info:'1 is soft, 10 is stiff. Soft springs keep the wheels on bumpy ground. Stiff springs react faster on smooth surfaces.'},
 {k:'height',n:'RIDE HEIGHT',min:1,max:10,st:1,f:v=>v+'/10',req:'coil',info:'1 is low, 10 is high. Low is planted and stable. High clears bumps and ploughs through deep snow.'},
 {k:'arbF',n:'FRONT ANTI-ROLL BAR',min:1,max:10,st:1,f:v=>v+'/10',req:'arb',info:'A stiffer bar moves load across that axle in corners, so that end of the car grips a little less.'},
 {k:'arbR',n:'REAR ANTI-ROLL BAR',min:1,max:10,st:1,f:v=>v+'/10',req:'arb',info:'A stiffer bar moves load across that axle in corners, so that end of the car grips a little less.'},
 {k:'diff',n:'DIFF LOCK',min:0,max:100,st:10,f:v=>v+'%',req:'lsd',info:'More lock puts power down better out of tight corners, but the car resists turning in.'},
 {k:'split',n:'TORQUE TO REAR',min:20,max:80,st:5,f:v=>v+'%',req:'lsd',awd:1,info:'4WD only. More torque to the rear lets the car rotate. More to the front pulls it straight.'},
 {k:'bias',n:'BRAKE BIAS (FRONT)',min:45,max:80,st:1,f:v=>v+'%',req:'bias',info:'More front bias is stable on the brakes. More rear bias helps the car rotate, but the rear wheels lock sooner.'}];
function tuneRows(){const d=curDef();return[{k:'track'}].concat(TUNE.filter(r=>!r.awd||d.drive=='AWD'))}
function partState(p){const own=curOwn();if(p.tyre)return own.tyres.includes(p.tyre)?'own':'buy';if(own.parts[p.id])return 'own';if(p.req&&!own.parts[p.req])return 'req';return 'buy'}
const dealerCache={};function dealerParts(d){if(!dealerCache[d.id])dealerCache[d.id]=carParts(d,defLook(d),{});return dealerCache[d.id]}
let draft=null;
const PAINTKEYS=['pi','pi2','pi3','pt'];let textEdit=false;
const BODYROWS=[{k:'pi',n:'PAINT'},{k:'pi2',n:'SECOND COLOUR'},{k:'pi3',n:'ACCENT COLOUR'}].concat(Object.keys(KIT).map(k=>({k,n:KIT[k].n}))).concat([{k:'txt',n:'CAR TEXT'},{k:'pt',n:'TEXT COLOUR'}]);
function rowPrice(k,v){return k=='pi'?PAINT_COST:k=='pi2'?PAINT2_COST:k=='pi3'?PAINT3_COST:k=='pt'?TEXTC_COST:k=='txt'?(v?TEXT_COST:0):KIT[k].p[v||0]}
function payBody(){const own=curOwn(),cost=bodyCost(own.look,draft);textEdit=false;if(cost>save.money){sfxNo();return}save.money-=cost;own.look=Object.assign({},draft);writeSave();cost?sfxCash():sfxOk()}
function bodyCost(a,b){let c=0;if(a.pi!=b.pi)c+=PAINT_COST;if(a.pi2!=b.pi2)c+=PAINT2_COST;if((a.pi3||0)!=(b.pi3||0))c+=PAINT3_COST;if((a.pt||0)!=(b.pt||0))c+=TEXTC_COST;if((a.txt||'')!=(b.txt||''))c+=TEXT_COST;for(const k in KIT)if((a[k]||0)!=(b[k]||0))c+=KIT[k].p[b[k]||0];return c}

/* ---------- notebook ---------- */
function paperBg(){g.fillStyle='#d9d1b9';g.fillRect(14,12,292,178);g.fillStyle='#c6bda3';for(let y=32;y<188;y+=9)g.fillRect(14,y,292,.6);g.fillStyle='#c07060';g.fillRect(34,12,.8,178);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(306,14,3,178);g.fillRect(16,190,292,3)}
const INK='#2a2a34',INK2='#5a5a64',RED='#a04030';
function ntxt(s,x,y,col,sz,al){txt(s,x,y,col||INK,sz||7,al,0)}
function npara(s,x,y,w,col,sz){return para(s,x,y,w,col||INK,9,sz||6.5)}
function drawNotebook(){paperBg();const pg=NOTEBOOK[nbPage],ok=save.cls>=pg.cls;
 ntxt('PENA\'S NOTEBOOK  -  PAGE '+(nbPage+1)+'/'+NOTEBOOK.length,40,24,INK2,6.5);ntxt(ok?pg.t:'???',300,24,RED,7,'right');
 if(!ok){npara('This page is still in Pena\'s head. He says he will write it down once you reach CLASS '+CLASSES[pg.cls].id+'.',44,70,240,INK,7);return endNb()}
 [nbTyres,nbPressure,nbBalance,nbGearing,nbSprings,nbDiff,nbMakinen][nbPage]();endNb()}
function endNb(){ntxt('LEFT/RIGHT: TURN PAGE   ESC: CLOSE',160,186,INK2,6,'center')}
function axes(x0,y0,x1,y1){g.strokeStyle=INK;g.lineWidth=.8;g.beginPath();g.moveTo(x0,y1);g.lineTo(x0,y0);g.lineTo(x1,y0);g.stroke()}
function nbTyres(){ntxt('HOW MUCH EACH TIRE GRIPS ON EACH SURFACE',44,38,INK,6.5);const sfs=['snow','packed','ice','gravel'],cols=['#7a7060','#3a4a6a','#a04030','#2a2a30'];axes(46,150,296,50);
 sfs.forEach((s,i)=>{const x0=52+i*62;TYRES.forEach((t,j)=>{const h=t.g[s]*86;g.fillStyle=cols[j];g.fillRect(x0+j*14,150-h,11,h);g.fillStyle='rgba(255,255,255,.15)';for(let y=150-h;y<150;y+=3)g.fillRect(x0+j*14,y,11,.6)});ntxt(SURF[s].n,x0+27,159,INK,6,'center')});
 TYRES.forEach((t,j)=>{g.fillStyle=cols[j];g.fillRect(48+j*64,166,6,6);ntxt(t.n,57+j*64,171.5,INK,5.5)});
 ntxt('Pena: "Gravel tires on ice? Might as well wear socks."',44,180,RED,5.8)}
function nbPressure(){ntxt('GRIP AGAINST TIRE PRESSURE',44,38,INK,6.5);axes(56,150,290,52);const X=p=>56+(p-1)/1.8*230,Y=v=>150-(v-.7)/.32*92;
 for(let p=1;p<=2.81;p+=.3){ntxt(p.toFixed(1),X(p),158,INK2,5.5,'center');g.fillStyle=INK;g.fillRect(X(p),150,.8,2)}ntxt('BAR',292,158,INK2,5.5);ntxt('GRIP',40,56,INK2,5.5);
 const cols={snow:'#3a4a6a',packed:INK,ice:RED,gravel:'#7a5a30'};for(const s in SURF){g.strokeStyle=cols[s];g.lineWidth=1.1;g.beginPath();for(let p=1;p<=2.8;p+=.05){const v=Math.max(.7,1-.12*(p-SURF[s].pOpt)**2);p<1.02?g.moveTo(X(p),Y(v)):g.lineTo(X(p),Y(v))}g.stroke();ntxt(SURF[s].n,X(SURF[s].pOpt),Y(1)-4,cols[s],5.5,'center')}
 npara('Loose snow wants a soft, wide footprint. Ice wants a hard, narrow tire so the studs bite.',44,170,250,INK,6)}
function nbBalance(){ntxt('UNDERSTEER',90,40,INK,7,'center');ntxt('OVERSTEER',230,40,RED,7,'center');
 for(const [cx,os] of [[90,0],[230,1]]){g.strokeStyle=INK2;g.lineWidth=5;g.beginPath();g.arc(cx-40,112,50,-Math.PI/2,0);g.stroke();g.lineWidth=.8;g.setLineDash([2,2]);g.strokeStyle=INK;g.beginPath();g.arc(cx-40,112,50,-Math.PI/2,0);g.stroke();g.setLineDash([]);
  g.strokeStyle=os?RED:INK;g.lineWidth=1;g.beginPath();if(!os){g.moveTo(cx-40,62);g.quadraticCurveTo(cx+10,62,cx+28,98)}else{g.moveTo(cx-40,62);g.quadraticCurveTo(cx-6,64,cx+4,82)}g.stroke();
  g.save();g.translate(os?cx+4:cx+28,os?82:98);g.rotate(os?.2:1.1);g.fillStyle=os?RED:INK;g.fillRect(-4,-2,8,4);g.restore()}
 ntxt('FRONT SLIDES, CAR RUNS WIDE',90,124,INK,5.5,'center');ntxt('REAR SLIDES, TAIL SWINGS OUT',230,124,RED,5.5,'center');
 const a=['- softer FRONT bar','- stiffer REAR bar','- brake bias to the REAR','- less DIFF LOCK','- lift off to tuck the nose'],b=['- stiffer FRONT bar','- softer REAR bar','- brake bias to the FRONT','- more DIFF LOCK','- smoother on the throttle'];
 a.forEach((s,i)=>ntxt(s,48,136+i*8,INK,5.8));b.forEach((s,i)=>ntxt(s,186,136+i*8,RED,5.8))}
function nbGearing(){ntxt('FINAL DRIVE: TOP SPEED AGAINST PULL',44,38,INK,6.5);axes(56,140,290,52);const X=f=>56+(f-3)/3*230;
 g.strokeStyle=INK;g.lineWidth=1.1;g.beginPath();for(let f=3;f<=6;f+=.1){const y=140-(200/f*3.6-110)/150*84;f<3.05?g.moveTo(X(f),y):g.lineTo(X(f),y)}g.stroke();
 g.strokeStyle=RED;g.beginPath();for(let f=3;f<=6;f+=.1){const y=140-(f-2.6)/3.6*84;f<3.05?g.moveTo(X(f),y):g.lineTo(X(f),y)}g.stroke();
 ntxt('TOP SPEED',X(3.2),62,INK,5.8);ntxt('PULL',X(5.6),70,RED,5.8,'right');for(let f=3;f<=6.01;f+=.5)ntxt(f.toFixed(1),X(f),148,INK2,5.5,'center');
 npara('Bouncing off the rev limiter before the braking point? Lower the number. Never reaching the limiter at all? Raise it. Tight forest roads love short gears. Fast fells want them long.',44,158,250,INK,6)}
function nbSprings(){ntxt('SPRINGS & RIDE HEIGHT',44,38,INK,6.5);
 g.strokeStyle=INK;g.lineWidth=1;g.beginPath();for(let x=44;x<160;x+=2)x==44?g.moveTo(x,110+Math.sin(x*.25)*5):g.lineTo(x,110+Math.sin(x*.25)*5);g.stroke();
 g.fillStyle=INK;g.fillRect(78,78,46,12);g.strokeStyle=INK2;g.beginPath();for(const wx of[84,116]){for(let i=0;i<5;i++){g.moveTo(wx-2,90+i*3);g.lineTo(wx+2,91.5+i*3)}}g.stroke();g.beginPath();g.arc(84,106,4,0,TAU);g.arc(116,106,4,0,TAU);g.stroke();
 ntxt('BUMPY: SOFT + HIGH',102,128,INK,6,'center');
 g.beginPath();g.moveTo(180,110);g.lineTo(296,110);g.stroke();g.fillStyle=RED;g.fillRect(214,94,46,10);g.strokeStyle=RED;g.beginPath();g.arc(220,106,4,0,TAU);g.arc(254,106,4,0,TAU);g.stroke();
 ntxt('SMOOTH: STIFF + LOW',238,128,RED,6,'center');
 npara('Too low and too soft on a bumpy road and the sump hits the ground. Deep snow drags a low car to a stop. On glassy ice, stiff and low feels sharp and keeps the car flat.',44,142,250,INK,6)}
function nbDiff(){ntxt('DIFFERENTIAL, TORQUE SPLIT AND BRAKES',44,38,INK,6.5);
 axes(56,110,170,52);g.strokeStyle=INK;g.lineWidth=1.1;g.beginPath();g.moveTo(56,104);g.lineTo(168,58);g.stroke();g.strokeStyle=RED;g.beginPath();g.moveTo(56,58);g.lineTo(168,104);g.stroke();
 ntxt('TRACTION',160,56,INK,5.5,'right');ntxt('TURN-IN',160,100,RED,5.5,'right');ntxt('0%',56,118,INK2,5.5,'center');ntxt('DIFF LOCK 100%',168,118,INK2,5.5,'right');
 npara('Open diff: the inside wheel spins away power in tight corners. Locked: power goes down but the car wants to go straight.',184,58,112,INK,6);
 npara('4WD: more torque to the rear makes the car rotate on the throttle. More to the front pulls it straight but pushes wide.\nBRAKES: more front bias is stable. More rear bias rotates the car into corners, but lock the rears and you are a passenger.',44,132,250,INK,6)}
function nbMakinen(){g.fillStyle='#e8dfc0';g.fillRect(46,36,110,74);g.fillStyle='#bdb293';for(let y=58;y<106;y+=4)g.fillRect(50,y,102,1);ntxt('MÄKINEN',101,46,INK,7,'center');ntxt('STILL UNBEATEN',101,54,INK,5,'center');
 npara('Everyone in the village says the same thing. The stage records at Mustalampi, Sarriojärvi and Ouninpohja belong to Timo Mäkinen. He set them in a MINI: light, nimble and flat out everywhere. Nobody has come close since.',166,40,130,INK,6);
 npara('Pena\'s list for the impossible:\n- a Group B car with every part fitted\n- the right tires for every surface\n- pressure right for every surface\n- gearing right for every track\n- springs and height to suit the bumps\n- and you need to be brave on the lake.',46,118,250,RED,6)}

/* ---------- data / results ---------- */
function analyse(L){const t=L.tele,n=Math.max(1,t.n),lim=t.lim/n,spin=t.spin/n,off=t.off/n,us=t.usN>40?t.us/t.usN:0,tr=TRACKS[L.ti],su=L.su,pr=L.pr,F=L.F,sf=SURF[tr.surf],out=[];
 const best=TYRES.reduce((b,x)=>x.g[tr.surf]>b.g[tr.surf]?x:b),pct=v=>Math.round(v*100);
 if(F.tyreF<best.g[tr.surf]-.1)out.push(tyreBy(su.tyre).n+' tires are wrong for '+sf.n.toLowerCase()+'. Check the tire chart.');
 if(Math.abs(su.p-sf.pOpt)>.25)out.push(su.p>sf.pOpt?'The tires felt rock hard on the '+sf.n.toLowerCase()+'. Let some air out.':'The tires squirmed like jelly. Put some air in them.');
 if(lim>.05)out.push(pr.gear?'On the rev limiter '+pct(lim)+'% of the time. Lower the final drive for longer gears.':'You kept hitting the rev limiter. An adjustable final drive would fix that.');
 else if(lim<.004&&t.vtop<L.vmax*.8&&pr.gear)out.push('You never used the top of the rev range. A higher final drive would pull harder out of corners.');
 if(spin>.15)out.push('Wheelspin '+pct(spin)+'% of the time. Smoother throttle, '+(pr.lsd?'more diff lock,':'a limited slip diff,')+' or longer gears.');
 if(us>.03)out.push('The front washed wide: understeer. '+(pr.arb?'Soften the front bar or stiffen the rear.':'Adjustable anti-roll bars would let you dial it out.'));
 else if(us<-.03)out.push('The tail kept stepping out: oversteer. '+(pr.arb?'Stiffen the front bar or soften the rear.':'Adjustable anti-roll bars would calm it down.'));
 if(t.bottom>=3)out.push('The sump hit the ground '+t.bottom+' times. '+(pr.coil?'Raise it or stiffen the springs.':'Coilovers would let you raise it.'));
 if(pr.coil&&F.sF<.96)out.push(su.spring>F.sOpt?'The car skipped over the bumps. Softer springs would keep the wheels down.':'The car wallowed like a boat. Stiffer springs would sharpen it.');
 if(pr.coil&&F.hF<.96)out.push(su.height>F.hOpt?'It felt tall and tippy. You could run it lower here.':'Too low for this road. Raise it a little.');
 if(off>.12)out.push('You spent '+pct(off)+'% of the run in the deep snow. Higher ride height ploughs through it, but staying on the road is cheaper.');
 if(!out.length)out.push('Not bad. Not bad at all. Now just drive it faster.');return out.slice(0,4)}
function bar(x,y,w,v,col){g.fillStyle='#1c2640';g.fillRect(x,y,w,4);g.fillStyle=col;g.fillRect(x,y,w*clamp(v,0,1),4)}
function drawData(){panel(8,14,304,172,'LAST RUN DATA');if(!LAST){para('No data yet. Do a PRACTICE run from RACE EVENTS, then come back here.',20,40,280,PAL.txt);txt('ESC: BACK',LW/2,195,PAL.lab,6,'center');return}
 const L=LAST,t=L.tele,n=Math.max(1,t.n),tr=TRACKS[L.ti];let y=37;txt(tr.n+' · '+carBy(L.car).n,16,y,PAL.warm,7);y+=11;
 txt('LAPS',16,y,PAL.lab,6.5);y+=8;const laps=L.laps.slice(-5);if(!laps.length){txt('NO COMPLETE LAPS',16,y,PAL.dim,6.5);y+=8}laps.forEach((l,i)=>{txt(fmt(l),16,y,l==Math.min(...L.laps)?PAL.grn:PAL.txt,6.5);y+=8});
 y=Math.max(y+3,98);txt('TOP SPEED '+Math.round(t.vtop*3.6)+' KM/H',16,y,PAL.txt,6.5);y+=11;
 const rows=[['REV LIMITER',t.lim/n,PAL.red],['WHEELSPIN',t.spin/n,PAL.warm],['OFF ROAD',t.off/n,PAL.dim]];
 rows.forEach(([s,v,c2])=>{txt(s,16,y,PAL.lab,6);txt(Math.round(v*100)+'%',146,y,PAL.txt,6,'right');bar(80,y-4,40,v*2,c2);y+=9});
 txt('BOTTOM-OUTS',16,y,PAL.lab,6);txt(String(t.bottom),146,y,PAL.txt,6,'right');y+=11;
 const us=t.usN>40?t.us/t.usN:0;txt('UNDER',16,y,PAL.lab,5.5);txt('OVER',146,y,PAL.lab,5.5,'right');g.fillStyle='#1c2640';g.fillRect(44,y-4,74,4);g.fillStyle=PAL.dim;g.fillRect(80.5,y-6,1,8);g.fillStyle=PAL.warm;g.fillRect(80+clamp(-us*500,-36,36)-1.5,y-6,3,8);y+=12;
 txt('MECHANICAL GRIP',16,y,PAL.lab,6);txt(Math.round(L.F.mech*100)+'%',146,y,PAL.txt,6,'right');y+=9;txt('TIRE MATCH',16,y,PAL.lab,6);txt(Math.round(L.F.tyreF/1.1*100)+'%',146,y,PAL.txt,6,'right');
 panel(156,30,150,148,null);txt('PENA\'S VERDICT',162,42,PAL.warm,7);let yy=54;for(const s of analyse(L)){yy+=para('- '+s,162,yy,140,'#d6dde9',8,6.3)+4}
 txt('ESC: BACK',LW/2,195,PAL.lab,6,'center')}
function drawResults(){const r=RES;if(!r){go('garage');return}
 if(r.mode=='race'){panel(20,18,280,160,'RESULTS - '+TRACKS[r.ti].n);r.rows.forEach((w,i)=>{const y=40+i*12;if(w.me){g.fillStyle=PAL.sel;g.fillRect(26,y-8,268,11)}txt((i+1)+'.',30,y,w.me?PAL.warm:PAL.txt,7);txt(w.name,44,y,w.me?PAL.warm:PAL.txt,7);txt(w.car,150,y,PAL.dim,6);txt(w.time!=null?fmt(w.time):w.dnf?'DNF':'--:--.--',290,y,w.dnf?PAL.red:PAL.txt,7,'right')});
  let y=100;txt('PRIZE MONEY: '+mk(r.prize),LW/2,y,r.prize?PAL.warm:PAL.dim,8,'center');y+=14;
  if(r.promo){txt('ALL STAGES WON! CLASS BONUS '+mk(r.promo.bonus),LW/2,y,PAL.grn,7,'center');y+=10;txt('PROMOTED TO '+r.promo.to,LW/2,y,PAL.grn,7,'center');y+=10;txt('NEW CARS AND NOTEBOOK PAGES UNLOCKED',LW/2,y,PAL.dim,6.5,'center');y+=10}
  if(r.legend){txt('GROUP B CHAMPION.',LW/2,y,PAL.grn,7,'center');y+=10;txt('NOW GO AND TAKE THE MÄKINEN RECORDS.',LW/2,y,PAL.warm,7,'center')}
  if(r.spon&&r.spon.length){const tot=r.spon.reduce((a,q)=>a+q[1],0);txt(r.spon.length+' SPONSOR'+(r.spon.length>1?'S':'')+' PAID  +'+mk(tot),LW/2,y,PAL.grn,6.5,'center')}else txt('NO SPONSORS YET - ANSWER THE PHONE IN THE GARAGE',LW/2,y,PAL.dim,6.5,'center');y+=9;
  if(r.repair){txt('CRASH REPAIRS  -'+mk(r.repair),LW/2,y,PAL.red,6.5,'center');y+=9}
  if(!r.promo&&save.cls==r.cls&&r.cls<3){const wins=TRACKS.filter((t,i)=>save.results[i+'_'+r.cls]==1).length;txt('CLASS WINS '+wins+' / '+TRACKS.length,LW/2,y,PAL.lab,6.5,'center')}
  if(r.pos>1)txt('ONLY THE TOP 3 GET PRIZE MONEY',LW/2,y+4,PAL.dim,6.5,'center');
  if(r.beatNew)txt('NEW STAGE RECORD - FASTER THAN MÄKINEN!',LW/2,y+16,PAL.warm,7,'center')}
 else{panel(30,30,260,130,'RECORD RUN - '+TRACKS[r.ti].n);txt('YOUR BEST LAP',LW/2,58,PAL.lab,7,'center');txt(fmt(r.best),LW/2,74,PAL.txt,12,'center');txt('RECORD  '+fmt(r.rec)+'  T. MÄKINEN',LW/2,92,PAL.warm,7,'center');
  if(r.best!=null&&r.best<r.rec){txt(r.beatNew?'THE RECORD IS YOURS!':'STILL YOURS.',LW/2,112,PAL.grn,9,'center');if(r.all)txt('ALL THREE RECORDS TAKEN.',LW/2,126,PAL.grn,7,'center')}
  else if(r.best!=null)txt('+'+(r.best-r.rec).toFixed(2)+' S. NOT YET.',LW/2,112,PAL.red,8,'center');else txt('NO COMPLETE LAP.',LW/2,112,PAL.red,8,'center')}
 txt('ENTER: CONTINUE   D: RUN DATA',LW/2,192,PAL.lab,6,'center')}

/* ---------- HUD & pause ---------- */
function pauseOpts(){return RS.mode=='practice'?['RESUME','END SESSION','RESTART']:['RESUME','RESTART','RETIRE TO GARAGE']}
function pauseMenu(){g.fillStyle='rgba(2,4,8,.6)';g.fillRect(0,0,LW,LH);panel(110,64,100,70,'PAUSED');pauseOpts().forEach((s,i)=>{const y=90+i*13;selRow(116,y-9,88,12,sel==i);hot(116,y-9,88,12,{i,act:1});txt(s,LW/2,y,sel==i?PAL.txt:PAL.dim,7,'center')})}
function drawWS(){for(const q of WS.d){if(q.k==0){g.fillStyle='rgba(190,206,228,.32)';g.beginPath();g.arc(q.x,q.y,q.s,0,TAU);g.fill();g.fillStyle='rgba(255,255,255,.6)';g.fillRect(q.x-q.s*.45,q.y-q.s*.55,.8,.8)}
  else if(q.k==1){g.fillStyle='rgba(246,249,255,'+(.85*q.a).toFixed(2)+')';g.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s)}
  else{g.fillStyle='rgba('+q.c[0]+','+q.c[1]+','+q.c[2]+','+q.a.toFixed(2)+')';g.beginPath();g.arc(q.x,q.y,q.s,0,TAU);g.fill()}}
 const a=WS.wa;g.strokeStyle='#0b0b0d';g.lineCap='round';for(const[px,py]of WP){const ex=px+Math.cos(a)*WL,ey=py-Math.sin(a)*WL;g.lineWidth=1.8;g.beginPath();g.moveTo(px+Math.cos(a)*WL*.18,py-Math.sin(a)*WL*.18);g.lineTo(ex,ey);g.stroke();g.lineWidth=1;g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(a)*WL*.6,py-Math.sin(a)*WL*.6+2.5);g.stroke()}g.lineCap='butt'}
function cockpit(p){drawWS();if(!WS.on)txt('WIPERS OFF',LW-34,LH-6,'#c86a50',5,'center',0);const ratio=clamp(p.u/p.vmax,0,1),gear=Math.min(5,1+Math.floor(ratio*5)),rpm=ratio>=.999?7.2:((ratio*5)%1)*5+2,kmh=p.spd*3.6,bo=p.bounce*40,st=p.delta/.55;
 g.fillStyle='#16171c';g.beginPath();g.moveTo(0,0);g.lineTo(LW,0);g.lineTo(LW,14);g.quadraticCurveTo(LW/2,6,0,14);g.closePath();g.fill();
 g.fillStyle='#0e0f12';g.fillRect(136,9,48,10);const mg=g.createLinearGradient(0,10,0,18);mg.addColorStop(0,T.sky[1]);mg.addColorStop(1,rgbs(...T.fog));g.fillStyle=mg;g.fillRect(138,10.5,44,7);
 g.fillStyle='#1b1c22';g.beginPath();g.moveTo(0,8);g.lineTo(26,8);g.lineTo(6,150);g.lineTo(0,150);g.closePath();g.fill();g.beginPath();g.moveTo(LW,8);g.lineTo(LW-26,8);g.lineTo(LW-6,150);g.lineTo(LW,150);g.closePath();g.fill();
 g.save();g.translate(0,bo);
 g.fillStyle='#202127';g.beginPath();g.moveTo(0,148);g.quadraticCurveTo(LW/2,128,LW,148);g.lineTo(LW,LH+10);g.lineTo(0,LH+10);g.closePath();g.fill();
 g.strokeStyle='#33353e';g.lineWidth=1.2;g.beginPath();g.moveTo(0,148);g.quadraticCurveTo(LW/2,128,LW,148);g.stroke();
 const gauge=(cx,cy,r,v,max,lab,red)=>{g.fillStyle='#0b0c0f';g.beginPath();g.arc(cx,cy,r+1.5,0,TAU);g.fill();g.fillStyle='#14161b';g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
  for(let i=0;i<=10;i++){const a=Math.PI*.75+i/10*Math.PI*1.5;g.strokeStyle=red&&i>=8?'#d04030':'#d8dce4';g.lineWidth=i%2?.5:1;g.beginPath();g.moveTo(cx+Math.cos(a)*r*.78,cy+Math.sin(a)*r*.78);g.lineTo(cx+Math.cos(a)*r*.95,cy+Math.sin(a)*r*.95);g.stroke()}
  const a=Math.PI*.75+clamp(v/max,0,1)*Math.PI*1.5;g.strokeStyle='#ff8a30';g.lineWidth=1.2;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*r*.85,cy+Math.sin(a)*r*.85);g.stroke();g.fillStyle='#333';g.beginPath();g.arc(cx,cy,1.8,0,TAU);g.fill();txt(lab,cx,cy+r*.55,'#8a90a0',4.5,'center',0)};
 gauge(134,160,17,kmh,200,'KM/H');gauge(186,160,17,rpm,8,'RPM',1);
 g.fillStyle='#0b0c0f';g.fillRect(153,166,14,10);txt(String(gear),160,174,'#ffb050',8,'center',0);txt(String(Math.round(kmh)),160,152,'#ffb050',6,'center',0);
 if(p.lim&&(fr>>2)&1){g.fillStyle='#ff4030';g.beginPath();g.arc(160,140,2,0,TAU);g.fill()}
 const cx=160,cy=200;g.save();g.translate(cx,cy);g.rotate(st*1.9);g.strokeStyle='#101114';g.lineWidth=7;g.beginPath();g.arc(0,0,44,0,TAU);g.stroke();g.strokeStyle='#26272d';g.lineWidth=1.2;g.beginPath();g.arc(0,0,46.5,0,TAU);g.stroke();
 g.strokeStyle='#d8b030';g.lineWidth=7.2;g.beginPath();g.arc(0,0,44,-Math.PI/2-.06,-Math.PI/2+.06);g.stroke();
 g.fillStyle='#16171b';g.fillRect(-44,-3,88,6);g.fillRect(-3,-2,6,44);g.fillStyle='#22232a';g.beginPath();g.arc(0,0,11,0,TAU);g.fill();g.fillStyle='#8a1e1a';g.beginPath();g.arc(0,0,4,0,TAU);g.fill();g.restore();
 g.restore()}
function hud(){const R=RS,p=R.player,cp=camMode==2&&R.phase!='done';if(cp)cockpit(p);g.fillStyle='rgba(4,7,14,.6)';g.fillRect(0,0,LW,11);if(!cp)g.fillRect(0,LH-16,LW,16);
 const lapN=Math.min(R.laps,Math.max(1,p.laps+1));if(OPEN){const pc=clamp(p.prog/R.finP,0,1);txt((R.mode=='practice'?'PRACTICE  ':'')+'STAGE '+Math.round(pc*100)+'%',4,8,PAL.txt,7);g.fillStyle='#1c2640';g.fillRect(4,12.5,84,2.5);g.fillStyle=PAL.warm;g.fillRect(4,12.5,84*pc,2.5)}else txt(R.mode=='practice'?'PRACTICE · LAP '+lapN:'LAP '+lapN+'/'+R.laps,4,8,PAL.txt,7);
 txt(fmt(R.time),LW/2,8,'#eef2f8',8,'center');
 if(R.mode=='race'){const ord=raceOrd(R.cars);txt('POS '+(ord.indexOf(p)+1)+'/'+R.cars.length,LW-4,8,PAL.txt,7,'right')}
 else{txt('RECORD '+fmt(TRACKS[R.ti].rec),LW-4,8,PAL.warm,7,'right')}
 if(p.lapT.length){const b=Math.min(...p.lapT);txt('BEST '+fmt(b),LW-4,19,b<TRACKS[R.ti].rec?PAL.grn:PAL.dim,6.5,'right')}
 const kmh=Math.round(p.spd*3.6),ratio=clamp(p.u/p.vmax,0,1),gear=Math.min(5,1+Math.floor(ratio*5)),rev=ratio>=.999?1:(ratio*5)%1*.85+.15;
 if(!cp){txt(String(kmh),36,LH-4,'#eef2f8',11,'right');txt('KM/H',39,LH-4,PAL.lab,6);txt(String(gear),72,LH-4,PAL.warm,10);
 for(let i=0;i<16;i++){const on=i/16<rev;g.fillStyle=on?(i>=13?(p.lim&&(fr>>2)&1?'#ff6050':PAL.red):'#c8d2e4'):'#1c2640';g.fillRect(84+i*5,LH-11,4,7)}
 if(p.lim)txt('LIMITER',170,LH-4,PAL.red,6);
 txt(['CAM: HELICOPTER','CAM: CHASE','CAM: COCKPIT'][camMode],LW-4,LH-4,PAL.lab,6,'right')}
 if(p.stuckT>150&&(fr>>4)&1)txt('STUCK? PRESS R TO GET BACK ON THE ROAD',LW/2,84,'#fff0d0',8,'center');
 {const [nr,gr]=startLights();if(nr||gr){const x0=LW/2-34,y0=58;g.fillStyle='#101114';g.fillRect(x0,y0,68,24);g.strokeStyle='#3a3c44';g.lineWidth=1;g.strokeRect(x0+.5,y0+.5,67,23);
  for(let i=0;i<3;i++){const on=gr||i<nr,cx=x0+12+i*22,cy=y0+12;if(on){g.fillStyle=gr?'rgba(90,255,110,.25)':'rgba(255,60,40,.25)';g.beginPath();g.arc(cx,cy,10,0,TAU);g.fill()}g.fillStyle=on?(gr?'#6aff80':'#ff4030'):'#2a2b30';g.beginPath();g.arc(cx,cy,7,0,TAU);g.fill()}}}
 if(R.phase=='go'&&R.time<1.2)txt('GO!',LW/2,72,'#eef2f8',22,'center');
 if(MMAP){const x0=246,y0=118,w=68,h=60,M_=MMAP,sp=Math.max(M_.x1-M_.x0,M_.z1-M_.z0)||1,sc=Math.min(w,h)/sp*.86,mx=x0+w/2-(M_.x0+M_.x1)/2*sc,mz=y0+h/2-(M_.z0+M_.z1)/2*sc,P_=(x,z)=>[mx+x*sc,mz+z*sc];
  g.fillStyle='rgba(6,10,20,.72)';g.fillRect(x0,y0,w,h);g.strokeStyle='#3a4a6a';g.lineWidth=.8;g.strokeRect(x0+.5,y0+.5,w-1,h-1);
  g.lineJoin='round';g.strokeStyle='#0c1020';g.lineWidth=3;g.beginPath();M_.pts.forEach((q,i)=>{const v=P_(q[0],q[1]);i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1])});g.stroke();g.strokeStyle='#d8dce8';g.lineWidth=1.3;g.stroke();g.lineJoin='miter';
  if(OPEN){const s0=P_(PX[SIDX],PZ[SIDX]),f0=P_(PX[FIDX],PZ[FIDX]);g.fillStyle='#30c050';g.fillRect(s0[0]-1.5,s0[1]-1.5,3,3);for(let k=0;k<4;k++){g.fillStyle=k%3?'#fff':'#111';g.fillRect(f0[0]-2+(k&1)*2,f0[1]-2+(k>>1)*2,2,2)}}
  for(const c_ of R.cars){if(c_===p)continue;const v=P_(c_.x,c_.z),cc=PAINTS[c_.look.pi][1];g.fillStyle=c_.dnf?'#555':rgbs(cc[0],cc[1],cc[2]);g.fillRect(v[0]-1.4,v[1]-1.4,2.8,2.8);g.strokeStyle='#000';g.lineWidth=.4;g.strokeRect(v[0]-1.4,v[1]-1.4,2.8,2.8)}
  {const v=P_(p.x,p.z),ch=Math.cos(p.h),sh=Math.sin(p.h);g.fillStyle=(fr>>3)&1?'#ffe060':'#ffffff';g.beginPath();g.moveTo(v[0]+ch*3.6,v[1]+sh*3.6);g.lineTo(v[0]-ch*2.4-sh*2.2,v[1]-sh*2.4+ch*2.2);g.lineTo(v[0]-ch*2.4+sh*2.2,v[1]-sh*2.4-ch*2.2);g.closePath();g.fill();g.strokeStyle='#000';g.lineWidth=.5;g.stroke()}}
 if(R.msgT>0&&R.phase!='done'){txt(R.msg,LW/2,36,'#eef2f8',9,'center');if(R.msg2)txt(R.msg2,LW/2,48,PAL.warm,8,'center')}
 if(p.wrong>60&&(fr>>4)&1)txt('WRONG WAY',LW/2,70,PAL.red,10,'center');
 if(R.phase=='done'){txt('FINISHED',LW/2,46,'#eef2f8',16,'center');if(p.fin!=null)txt(fmt(p.fin),LW/2,62,PAL.warm,10,'center')}}
