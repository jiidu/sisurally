'use strict';
/* World leaderboard: every stage's best times online, under a name the player picks.
   Times go to /api/* (worker/index.js). Without a connection the game simply plays on. */
const LB={cache:{},off:location.protocol=='file:',flushing:false};
/* the test area behind the garage has a leaderboard of its own, after the stages */
const LB_TEST=TRACKS.length;
const lbName=i=>i==LB_TEST?'TEST AREA':TRACKS[i].n,lbBest=i=>i==LB_TEST?save.tbest:save.best[i],lbIds=()=>TRACKS.map((t,i)=>i).concat([LB_TEST]);
let LBW=0;const LBN={txt:'',msg:'',busy:false,ret:'world'};
const LB_CH='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',LB_KEYS=LB_CH.split('').concat(['SPACE','DEL','OK']);

function lbPid(){if(!save.pid){const a=new Uint8Array(16);crypto.getRandomValues(a);save.pid=Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');writeSave()}return save.pid}
async function lbCall(path,body){if(LB.off){const e=new Error('offline');e.status=503;throw e}
 const r=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 let j=null;try{j=await r.json()}catch(e){}if(!r.ok){const e=new Error((j&&j.error)||'http');e.status=r.status;throw e}return j}
function lbLoad(ti,force){const c=LB.cache[ti];if(c&&!force&&(c.busy||Date.now()-c.at<60000))return;
 LB.cache[ti]={busy:true,at:Date.now(),d:c&&c.d};
 lbCall('/api/top?ti='+ti+(save&&save.pid?'&pid='+save.pid:'')).then(j=>{LB.cache[ti]={at:Date.now(),d:j}}).catch(e=>{LB.cache[ti]={at:Date.now(),err:e.status==503||e.status==404?'THE WORLD LEADERBOARD IS OFFLINE.':'NO CONNECTION. TRY AGAIN LATER.'}})}

/* a new personal best waits in the save until it has been sent under the player's name */
function lbTop1(ti){const c=LB.cache[ti];return c&&c.d&&c.d.rows[0]||null}
function lbMine(ti){const c=LB.cache[ti];return c&&c.d&&c.d.me||null}
function lbQueue(ti,t,car){save.lbQ=save.lbQ||{};const q=save.lbQ[ti];if(!q||t<q.t)save.lbQ[ti]={t,car,v:VERSION};lbFlush()}
async function lbFlush(){if(!save||!save.lbName||!save.lbQ||LB.off||LB.flushing)return;LB.flushing=true;const sv=save;
 try{for(const k of Object.keys(sv.lbQ)){const q=sv.lbQ[k],ti=+k;
   try{const j=await lbCall('/api/time',{pid:lbPid(),ti,t:q.t,car:q.car,v:q.v||VERSION});LB.cache[ti]={at:Date.now(),d:j};delete sv.lbQ[k];LB.sent=true}
   catch(e){if(e.status>=400&&e.status<500&&e.status!=429&&e.status!=409)delete sv.lbQ[k];else break}}}
 finally{LB.flushing=false;if(save===sv)writeSave();if(LB.sent){LB.sent=false;lbRankLoad(true)}}}

function lbOpen(){const UL=unlockedStages().concat([LB_TEST]);if(!UL.includes(LBW))LBW=UL.includes(evSel)?evSel:UL[0]||0;lbFlush();lbLoad(LBW,true);go('world')}
function lbStage(d){const UL=unlockedStages().concat([LB_TEST]),i=UL.indexOf(LBW);LBW=UL[(i+d+UL.length)%UL.length];lbLoad(LBW);sfxSel()}
function lbNameOpen(){LBN.txt=save.lbName||'';LBN.msg='';LBN.busy=false;LBN.ret=scr=='lbname'?LBN.ret:scr;go('lbname',LB_KEYS.length-1)}
function lbType(ch){if(LBN.busy)return;if(ch=='DEL'){LBN.txt=LBN.txt.slice(0,-1);sfxSel()}else if(ch=='SPACE'){if(LBN.txt&&!LBN.txt.endsWith(' ')&&LBN.txt.length<12){LBN.txt+=' ';sfxSel()}}else if(ch=='OK')lbNameSend();else if(LBN.txt.length<12){LBN.txt+=ch;sfxSel()}LBN.msg=''}
function lbNameSend(){const n=LBN.txt.trim().replace(/ +/g,' ');if(n.length<3){LBN.msg='AT LEAST 3 LETTERS.';sfxNo();return}
 LBN.busy=true;LBN.msg='SAVING...';lbCall('/api/name',{pid:lbPid(),name:n}).then(j=>{save.lbName=j.name;writeSave();LBN.busy=false;sfxOk();LB.cache={};lbFlush().then(()=>lbLoad(LBW,true));go(LBN.ret||'world',LBN.ret=='records'?LBW:0)})
  .catch(e=>{LBN.busy=false;sfxNo();LBN.msg=e.status==409?'THAT NAME IS TAKEN. TRY ANOTHER.':e.status==400?'THAT NAME IS NOT ALLOWED.':e.status==429?'TOO MANY TRIES. WAIT A WHILE.':'NO CONNECTION. TRY AGAIN LATER.'})}
/* typing on a real keyboard; arrows, Enter and Esc go on to the screen's own keys */
function lbKeyDown(e){if(scr!='lbname')return false;const k=e.key||'';
 if(k=='Backspace'){e.preventDefault();lbType('DEL');return true}if(k==' '){e.preventDefault();lbType('SPACE');return true}
 const ch=k.toUpperCase();if(ch.length==1&&LB_CH.includes(ch)){e.preventDefault();lbType(ch);return true}return false}

/* ---------- trophies, gold titles and the world ranking ---------- */
function goldBar(x,y,w,t){g.fillStyle='#1c1406';g.fillRect(x,y,w,13);g.fillStyle='#d8a028';g.fillRect(x,y,w,.8);g.fillRect(x,y+12.2,w,.8);
 txt(t,x+w/2,y+9.6,'#f6d050',8,'center',0);const tw=t.length*5.3;drawCup(x+w/2-tw/2-10,y+11.5,2,1);drawCup(x+w/2+tw/2+10,y+11.5,2,1)}
const medal=i=>i<3?i+1:null,medalTint=['rgba(240,190,60,.16)','rgba(200,206,220,.12)','rgba(210,130,70,.13)'];

LB.rank=null;
function lbRankLoad(force){const c=LB.rank;if(c&&!force&&(c.busy||Date.now()-c.at<60000))return;LB.rank={busy:true,at:Date.now(),d:c&&c.d};
 lbCall('/api/rank'+(save&&save.pid?'?pid='+save.pid:'')).then(j=>{LB.rank={at:Date.now(),d:j}}).catch(e=>{LB.rank={at:Date.now(),err:e.status==503||e.status==404?'THE WORLD LEADERBOARD IS OFFLINE.':'NO CONNECTION. TRY AGAIN LATER.'}})}
const lbRankMe=()=>LB.rank&&LB.rank.d&&LB.rank.d.me||null;

/* a finished run against the world, judged before the time is sent */
function lbJudge(ti,t){const c=LB.cache[ti];if(t==null||!c||!c.d)return{online:false};const r0=c.d.rows[0]||null;return{online:true,wr:!r0||t<r0.t,ref:r0}}
function drawWRBanner(cx,cy,t){const w=226,h=26,x=cx-w/2,y=cy-h/2,p=.5+.5*Math.sin(t*.15);
 g.fillStyle='rgba(255,200,60,'+(.15+.15*p).toFixed(2)+')';g.fillRect(x-4,y-4,w+8,h+8);g.fillStyle='#1c1406';g.fillRect(x,y,w,h);g.fillStyle='#e0a828';g.fillRect(x,y,w,1.2);g.fillRect(x,y+h-1.2,w,1.2);
 drawCup(x+16,y+h-3,4,1);drawCup(x+w-16,y+h-3,4,1);txt('NEW WORLD RECORD!',cx,y+17,(t>>3)&1?'#fff6c0':'#f6d050',12,'center',0);
 for(let i=0;i<8;i++){const a=t*.05+i*.785,r=w*.52;g.fillStyle='rgba(255,240,170,'+(.4+.4*Math.sin(t*.2+i)).toFixed(2)+')';g.fillRect(cx+Math.cos(a)*r-1,cy+Math.sin(a)*h*.9-1,2,2)}}
/* the lines under every result: world record, your place on the stage and your world ranking */
function drawWorldCmp(r,y){const J=r.judge||{},me=lbMine(r.ti);lbRankLoad();const rm=lbRankMe();
 if(!J.online){txt(LB.off?'THE WORLD LEADERBOARD IS OFFLINE.':'NO CONNECTION TO THE WORLD LEADERBOARD.',LW/2,y,PAL.dim,6.5,'center');return y+10}
 if(J.wr)txt(J.ref?'PREVIOUS WORLD RECORD '+fmt(J.ref.t)+'  '+J.ref.name:'THE FIRST TIME ON THE BOARD',LW/2,y,PAL.lab,6.5,'center');
 else{const d=r.time-J.ref.t;txt('WORLD RECORD '+fmt(J.ref.t)+'  '+J.ref.name,LW/2+18,y,PAL.warm,6.5,'right');txt('+'+d.toFixed(2)+' S',LW/2+26,y,d<1?PAL.warm:PAL.red,7,'left')}
 y+=10;if(!save.lbName){txt('SET YOUR NAME ON THE LEADERBOARD TO GET A WORLD RANK',LW/2,y,PAL.warm,6,'center');return y+10}
 const sending=save.lbQ&&save.lbQ[r.ti];txt(sending?'SENDING YOUR TIME...':me?'YOUR PLACE ON THIS STAGE: #'+me.rank+(LB.cache[r.ti].d?' OF '+LB.cache[r.ti].d.total:''):'',LW/2,y,me&&me.rank==1?'#f6d050':PAL.txt,6.5,'center');y+=10;
 if(rm)txt('WORLD RANKING #'+rm.rank+'  -  '+rm.pts+' POINTS',LW/2,y,rm.rank<=3?'#f6d050':PAL.grn,6.5,'center');return y+10}

/* ---------- who is playing: a ping every minute while the game is open ---------- */
LB.stats=null;LB.runs=0;LB.pingAt=0;
function lbRun(){LB.runs++}
function lbPing(){if(LB.off||LB.pinging||(typeof document!='undefined'&&document.hidden)||!save)return;LB.pinging=true;const n=Math.min(4,LB.runs);
 lbCall('/api/ping',{pid:lbPid(),runs:n}).then(j=>{LB.runs-=n;LB.stats={at:Date.now(),d:j}}).catch(()=>{}).finally(()=>{LB.pinging=false;LB.pingAt=Date.now()})}
function lbStats(){const s=LB.stats;if(!s&&!LB.statsBusy&&!LB.off){LB.statsBusy=true;lbCall('/api/stats').then(j=>{if(!LB.stats)LB.stats={at:Date.now(),d:j}}).catch(()=>{}).finally(()=>LB.statsBusy=false)}return s&&s.d||null}
setInterval(()=>{if(Date.now()-LB.pingAt>=60000)lbPing()},5000);
const bigN=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');

Object.assign(SCREENS,{
 world:{draw(){drawGarage();dim();const c=LB.cache[LBW]||{};panel(8,14,304,172,null);goldBar(11,17,298,'WORLD TOP 10');
  const l=hot(14,29,16,14,{click:()=>lbStage(-1)}),r=hot(290,29,16,14,{click:()=>lbStage(1)});
  txt('<',22,40,l?PAL.warm:PAL.txt,9,'center');txt('>',298,40,r?PAL.warm:PAL.txt,9,'center');txt(lbName(LBW)+(LBW==LB_TEST?' - BEST LAP':''),LW/2,40,PAL.warm,9,'center');
  let y=53;txt('NAME',36,y,PAL.lab,5.5);txt('CAR',190,y,PAL.lab,5.5,'center');txt('TIME',300,y,PAL.lab,5.5,'right');y+=4;g.fillStyle=PAL.bd;g.fillRect(14,y,292,.6);y+=10;
  if(c.err)para(c.err,40,y+20,240,PAL.dim,8,7);
  else if(!c.d)txt('LOADING...',LW/2,y+24,PAL.dim,7,'center');
  else{const d=c.d;if(!d.rows.length)para('NO TIMES YET. SET THE FIRST ONE.',40,y+20,240,PAL.dim,8,7);
   d.rows.forEach((q,i)=>{const col=q.me?PAL.grn:i==0?'#f6d050':PAL.txt,md=medal(i);if(md){g.fillStyle=medalTint[i];g.fillRect(14,y-7.5,292,9.4)}if(q.me){g.fillStyle='rgba(60,140,80,.2)';g.fillRect(14,y-7.5,292,9.4)}
    if(md)drawCup(26,y+1.5,1.6,md);else txt((i+1)+'.',30,y,PAL.dim,6.5,'right');if(i==0)txt('WORLD RECORD',250,y,'#c8a040',4.6,'right');txt(q.name,36,y,col,6.5);txt((carBy(q.car)||{n:''}).n,190,y,PAL.dim,5.2,'center');txt(fmt(q.t),300,y,col,6.5,'right');y+=9.4});
   if(d.me&&!d.rows.some(q=>q.me)){g.fillStyle=PAL.bd;g.fillRect(14,y-6,292,.6);y+=4;txt(d.me.rank+'.',30,y,PAL.dim,6.5,'right');txt(save.lbName||'YOU',36,y,PAL.grn,6.5);txt(fmt(d.me.t),300,y,PAL.grn,6.5,'right')}
   txt(d.total+(d.total==1?' DRIVER':' DRIVERS'),18,181,PAL.lab,5.5)}
  const q=save.lbQ&&save.lbQ[LBW];if(q&&!save.lbName)txt('YOUR '+fmt(q.t)+' IS WAITING FOR A NAME',LW/2,161,PAL.warm,6,'center');
  btn(save.lbName?'NAME: '+save.lbName:'SET YOUR NAME',96,166,128,()=>lbNameOpen(),!save.lbName);backBtn()},
  key(k){if(k=='left'||k=='up')lbStage(-1);else if(k=='right'||k=='down')lbStage(1);else if(k=='enter')lbNameOpen();else if(k=='esc')go('records',LBW)}},
 wrank:{draw(){drawGarage();dim();panel(8,14,304,172,null);goldBar(11,17,298,'WORLD RANKING');lbRankLoad();const c=LB.rank||{};
  txt('EVERY STAGE AND THE TEST AREA: 1000 POINTS X WORLD RECORD / YOUR TIME',LW/2,40,PAL.lab,5.2,'center');
  let y=53;txt('NAME',36,y,PAL.lab,5.5);txt('BOARDS',196,y,PAL.lab,5.5,'center');txt('RECORDS',240,y,PAL.lab,5.5,'center');txt('POINTS',300,y,PAL.lab,5.5,'right');y+=4;g.fillStyle=PAL.bd;g.fillRect(14,y,292,.6);y+=10;
  if(c.err)para(c.err,40,y+20,240,PAL.dim,8,7);else if(!c.d)txt('LOADING...',LW/2,y+24,PAL.dim,7,'center');
  else{const d=c.d;if(!d.rows.length)para('NO DRIVERS YET. BE THE FIRST.',40,y+20,240,PAL.dim,8,7);
   d.rows.forEach((q,i)=>{const md=medal(i),col=q.me?PAL.grn:i==0?'#f6d050':PAL.txt;if(md){g.fillStyle=medalTint[i];g.fillRect(14,y-7.5,292,9.4)}if(q.me){g.fillStyle='rgba(60,140,80,.2)';g.fillRect(14,y-7.5,292,9.4)}
    if(md)drawCup(26,y+1.5,1.6,md);else txt((i+1)+'.',30,y,PAL.dim,6.5,'right');txt(q.name,36,y,col,6.5);txt(''+q.n,196,y,PAL.dim,6,'center');txt(q.wrs?''+q.wrs:'-',240,y,q.wrs?'#f6d050':PAL.dim,6,'center');txt(''+q.pts,300,y,col,6.5,'right');y+=9.4});
   if(d.me&&!d.rows.some(q=>q.me)){g.fillStyle=PAL.bd;g.fillRect(14,y-6,292,.6);y+=4;txt(d.me.rank+'.',30,y,PAL.dim,6.5,'right');txt(save.lbName||'YOU',36,y,PAL.grn,6.5);txt(''+d.me.n,196,y,PAL.dim,6,'center');txt(''+d.me.pts,300,y,PAL.grn,6.5,'right')}
   txt(d.total+(d.total==1?' DRIVER':' DRIVERS'),18,181,PAL.lab,5.5)}
  btn(save.lbName?'NAME: '+save.lbName:'SET YOUR NAME',96,166,128,()=>lbNameOpen(),!save.lbName);backBtn()},
  key(k){if(k=='enter')lbNameOpen();else if(k=='esc')go('records',LBW)}},
 lbname:{draw(){drawGarage();dim();panel(40,24,240,150,'YOUR NAME ON THE WORLD LEADERBOARD');
  g.fillStyle='rgba(6,10,20,.9)';g.fillRect(90,39,140,16);g.strokeStyle=PAL.bd;g.lineWidth=.8;g.strokeRect(90.5,39.5,139,15);
  txt(LBN.txt+((fr>>4)&1&&!LBN.busy?'_':''),LW/2,51,PAL.txt,10,'center');
  LB_KEYS.forEach((ch,i)=>{const big=i>=LB_CH.length,col=big?i-LB_CH.length:i%10,row=big?4:(i/10)|0,w=big?50:18,x=big?82+col*54:66+col*19,y=61+row*17;
   selRow(x,y,w,14,sel==i);hot(x,y,w,14,{i,act:1});g.strokeStyle=PAL.bd;g.lineWidth=.6;g.strokeRect(x+.5,y+.5,w-1,13);txt(ch,x+w/2,y+10,sel==i?PAL.txt:'#c8cce0',big?6.5:8,'center')});
  if(LBN.msg)txt(LBN.msg,LW/2,158,LBN.busy?PAL.dim:PAL.red,6.5,'center');
  txt('3-12 LETTERS OR NUMBERS. TYPE, OR PICK WITH THE ARROWS.',LW/2,168,PAL.lab,5.5,'center');backBtn()},
  key(k){const n=LB_KEYS.length,big=sel>=LB_CH.length;
   if(k=='left'){sel=(sel+n-1)%n;sfxSel()}else if(k=='right'){sel=(sel+1)%n;sfxSel()}
   else if(k=='up'){sel=big?30+(sel-LB_CH.length)*3:sel>=10?sel-10:sel;sfxSel()}else if(k=='down'){sel=big?sel:sel>=30?LB_CH.length+Math.min(2,((sel-30)/3)|0):sel+10;sfxSel()}
   else if(k=='enter')lbType(LB_KEYS[sel]);else if(k=='esc'&&!LBN.busy)go(LBN.ret||'world',LBN.ret=='records'?LBW:0)}}});
