{
const {Game,B,UD,MAPS,MW,MH,N,U,TPS,CAP}=SIM;
const TS=24,TICK=1000/TPS;
const $=s=>document.querySelector(s);
const cv=$('#view'),ctx=cv.getContext('2d'),mini=$('#mini'),mctx=mini.getContext('2d');
const TEAM=[{m:'#3d8bfd',d:'#1d4f9c',l:'#a9cdff'},{m:'#e5452f',d:'#8a2112',l:'#ffa190'},{m:'#f2c230',d:'#94700e',l:'#ffe58a'},{m:'#a65df0',d:'#5b2a92',l:'#d6b2ff'}];
const TEAMN=['น้ำเงิน','แดง','เหลือง','ม่วง'];
let ME=0,NAMES=null,endShown=false;
let game=null,cam={x:0,y:0,vx:0,vy:0,glide:null},zoom=1,zoomT=1,zoomAnchor=null,sel=[],groups={},mode=null,running=false,paused=false,acc=0,lastT=performance.now();
let effects=[],decals=[],msgs=[],markers=[],terrainCv=null,miniBase=null,SPR=null,lastHashTxt='',frameN=0,shake=0,TH=null,shoreFx=[];
const mouse={x:0,y:0,in:false,down:false,sx:0,sy:0,drag:false,btn:0};
const held={};
const setup={fac:'union',diff:1,np:2,map:'random',seed:(Date.now()%1000000)};
const born=new Map();
let prevLow=false,lastAtkMsg=-1e9,lastDigit={d:-1,t:0},lastAlert=null,crShown=0;
const ZOOMS=[.75,1,1.5,2,3];

/* ---------- settings ---------- */
const ACTIONS=[
 ['amove','เคลื่อนแบบโจมตี','KeyA'],['stop','หยุด','KeyS'],['army','เลือกกองทัพทั้งหมด','KeyE'],
 ['home','กล้องกลับฐาน','KeyH'],['alert','ไปจุดที่ถูกโจมตีล่าสุด','Space'],
 ['repair','โหมดซ่อมอาคาร','KeyR'],['sell','โหมดขายอาคาร','KeyZ'],
 ['camU','เลื่อนกล้องขึ้น',''],['camD','เลื่อนกล้องลง',''],['camL','เลื่อนกล้องซ้าย',''],['camR','เลื่อนกล้องขวา',''],
 ['zin','ซูมเข้า','Equal'],['zout','ซูมออก','Minus'],
 ['pause','หยุดชั่วคราว','KeyP'],['mute','เปิด/ปิดเพลง','KeyM'],['menu','เมนูตั้งค่า','F10'],['dbg','แถบข้อมูล tick/hash','Backquote']];
const DEFKEYS=Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]));
const DEFCFG={scroll:1,edge:true,smooth:true,rdrag:true,zsmooth:true,master:.8,sfx:.8,music:.45,musOn:true,
 crt:true,scan:.35,pix:1,fx:'high',hp:'dmg',shake:true,outline:true,dbg:true,speed:1,keys:DEFKEYS};
const CFG=(()=>{let v=null;try{v=JSON.parse(localStorage.getItem('ifcfg')||'null')}catch(e){}
 const c=Object.assign({},DEFCFG,v||{});c.keys=Object.assign({},DEFKEYS,(v&&v.keys)||{});return c})();
function saveCfg(){try{localStorage.setItem('ifcfg',JSON.stringify(CFG))}catch(e){}}
function keyName(code){if(!code)return '—';
 const m={Space:'Space',Backquote:'`',Equal:'=',Minus:'-',Escape:'Esc',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',Tab:'Tab',Enter:'Enter',
  ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
 if(m[code])return m[code];if(/^Key/.test(code))return code.slice(3);if(/^Digit/.test(code))return code.slice(5);if(/^Numpad/.test(code))return 'Num'+code.slice(6);return code}
const actOf=code=>{for(const k in CFG.keys)if(CFG.keys[k]===code)return k;return null};

/* ---------- audio ---------- */
const AU={c:null,m:null,s:null,last:{}};
function actx(){if(!AU.c){try{AU.c=new (window.AudioContext||window.webkitAudioContext)();AU.m=AU.c.createGain();AU.m.connect(AU.c.destination);AU.s=AU.c.createGain();AU.s.connect(AU.m);applyVol()}catch(e){AU.c=null}}
 if(AU.c&&AU.c.state==='suspended')AU.c.resume().catch(()=>{});return AU.c}
function applyVol(){if(!AU.c)return;AU.m.gain.value=CFG.master*.7;AU.s.gain.value=CFG.sfx;if(MUS.g)MUS.g.gain.value=CFG.music*.45}
function tone(f,d,type,v,f2,when,dest){const c=AU.c;if(!c)return;const t=c.currentTime+(when||0);const o=c.createOscillator(),g=c.createGain();
 o.type=type||'square';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
 g.gain.setValueAtTime(v||.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(dest||AU.s);o.start(t);o.stop(t+d+.03)}
let NB=null;
function noise(d,v,f,ft,when,dest){const c=AU.c;if(!c)return;if(!NB){NB=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=NB.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 const t=c.currentTime+(when||0);const s=c.createBufferSource();s.buffer=NB;const fl=c.createBiquadFilter();fl.type=ft||'lowpass';fl.frequency.value=f||1000;
 const g=c.createGain();g.gain.setValueAtTime(v||.1,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);g.connect(dest||AU.s);s.start(t,Math.random()*.5);s.stop(t+d+.03)}
const SFX={
 sel:()=>{tone(880,.05,'square',.035);tone(1320,.06,'square',.03,0,.05)},
 ack:()=>{tone(520,.07,'square',.035,880);noise(.06,.03,2500,'bandpass',.07)},
 atk:()=>{tone(980,.09,'sawtooth',.04,380);tone(700,.06,'square',.03,0,.09)},
 bullet:()=>noise(.05,.05,5000,'highpass'),
 rocket:()=>{noise(.3,.06,1400,'bandpass');tone(300,.25,'sawtooth',.015,900)},
 cannon:()=>{noise(.2,.12,700,'lowpass');tone(130,.16,'sine',.12,45)},
 flame:()=>{noise(.32,.09,900,'bandpass');noise(.2,.05,3000,'highpass',.05)},
 grenade:()=>{tone(420,.12,'triangle',.03,200);noise(.05,.04,3000,'highpass')},
 snipe:()=>{noise(.08,.12,6000,'highpass');tone(1900,.18,'sine',.03,600)},
 shell:()=>{noise(.35,.16,500,'lowpass');tone(80,.3,'sine',.16,35)},
 boom:()=>{noise(.6,.22,600,'lowpass');tone(90,.45,'sine',.16,28)},
 bigboom:()=>{noise(1.1,.35,420,'lowpass');tone(70,.8,'sine',.2,20)},
 ready:()=>[523,659,784,1046].forEach((f,i)=>tone(f,.09,'square',.035,0,i*.07)),
 unit:()=>[660,880].forEach((f,i)=>tone(f,.07,'triangle',.05,0,i*.08)),
 rank:()=>[784,988,1318].forEach((f,i)=>tone(f,.1,'square',.03,0,i*.06)),
 err:()=>tone(150,.18,'square',.05),
 click:()=>tone(1400,.025,'square',.025),
 tick:()=>tone(2400,.012,'square',.008),
 cash:()=>tone(1800,.04,'triangle',.02),
 sell:()=>{[1200,1600,2000].forEach((f,i)=>tone(f,.05,'triangle',.03,0,i*.05));noise(.3,.08,400,'lowpass')},
 fix:()=>{tone(1100,.03,'square',.02);tone(800,.03,'square',.02,0,.05)},
 alarm:()=>[0,1,2].forEach(i=>tone(700,.12,'sawtooth',.04,500,i*.18)),
 place:()=>{noise(.25,.15,300,'lowpass');tone(200,.2,'square',.04,90)}
};
function sfx(n){if(!AU.c||CFG.sfx<=0)return;const now=performance.now();if(AU.last[n]&&now-AU.last[n]<70)return;AU.last[n]=now;try{SFX[n]()}catch(e){}}
const MUS={on:false,step:0,next:0,timer:null,g:null};
const ROOTS=[55,55,43.65,49];
function musicOn(){const c=actx();if(!c)return;if(!MUS.g){MUS.g=c.createGain();MUS.g.connect(AU.m);applyVol()}
 MUS.on=true;MUS.next=c.currentTime+.1;MUS.step=0;if(!MUS.timer)MUS.timer=setInterval(sched,50)}
function musicOff(){MUS.on=false}
function sched(){const c=AU.c;if(!MUS.on||!c)return;while(MUS.next<c.currentTime+.25){playStep(MUS.step,MUS.next-c.currentTime);MUS.next+=.125;MUS.step=(MUS.step+1)%128}}
function playStep(s,w){const b=s%16,bar=((s/16)|0)%4,part=s>=64,r=ROOTS[bar],g=MUS.g;
 if(b%4===0||b===10||b===11&&bar===3)tone(160,.22,'sine',.55,38,w,g);
 if(b===4||b===12)noise(.16,.28,1900,'bandpass',w,g);
 if(b%2===1)noise(.03,.07,7500,'highpass',w,g);
 if([0,2,3,6,8,10,11,14].includes(b))tone(r*(b===6||b===14?2:1),.11,'sawtooth',.13,0,w,g);
 if(b===0&&bar%2===0)[4,4.76,5.99].forEach(m=>tone(r*m,.35,'square',.018,0,w,g));
 if(part&&[0,3,6,8,12,14].includes(b))tone(r*[8,9.5,8,12,10.7,9.5][[0,3,6,8,12,14].indexOf(b)],.1,'square',.02,0,w,g);
 if(bar===3&&b>=12)tone(r*8*(b%2?1.5:1.33),.08,'square',.02,0,w,g)}
/* ---------- sprites ---------- */
function mk(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f((X,Y,W,H,col)=>{x.fillStyle=col;x.fillRect(X,Y,W,H)},x);return c}
const disc=(p,cx,cy,r,col)=>{for(let y=-r;y<=r;y++){const w=Math.floor(Math.sqrt(r*r-y*y+r*.6));p(cx-w,cy+y,w*2+1,1,col)}};
function rot(src,a){const w=src.width,h=src.height,sd=src.getContext('2d').getImageData(0,0,w,h).data;
 return mk(w,h,(p,x)=>{const id=x.createImageData(w,h),d=id.data,c=Math.cos(a),s=Math.sin(a),cx=w/2,cy=h/2;
  for(let y=0;y<h;y++)for(let X=0;X<w;X++){const dx=X+.5-cx,dy=y+.5-cy;const sx=Math.floor(c*dx+s*dy+cx),sy=Math.floor(-s*dx+c*dy+cy);
   if(sx<0||sy<0||sx>=w||sy>=h)continue;const si=(sy*w+sx)*4,di=(y*w+X)*4;d[di]=sd[si];d[di+1]=sd[si+1];d[di+2]=sd[si+2];d[di+3]=sd[si+3]}
  x.putImageData(id,0,0)})}
// 1px dark outline round a sprite: the classic readable 90s look
function outline(c,col){return mk(c.width,c.height,(p,x)=>{const o=mk(c.width,c.height,(q,y)=>{y.drawImage(c,0,0);y.globalCompositeOperation='source-in';y.fillStyle=col||'#0b0c08';y.fillRect(0,0,c.width,c.height)});
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])x.drawImage(o,dx,dy);x.drawImage(c,0,0)})}
const shadowOf=c=>mk(c.width,c.height,(p,x)=>{x.drawImage(c,0,0);x.globalCompositeOperation='source-in';x.fillStyle='rgba(0,0,0,.38)';x.fillRect(0,0,c.width,c.height)});
const tracks=(p,x,y,w,h)=>{p(x,y,w,h,'#262624');for(let i=x+1;i<x+w;i+=3)p(i,y,1,h,'#4a4a45');p(x,y,w,1,'#3a3a36')};
const soldier=(p,t,body)=>{p(12,11,6,10,t.d);p(13,12,4,8,body||t.m);p(14,13,4,6,'#4d5a2c');p(15,14,2,2,'#6c7a3e');p(13,12,1,8,t.l)};
const UDRAW={
 rifle:(p,t)=>{soldier(p,t);p(17,17,7,1,'#1b1b1b');p(17,16,2,2,t.d);p(23,17,1,1,'#777')},
 rocket:(p,t)=>{soldier(p,t);p(10,11,14,3,'#4f5a33');p(10,12,14,1,'#6e7a48');p(24,11,1,3,'#d23');p(9,11,1,3,'#222')},
 flame:(p,t)=>{p(8,11,4,4,'#a8461a');p(8,16,4,4,'#a8461a');p(8,11,4,1,'#e07a3a');p(8,16,4,1,'#e07a3a');soldier(p,t);p(17,15,6,2,'#2a2a2a');p(23,15,1,2,'#ff9a2a');p(18,17,2,2,t.d)},
 grenadier:(p,t)=>{soldier(p,t);p(11,18,3,3,'#3b4a22');p(11,10,3,3,'#3b4a22');p(12,19,1,1,'#7a8a4a');p(17,12,4,2,t.d);p(21,11,3,3,'#2e3a1a');p(22,11,1,1,'#9ab05a')},
 sniper:(p,t)=>{p(11,10,8,12,'#33401f');p(12,11,6,10,'#4a5a2c');for(let i=0;i<6;i++)p(11+(i*5)%8,10+(i*7)%12,2,1,'#6a7a3a');p(13,13,3,3,t.m);p(15,14,2,2,'#6c7a3e');
  p(17,16,12,1,'#1b1b1b');p(20,15,4,1,'#555');p(28,16,1,1,'#888')},
 jeep:(p,t)=>{p(7,7,6,4,'#141414');p(20,7,6,4,'#141414');p(7,21,6,4,'#141414');p(20,21,6,4,'#141414');p(8,8,4,1,'#444');p(21,8,4,1,'#444');
  p(6,10,22,12,t.d);p(7,11,20,10,t.m);p(7,11,20,1,t.l);p(19,11,2,10,'#8fd0ff');p(21,12,6,8,t.d);p(22,13,4,6,t.m);
  p(9,13,7,6,'#4a4c48');p(11,15,9,2,'#2a2c2e');p(19,15,2,2,'#111')},
 tank:(p,t)=>{tracks(p,5,7,22,5);tracks(p,5,20,22,5);p(6,11,20,10,t.d);p(7,12,18,8,t.m);p(7,12,18,1,t.l);p(7,14,3,4,'#2e2e2e');p(8,15,1,2,'#555');
  p(12,12,9,8,t.d);p(13,13,7,6,t.m);p(14,14,2,2,t.l);p(21,15,9,2,'#33363a');p(29,14,2,4,'#1d1f21')},
 heavy:(p,t)=>{tracks(p,3,5,26,6);tracks(p,3,21,26,6);p(4,10,24,12,t.d);p(5,11,22,10,t.m);p(5,11,22,1,t.l);p(6,13,3,6,'#2e2e2e');p(24,11,2,10,t.d);
  p(10,10,11,12,t.d);p(11,11,9,10,t.m);p(12,12,3,3,t.l);p(21,12,10,2,'#33363a');p(21,18,10,2,'#33363a');p(30,11,2,4,'#1d1f21');p(30,17,2,4,'#1d1f21')},
 bike:(p,t)=>{p(6,14,5,4,'#141414');p(21,14,5,4,'#141414');p(7,15,3,2,'#555');p(22,15,3,2,'#555');p(10,15,12,2,'#3d3d3d');p(11,13,9,6,t.d);p(12,14,7,4,t.m);
  p(14,12,4,8,'#3b4423');p(15,14,3,3,'#5d6b33');p(16,10,7,2,'#666');p(16,20,7,2,'#666');p(23,10,1,2,'#d23');p(23,20,1,2,'#d23')},
 arty:(p,t)=>{tracks(p,4,8,20,4);tracks(p,4,20,20,4);p(5,12,18,8,t.d);p(6,13,16,6,t.m);p(6,13,16,1,t.l);p(8,13,9,6,'#55594f');p(9,14,7,4,'#6d7166');
  p(13,15,17,2,'#2f3236');p(14,14,4,4,'#3d4146');p(29,14,2,4,'#1d1f21');p(5,19,3,1,'#e2b630')},
 harv:(p,t)=>{tracks(p,4,6,24,5);tracks(p,4,21,24,5);p(5,10,22,12,'#a68a32');p(5,10,22,1,'#d4b850');p(6,11,13,10,'#5c5d5a');p(7,12,11,8,'#3c3d3a');
  for(let i=0;i<5;i++)p(8+i*2,13+(i%2)*3,2,2,'#2b7fa8');p(20,11,7,10,t.d);p(21,12,5,8,t.m);p(24,13,2,6,'#a7dcff');p(5,20,22,2,t.d)}
};
const pad=(p,W,H)=>{p(0,0,W,H,'#4b4e4f');p(1,1,W-2,H-2,'#666a6b');for(let i=0;i<W*H/60;i++)p((i*37)%W,(i*91)%H,1,1,i%2?'#5c6061':'#727677');p(0,H-2,W,2,'#393b3c');p(W-2,0,2,H,'#393b3c');p(0,0,W,1,'#7e8283');p(0,0,1,H,'#7e8283')};
const hazard=(p,x,y,w,h)=>{for(let i=0;i<w;i+=4){p(x+i,y,2,h,'#e2b630');p(x+i+2,y,2,h,'#1c1c1c')}};
const BDRAW={
 cc:(p,t,W,H)=>{pad(p,W,H);p(5,6,62,52,'#2b2e31');p(6,5,60,49,'#868b90');p(6,5,60,2,'#b5babf');p(64,5,2,49,'#5b6065');
  p(10,9,30,22,t.d);p(11,10,28,20,t.m);p(11,10,28,2,t.l);p(23,13,4,14,t.l);p(18,18,14,4,t.l);
  p(45,9,18,18,'#575c61');disc(p,54,18,7,'#c9ced3');disc(p,54,18,4,'#8d9297');p(53,17,3,3,'#2a2d30');
  for(let i=0;i<6;i++){p(9+i*9,36,7,6,'#2e3236');p(10+i*9,37,5,4,'#8fd0ff');p(10+i*9,37,2,1,'#d6f0ff')}
  p(26,45,20,9,'#25282b');for(let y=46;y<54;y+=2)p(27,y,18,1,'#33373b');hazard(p,24,56,24,3);p(65,28,2,24,'#3a3d40')},
 power:(p,t,W,H)=>{pad(p,W,H);p(3,33,42,11,'#5d6166');p(3,34,42,6,t.m);p(3,34,42,1,t.l);p(20,35,3,4,'#ffe14a');p(22,37,3,4,'#ffe14a');
  [[15,17],[33,24]].forEach(([x,y])=>{disc(p,x+1,y+2,10,'#2b2e31');disc(p,x,y,10,'#a2a8ad');disc(p,x,y,8,'#80868b');disc(p,x,y,5,'#3a3f43');disc(p,x,y,3,'#1e2124')});hazard(p,4,44,40,2)},
 refinery:(p,t,W,H)=>{pad(p,W,H);[[13,13],[33,13]].forEach(([x,y])=>{disc(p,x+1,y+2,10,'#2b2e31');disc(p,x,y,10,t.d);disc(p,x,y,8,'#b6babe');disc(p,x,y,5,'#8f9498');for(let i=0;i<4;i++)p(x-3+i*2,y-1+(i%2)*2,2,2,'#53d6ff')});
  p(48,3,21,30,'#2b2e31');p(47,2,21,29,'#7d8287');p(49,4,17,10,t.m);p(49,4,17,1,t.l);p(51,17,4,4,'#8fd0ff');p(58,17,4,4,'#8fd0ff');
  p(20,25,30,4,'#3a3a38');for(let i=21;i<50;i+=3)p(i,26,1,2,'#666');p(24,32,24,15,'#33363a');hazard(p,24,32,24,2);hazard(p,24,45,24,2);p(33,36,6,6,'#e2b630')},
 barracks:(p,t,W,H)=>{pad(p,W,H);p(4,7,40,30,'#3a4024');p(5,6,38,29,'#69734a');for(let y=9;y<33;y+=5)p(5,y,38,1,'#59623e');p(5,6,38,1,'#8c9766');
  p(38,1,1,18,'#1c1c1c');p(39,2,8,6,t.m);p(39,2,8,1,t.l);p(18,27,12,11,'#24271b');p(19,28,10,1,'#3a3f2b');
  p(9,14,8,2,'#1b1d14');p(31,14,6,2,'#1b1d14');for(let i=0;i<11;i++){p(2+i*4,40,4,5,i%2?'#a69a6b':'#b8ab78');p(2+i*4,44,4,1,'#7b714d')}},
 factory:(p,t,W,H)=>{pad(p,W,H);p(4,5,64,52,'#2b2e31');p(3,3,64,52,'#787d82');p(3,3,64,1,'#a8adb2');
  for(let i=0;i<4;i++){p(5+i*16,6,14,17,'#596065');p(5+i*16,6,14,5,'#9ec4de');p(5+i*16,6,14,1,'#d7ecfa')}
  p(3,25,64,5,t.m);p(3,25,64,1,t.l);p(19,34,34,25,'#2f3337');for(let y=36;y<59;y+=3)p(20,y,32,1,'#454a4f');hazard(p,17,60,38,3);p(59,0,7,14,'#4a4e52');p(60,0,5,2,'#2a2c2e')},
 tech:(p,t,W,H)=>{pad(p,W,H);p(4,10,40,32,'#2b2e31');p(3,8,40,32,'#8a8f94');p(3,8,40,1,'#c0c5ca');p(41,8,2,32,'#5b6065');
  disc(p,16,20,9,'#2b2e31');disc(p,15,19,9,'#cfd4d9');disc(p,15,19,6,'#a7adb2');disc(p,15,19,2,t.m);p(15,6,1,13,'#3a3d40');
  p(26,12,14,10,t.d);p(27,13,12,8,t.m);p(27,13,12,1,t.l);for(let i=0;i<3;i++)p(28+i*4,24,3,3,'#8fd0ff');
  p(6,32,34,6,'#35393d');for(let i=0;i<8;i++)p(7+i*4,33,2,4,i%2?'#7dff8a':'#2b5a33');p(38,1,2,9,'#3a3d40');p(36,1,6,2,'#6a6f74')},
 gtower:(p,t,W,H)=>{pad(p,W,H);p(2,2,20,20,'#3e4245');p(3,3,18,18,'#6a6f6a');p(3,3,18,1,'#9aa09a');for(let i=0;i<4;i++)p(4+i*5,19,3,2,'#2a2c2a')},
 turret:(p,t,W,H)=>{pad(p,W,H);p(3,5,18,14,'#4a4e52');p(5,3,14,18,'#4a4e52');p(5,5,14,14,'#7f8489');p(6,6,12,1,'#a5aaae')}
};
const LIGHTS={cc:[[54,17],[65,27]],power:[[42,36]],refinery:[[66,3]],barracks:[[46,10]],factory:[[62,1]],tech:[[39,1],[8,33]],turret:[],gtower:[]};
const SMOKE={power:[[15,17],[33,24]],factory:[[62,1]]};
const HEADS={
 turret:t=>mk(24,24,p=>{disc(p,12,12,5,t.d);disc(p,12,12,4,t.m);p(10,10,3,2,t.l);p(16,11,8,2,'#2c2f32');p(23,10,1,4,'#1a1c1e')}),
 gtower:t=>mk(24,24,p=>{p(8,8,8,8,t.d);p(9,9,6,6,t.m);p(9,9,6,1,t.l);p(16,10,7,1,'#222');p(16,13,7,1,'#222');p(22,9,1,6,'#111')})};
// dithered fireball frames (ordered Bayer dither between palette steps)
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const FIREPAL=['#ffffff','#fff2a8','#ffc83a','#ff8a1e','#d2461a','#7a2410','#3b3632','#24211e'];
function boomFrames(R){const F=[];for(let f=0;f<10;f++){const k=f/9;F.push(mk(R*2,R*2,p=>{
 for(let y=0;y<R*2;y++)for(let x=0;x<R*2;x++){const dx=x+.5-R,dy=(y+.5-R)*1.15,d=Math.sqrt(dx*dx+dy*dy)/R;
  const rad=.35+k*.65;if(d>rad)continue;const wob=((x*13+y*7+f*5)%9)/30;
  let heat=(1-d/rad)*(1.25-k*1.1)+wob-k*.25;const th=BAYER[(y&3)*4+(x&3)]/16;
  let idx=Math.floor((1-heat)*7+th);if(k>.55&&d<rad*.8)idx=Math.max(idx,6);if(idx<0)idx=0;if(idx>7)continue;
  p(x,y,1,1,FIREPAL[idx])}}))}return F}
// pixel cursors drawn once and used as CSS cursors
const CUR={};
function buildCursors(){const S=2,mkc=(rows,pal,hx,hy)=>{const h=rows.length,w=rows[0].length;const c=mk(w*S,h*S,p=>{rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(pal[ch])p(x*S,y*S,S,S,pal[ch])}))});
  return `url(${c.toDataURL()}) ${hx*S} ${hy*S}, auto`};
 const K='#000';
 CUR.arrow=mkc(['k.........','kk........','kgk.......','kggk......','kgggk.....','kggggk....','kgggggk...','kggggggk..','kgggkkkk..','kggk......','kgk.......','kk........'],{k:K,g:'#9cff7a'},0,0);
 CUR.sel=mkc(['kkk...kkk','kgg...ggk','kg.....gk','.........','....w....','.........','kg.....gk','kgg...ggk','kkk...kkk'],{k:K,g:'#9cff7a',w:'#fff'},4,4);
 CUR.atk=mkc(['....k....','...krk...','...krk...','.kk...kk.','krr.w.rrk','.kk...kk.','...krk...','...krk...','....k....'],{k:K,r:'#ff4a3a',w:'#fff'},4,4);
 CUR.move=mkc(['...kkk...','...kgk...','.k.kgk.k.','kgk...kgk','kgg.w.ggk','kgk...kgk','.k.kgk.k.','...kgk...','...kkk...'],{k:K,g:'#9cff7a',w:'#fff'},4,4);
 CUR.sell=mkc(['...kk...','.kkyykk.','kyykkyyk','kyykk...','.kyyyyk.','...kkyyk','kyykkyyk','.kkyykk.','...kk...'],{k:K,y:'#ffd34a'},4,4);
 CUR.repair=mkc(['.kk......','kwwk.....','kw.wk....','.kwwwk...','..kwwwk..','...kwwwk.','....kwwwk','.....kwwk','......kk.'],{k:K,w:'#c9d6e0'},1,1);
 CUR.no=mkc(['..kkkkk..','.krrrrrk.','krrk..rrk','krkr...rk','kr.kr..rk','kr..kr.rk','krr..krrk','.krrrrrk.','..kkkkk..'],{k:K,r:'#ff4a3a'},4,4);
 CUR.pan=mkc(['....k....','...kwk...','..kwwwk..','.kk.w.kk.','kwwwwwwwk','.kk.w.kk.','..kwwwk..','...kwk...','....k....'],{k:K,w:'#fff'},4,4);
}
function buildSprites(){
 SPR={u:TEAM.map(()=>({})),b:TEAM.map(()=>({})),head:TEAM.map(()=>({})),boom:[6,11,18,28].map(r=>({r,f:boomFrames(r)}))};
 TEAM.forEach((t,ti)=>{
  for(const k in UDRAW){const base=mk(32,32,p=>UDRAW[k](p,t));const arr=[],sh=[];
   for(let i=0;i<16;i++){const r=rot(base,i*Math.PI/8);sh.push(shadowOf(r));arr.push(CFG.outline?outline(r):r)}SPR.u[ti][k]={a:arr,s:sh,base}}
  for(const k in BDRAW){const d=B[k];SPR.b[ti][k]=mk(d.w*TS,d.h*TS,p=>BDRAW[k](p,t,d.w*TS,d.h*TS))}
  for(const k in HEADS){const hb=HEADS[k](t);SPR.head[ti][k]=[];for(let i=0;i<16;i++){const r=rot(hb,i*Math.PI/8);SPR.head[ti][k].push(CFG.outline?outline(r):r)}}
 });
}
/* ---------- terrain ---------- */
const THEMES={
 grass:{base:'#4a6a2b',sp:['#56783a','#41602a','#5f8440','#3d5a26'],tuft:'#6c9446',fl:['#d9d36a','#c9c0d8'],water:'#1c4a73',wl:'#2f6b9c',wh:'#5d96c2',foam:'#a9d4f0',shore:'#9a8656',shoreL:'#b7a46c',
  rk:{top:'#8a857a',mid:'#6b675f',dk:'#46433d',face:'#36332e',hi:'#a8a294'},shadow:'rgba(10,20,5,.5)'},
 desert:{base:'#b48d55',sp:['#c09a60','#a6804a','#caa86c','#9c7846'],tuft:'#7d7a3a',fl:['#e0c890','#8f5c34'],water:'#1f6577',wl:'#2f8293',wh:'#6cc0c8',foam:'#d6f2ee',shore:'#d4bc84',shoreL:'#e8d4a0',
  rk:{top:'#b26c3c',mid:'#91542f',dk:'#5f3520',face:'#4a2717',hi:'#d48d56'},shadow:'rgba(60,30,10,.45)'},
 snow:{base:'#d3dbe4',sp:['#c3ccd8','#e4eaf1','#b7c1ce','#cdd6e1'],tuft:'#8f9aa8',fl:['#ffffff','#9fb0c4'],water:'#2b5d88',wl:'#3d77a6',wh:'#a8d0ee',foam:'#eef8ff',shore:'#a9bccf',shoreL:'#c4d4e2',
  rk:{top:'#7c828c',mid:'#626872',dk:'#41464e',face:'#2f333a',hi:'#a3aab5'},shadow:'rgba(40,60,90,.35)'},
 autumn:{base:'#6b6a2f',sp:['#7a7436','#5d5b28','#8a6c31','#6f5527'],tuft:'#a3722c',fl:['#c4542c','#e2a446'],water:'#244e66',wl:'#356c86',wh:'#7aaac2',foam:'#c4e0ea',shore:'#9a7e4e',shoreL:'#b89a64',
  rk:{top:'#857b6c',mid:'#695f52',dk:'#463e35',face:'#352e27',hi:'#a59a88'},shadow:'rgba(30,20,5,.5)'}
};
const hexRGB=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
function buildTerrain(){
 TH=THEMES[(MAPS[game.map]||{}).th]||THEMES.grass;
 const R=SIM.mulberry(game.seed+7),rr=n=>R()%n,ter=game.ter;
 const T=(x,y)=>x<0||y<0||x>=MW||y>=MH?(ter[Math.max(0,Math.min(MH-1,y))*MW+Math.max(0,Math.min(MW-1,x))]):ter[y*MW+x];
 const dith=(p,X,Y,w,h,col,ph)=>{for(let y=0;y<h;y++)for(let x=(y+(ph||0))&1;x<w;x+=2)p(X+x,Y+y,1,1,col)};
 shoreFx=[];
 terrainCv=mk(MW*TS,MH*TS,p=>{
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const X=x*TS,Y=y*TS,v=ter[y*MW+x];
   p(X,Y,TS,TS,TH.base);for(let k=0;k<16;k++)p(X+rr(24),Y+rr(24),1+rr(2),1,TH.sp[rr(4)]);
   if(rr(9)===0){const a=X+rr(18),b=Y+rr(18);p(a,b,1,3,TH.tuft);p(a+2,b+1,1,2,TH.tuft)}
   if(rr(40)===0)p(X+rr(20),Y+rr(20),2,2,TH.fl[rr(2)]);
   if(v===1){p(X,Y,TS,TS,TH.water);dith(p,X,Y,TS,TS,TH.wl,(x+y)&1);for(let k=0;k<3;k++)p(X+rr(17),Y+rr(22),4+rr(4),1,TH.wh);
    for(const [dx,dy,e] of [[0,-1,'n'],[0,1,'s'],[-1,0,'w'],[1,0,'e']])if(T(x+dx,y+dy)!==1)shoreFx.push([x,y,e])}
   if(v===0){const s=TH.shore,f=TH.shoreL;
    if(T(x,y-1)===1){p(X,Y,TS,3,s);p(X,Y,TS,1,f)} if(T(x,y+1)===1){p(X,Y+TS-3,TS,3,s);p(X,Y+TS-1,TS,1,f)}
    if(T(x-1,y)===1){p(X,Y,3,TS,s);p(X,Y,1,TS,f)} if(T(x+1,y)===1){p(X+TS-3,Y,3,TS,s);p(X+TS-1,Y,1,TS,f)}
    // cast shadow from rock to the north-west (light from top-left)
    if(T(x-1,y)===2)dith(p,X,Y,6,TS,TH.shadow,0);
    if(T(x,y-1)===2)dith(p,X,Y,TS,5,TH.shadow,1)}
  }
  // rocks as raised plateaus with lit tops and dark cliff faces
  const rk=TH.rk;
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(ter[y*MW+x]!==2)continue;const X=x*TS,Y=y*TS;
   const n=T(x,y-1)===2,s=T(x,y+1)===2,w=T(x-1,y)===2,e=T(x+1,y)===2;
   const top=s?TS:TS-9;
   p(X,Y,TS,top,rk.top);for(let k=0;k<10;k++)p(X+rr(22),Y+rr(Math.max(1,top-2)),2+rr(3),1,rk.mid);for(let k=0;k<5;k++)p(X+rr(22),Y+rr(Math.max(1,top-2)),1,1,rk.hi);
   if(!s){p(X,Y+top,TS,TS-top,rk.face);for(let i=1;i<TS;i+=3+((x+i)%2))p(X+i,Y+top+1,1,TS-top-2,rk.dk);p(X,Y+top,TS,1,rk.hi);p(X,Y+TS-1,TS,1,'#1a1814')}
   if(!n){p(X,Y,TS,2,rk.hi)}
   if(!w){p(X,Y,2,top,rk.hi)}
   if(!e){p(X+TS-3,Y,3,top,rk.dk);if(!s)p(X+TS-3,Y+top,3,TS-top,'#1a1814')}
   if(!n&&!w)p(X,Y,3,3,rk.top);
  }
 });
 const cols={0:hexRGB(TH.base),1:hexRGB(TH.water),2:hexRGB(TH.rk.mid)};
 miniBase=mctx.createImageData(MW*3,MH*3);
 for(let y=0;y<MH*3;y++)for(let x=0;x<MW*3;x++){const c=cols[ter[((y/3)|0)*MW+((x/3)|0)]],i=(y*MW*3+x)*4,dd=((x+y)&1)?0:8;miniBase.data[i]=c[0]+dd;miniBase.data[i+1]=c[1]+dd;miniBase.data[i+2]=c[2]+dd;miniBase.data[i+3]=255}
}
/* ---------- sidebar ---------- */
const SB=['power','refinery','barracks','factory','tech','gtower','turret'];
let sideTab='b';
function unitList(){const f=game.players[ME].fac;return Object.keys(UD).filter(k=>!UD[k].fac||UD[k].fac===f)}
function iconFor(k,isB){const c=mk(64,40,(p,x)=>{x.imageSmoothingEnabled=false;
  const g=x.createLinearGradient(0,0,0,40);g.addColorStop(0,'#1d2a1a');g.addColorStop(1,'#0b100a');x.fillStyle=g;x.fillRect(0,0,64,40);
  x.fillStyle='rgba(125,255,138,.06)';for(let y=0;y<40;y+=2)x.fillRect(0,y,64,1);
  if(isB){const s=SPR.b[ME][k],sc=Math.min(56/s.width,34/s.height);x.drawImage(s,(64-s.width*sc)/2,(40-s.height*sc)/2,s.width*sc,s.height*sc);
   if(SPR.head[ME][k]){const h=SPR.head[ME][k][14];x.drawImage(h,(64-24*sc)/2,(40-24*sc)/2,24*sc,24*sc)}}
  else{const s=SPR.u[ME][k].a[14],sc=UD[k].cat==='inf'?2.2:1.6;x.drawImage(s,32-16*sc,20-16*sc,32*sc,32*sc)}});return c}
function buildSide(){
 const mkBtn=(k,isB)=>{const d=isB?B[k]:UD[k];const b=document.createElement('button');b.className='it';b.dataset.k=k;b.dataset.b=isB?1:0;
  b.dataset.tab=isB?'b':d.cat==='inf'?'i':'v';
  b.title=`${d.n} · $${d.cost} · ${d.d}${d.req&&d.req!=='cc'?' · ต้องมี '+B[d.req].n:''}`;b.appendChild(iconFor(k,isB));
  const n=document.createElement('span');n.className='nm';n.textContent=d.n;const c=document.createElement('span');c.className='co';c.textContent='$'+d.cost;
  const pg=document.createElement('i');pg.className='pg';const bd=document.createElement('b');bd.className='bd';
  b.append(n,c,pg,bd);b.addEventListener('click',e=>{e.preventDefault();actx();sideClick(k,isB,false)});
  b.addEventListener('contextmenu',e=>{e.preventDefault();sideClick(k,isB,true)});return b};
 const g=$('#grid');g.textContent='';
 SB.forEach(k=>g.appendChild(mkBtn(k,true)));unitList().forEach(k=>g.appendChild(mkBtn(k,false)));
 setTab(sideTab);
}
function setTab(t){sideTab=t;for(const b of document.querySelectorAll('#grid .it'))b.hidden=b.dataset.tab!==t;
 for(const b of document.querySelectorAll('.stabs button'))b.classList.toggle('on',b.dataset.tab===t)}
function issue(c){if(!game||game.over||game.players[ME].lost)return;if(NET.on){nsend({t:'cmd',c});return}c.p=ME;game.queue(c)}
function sideClick(k,isB,right){
 const p=game.players[ME];
 if(isB){
  if(right){if(p.build&&p.build.kind===k){issue({t:'cancel'});sfx('click');say('ยกเลิกการสร้าง')}return}
  if(p.build){if(p.build.kind===k&&p.build.ready){mode={t:'place',k};sfx('click')}else sfx('err');return}
  if(!game.hasReq(ME,B[k].req)){sfx('err');say('ต้องมี '+B[B[k].req].n+' ก่อน');return}
  if(p.cr<B[k].cost){sfx('err');say('เงินไม่พอ');return}
  issue({t:'build',kind:k});sfx('click');
 }else{const d=UD[k];
  if(right){issue({t:'untrain',cat:d.cat});sfx('click');return}
  if(!game.hasReq(ME,d.req)){sfx('err');say('ต้องมี '+B[d.req].n+' ก่อน');return}
  if(p.cr<d.cost){sfx('err');say('เงินไม่พอ');return}
  issue({t:'train',kind:k});sfx('click');
 }
}
function updSide(){
 const p=game.players[ME];
 const mx=Math.max(p.pwIn,p.pwOut,1);
 $('#pwIn').style.width=(p.pwIn/mx*100)+'%';$('#pwOut').style.width=(p.pwOut/mx*100)+'%';
 $('#pwt').textContent=`${p.pwOut}/${p.pwIn}`;$('#pw').title=`ใช้ไฟ ${p.pwOut} จากที่ผลิต ${p.pwIn}`;$('#pw').classList.toggle('low',p.low);
 const tabState={b:0,i:0,v:0};
 for(const b of document.querySelectorAll('#grid .it')){const k=b.dataset.k,isB=b.dataset.b==='1',d=isB?B[k]:UD[k];
  const lock=!game.hasReq(ME,d.req);let prog=0,ready=false,busy=false,cnt=0;
  if(isB){if(p.build){if(p.build.kind===k){prog=p.build.prog/(p.build.total*2);ready=!!p.build.ready}else busy=true}}
  else{const q=p.q[d.cat];cnt=q.filter(x=>x===k).length;if(q[0]===k)prog=p.pp[d.cat]/(UD[k].bt*2)}
  if(ready)tabState[b.dataset.tab]=2;else if((prog>0||cnt)&&!tabState[b.dataset.tab])tabState[b.dataset.tab]=1;
  b.classList.toggle('lock',lock);b.classList.toggle('busy',busy&&!lock);b.classList.toggle('ready',ready);
  b.classList.toggle('poor',!lock&&!busy&&!ready&&prog===0&&p.cr<d.cost);
  b.style.setProperty('--p',(prog*100).toFixed(1)+'%');b.querySelector('.bd').textContent=ready?'พร้อมวาง':cnt>1?'×'+cnt:cnt===1&&prog===0?'รอ':'';
 }
 for(const b of document.querySelectorAll('.stabs button')){const s=tabState[b.dataset.tab];b.classList.toggle('rdy',s===2&&b.dataset.tab!==sideTab);b.classList.toggle('act',s===1)}
 $('#tRep').classList.toggle('on',!!(mode&&mode.t==='repair'));$('#tSell').classList.toggle('on',!!(mode&&mode.t==='sell'));
 // info
 const es=sel.map(id=>game.byId.get(id)).filter(e=>e&&!e.dead);
 const inf=$('#info');let h='';
 if(!es.length)h='';
 else if(es.length===1){const e=es[0],d=e.isB?B[e.kind]:UD[e.kind];
  h=`<div class="nm2">${d.n}${e.owner!==ME?' <em>ศัตรู</em>':''}${e.rank?` <span class="rk">${'★'.repeat(e.rank)}</span>`:''}</div><div class="hp"><i style="width:${Math.max(0,e.hp/e.mhp*100)}%"></i></div><div class="sm">HP ${e.hp}/${e.mhp}`;
  if(e.kind==='harv')h+=` · แร่ ${e.load}/${CAP}`;
  if(e.isB&&d.pw)h+=` · ไฟ ${d.pw>0?'+':''}${d.pw}`;
  if(d.wp)h+=` · ดาเมจ ${d.wp.dmg} ระยะ ${d.wp.rng}${d.wp.spl?' · ระเบิดเป็นวง':''}`;
  if(!e.isB&&e.kills)h+=` · สังหาร ${e.kills}`;
  if(e.isB&&e.rep)h+=`<br><span class="rp">กำลังซ่อม…</span>`;
  if(e.isB&&d.prod&&e.owner===ME)h+=`<br>คลิกขวาบนแผนที่เพื่อตั้งจุดรวมพล`;
  h+='</div>';}
 else{const c={};es.forEach(e=>c[e.kind]=(c[e.kind]||0)+1);h=`<div class="nm2">เลือก ${es.length} ยูนิต</div><div class="sm">${Object.keys(c).map(k=>`${(UD[k]||B[k]).n} ×${c[k]}`).join('<br>')}</div>`}
 if(inf._h!==h){inf.innerHTML=h;inf._h=h}
}
function tickCredits(){if(!game)return;const v=game.players[ME].cr;if(crShown===v)return;
 const d=v-crShown,st=Math.max(1,Math.ceil(Math.abs(d)/8));crShown+=Math.sign(d)*Math.min(Math.abs(d),st);
 $('#cr').textContent=String(Math.round(crShown)).padStart(5,'0');if(frameN%3===0)sfx('tick')}
/* ---------- messages ---------- */
function say(t){const now=performance.now(),m=msgs.find(x=>x.t===t);if(m){m.at=now;return}msgs.push({t,at:now});if(msgs.length>4)msgs.shift()}

/* ---------- start / end ---------- */
function startGame(){
 actx();NET.on=false;ME=0;NAMES=null;
 const seed=parseInt($('#seed').value,10);setup.seed=isFinite(seed)?seed>>>0:12345;
 const other=setup.fac==='union'?'league':'union';
 const f=[setup.fac,other,setup.fac,other].slice(0,setup.np);
 game=new Game({seed:setup.seed,map:setup.map,factions:f,bots:f.slice(1).map((_,i)=>({p:i+1,diff:setup.diff}))});
 initView();
 say('แผนที่: '+MAPS[game.map].n);
 say(setup.np>2?'ทุกคนสู้กันเอง 4 ฝ่าย: ฝ่ายสุดท้ายที่เหลืออาคารคือผู้ชนะ':'ภารกิจ: สร้างโรงไฟฟ้า → โรงแยกแร่ → กองทัพ แล้วทำลายฐานศัตรู');
}
function initView(){
 buildTerrain();buildSide();endShown=false;
 sel=[];groups={};mode=null;effects=[];decals=[];msgs=[];markers=[];born.clear();prevLow=false;lastAlert=null;
 crShown=game.players[ME].cr;$('#cr').textContent=String(crShown).padStart(5,'0');
 zoom=zoomT=1;zoomAnchor=null;cam.vx=cam.vy=0;cam.glide=null;
 resize();const cc=game.ents.find(e=>e.owner===ME&&e.kind==='cc');centerOn(cc.x,cc.y);
 $('#start').hidden=true;$('#end').hidden=true;$('#desync').hidden=true;running=true;paused=false;acc=0;lastT=performance.now();
 $('#bPause').disabled=NET.on;
 if(CFG.musOn&&!MUS.on)musicOn();
}
function endGame(){
 endShown=true;if(game.over)running=NET.on?running:false;if(NET.on)nsend({t:'over'});
 const win=game.over&&game.winner===ME;const p=game.players[ME];
 const others=game.players.filter(x=>x.i!==ME);const e={stats:{mined:others.reduce((a,x)=>a+x.stats.mined,0)}};
 const left=game.players.filter(x=>!x.lost).length;
 $('#endT').textContent=win?'ชัยชนะ':'พ่ายแพ้'+(game.np>2&&!win?` · อันดับ ${left+1}/${game.np}`:'');$('#end').classList.toggle('win',win);
 $('#bWatch').hidden=game.over;
 const mm=Math.floor(game.tick/TPS/60),ss=Math.floor(game.tick/TPS)%60;
 $('#endS').innerHTML=[['เวลา',`${mm}:${String(ss).padStart(2,'0')}`],['แผนที่',MAPS[game.map].n],['ทำลายศัตรู',p.stats.kills],['สูญเสีย',p.stats.lost],['เก็บแร่ได้','$'+p.stats.mined.toLocaleString('en-US')],['ผลิตยูนิต',p.stats.made],[game.np>2?'แร่ที่ศัตรูทุกฝ่ายเก็บ':'แร่ที่ศัตรูเก็บ','$'+e.stats.mined.toLocaleString('en-US')]]
  .map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('');
 $('#vres').textContent='';$('#end').hidden=false;sfx(win?'ready':'alarm');
}
function verifyReplay(){
 const g0=game,res=$('#vres');res.textContent='กำลังจำลองซ้ำ… 0%';$('#bVer').disabled=true;
 const g=new Game(Object.assign({},g0.o,{headless:true}));
 for(const [t,c] of g0.log){let a=g.cq.get(t);if(!a)g.cq.set(t,a=[]);a.push(JSON.parse(JSON.stringify(c)))}
 const end=g0.tick;
 const chunk=()=>{const t0=performance.now();while(g.tick<end&&performance.now()-t0<25)g.step();
  if(g.tick<end){res.textContent=`กำลังจำลองซ้ำ… ${Math.floor(g.tick/end*100)}%`;setTimeout(chunk,0);return}
  let bad=-1;for(let i=0;i<g0.hashes.length;i++)if(g.hashes[i]!==g0.hashes[i]){bad=i;break}
  $('#bVer').disabled=false;
  res.textContent=bad<0?`ผลตรงกันทุกจุด: ${g0.hashes.length} hash ตลอด ${end.toLocaleString('en-US')} tick (${g0.log.length} คำสั่ง) · hash สุดท้าย ${(g0.hashes[g0.hashes.length-1]||0).toString(16)}`
   :`พบ desync ที่ tick ${(bad+1)*30}`};
 setTimeout(chunk,30);
}
/* ---------- camera / coords ---------- */
function resize(){const r=cv.getBoundingClientRect(),px=CFG.pix||1;cv.width=Math.max(100,Math.floor(r.width/px));cv.height=Math.max(100,Math.floor(r.height/px));overlay=null;clampCam()}
function viewW(){return cv.width/zoom}function viewH(){return cv.height/zoom}
function clampCam(){const ox=cam.x,oy=cam.y;cam.x=Math.max(0,Math.min(MW*TS-viewW(),cam.x));cam.y=Math.max(0,Math.min(MH*TS-viewH(),cam.y));
 if(viewW()>MW*TS)cam.x=(MW*TS-viewW())/2;if(viewH()>MH*TS)cam.y=(MH*TS-viewH())/2;if(cam.x!==ox)cam.vx=0;if(cam.y!==oy)cam.vy=0}
function centerOn(x,y){cam.x=x*TS/U-viewW()/2;cam.y=y*TS/U-viewH()/2;cam.glide=null;clampCam()}
// smooth glide to a world point (used by H, alerts and group double-tap)
function glideTo(x,y){if(!CFG.smooth){centerOn(x,y);return}cam.glide={sx:cam.x,sy:cam.y,tx:x*TS/U-viewW()/2,ty:y*TS/U-viewH()/2,t0:performance.now(),d:320}}
const toW=(sx,sy)=>({x:(cam.x+sx/zoom)*U/TS,y:(cam.y+sy/zoom)*U/TS});
const evXY=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
let ALPHA=0;
const rpos=e=>e.isB?{x:e.x*TS/U,y:e.y*TS/U}:{x:(e.px+(e.x-e.px)*ALPHA)*TS/U,y:(e.py+(e.y-e.py)*ALPHA)*TS/U};
function seen(e){const p=game.players[ME];if(e.owner===ME||p.lost)return true;const t=Math.floor(e.y/U)*MW+Math.floor(e.x/U);return e.isB?p.exp[t]:p.vis[t]}
function pick(sx,sy){const w={x:cam.x+sx/zoom,y:cam.y+sy/zoom};let best=null;
 for(let i=game.ents.length-1;i>=0;i--){const e=game.ents[i];if(e.dead||!seen(e))continue;
  if(!e.isB){const r=rpos(e),rad=e.rad*TS/U+4;if(Math.abs(r.x-w.x)<rad&&Math.abs(r.y-w.y)<rad)return e}
  else if(!best&&w.x>=e.tx*TS&&w.x<(e.tx+e.w)*TS&&w.y>=e.ty*TS&&w.y<(e.ty+e.h)*TS)best=e}
 return best}
function zoomStep(dir,sx,sy){let i=ZOOMS.findIndex(z=>Math.abs(z-zoomT)<.01);if(i<0)i=1;i=Math.max(0,Math.min(ZOOMS.length-1,i+dir));setZoom(ZOOMS[i],sx,sy)}
function setZoom(z,sx,sy){const w=toW(sx,sy);zoomT=z;zoomAnchor={sx,sy,wx:w.x*TS/U,wy:w.y*TS/U};if(!CFG.zsmooth)applyZoom(z);cam.glide=null}
function applyZoom(z){zoom=z;if(zoomAnchor){cam.x=zoomAnchor.wx-zoomAnchor.sx/zoom;cam.y=zoomAnchor.wy-zoomAnchor.sy/zoom}clampCam();if(Math.abs(zoom-zoomT)<.001)zoomAnchor=null}
function updCamera(dt,now){
 const s=dt/1000;
 // zoom easing
 if(zoom!==zoomT){const nz=CFG.zsmooth?zoom+(zoomT-zoom)*(1-Math.exp(-s*14)):zoomT;applyZoom(Math.abs(nz-zoomT)<.004?zoomT:nz)}
 // keyboard + edge input
 let mx=0,my=0;const K=CFG.keys;
 if(held.ArrowLeft||held[K.camL])mx-=1;if(held.ArrowRight||held[K.camR])mx+=1;if(held.ArrowUp||held[K.camU])my-=1;if(held.ArrowDown||held[K.camD])my+=1;
 if(CFG.edge&&mouse.in&&!mouse.down&&!mouse.touch&&!mouse.pan&&!mouse.rd&&document.hasFocus()){const E=18/(CFG.pix||1),W=cv.width,H=cv.height;
  const f=d=>d<E?.35+.65*(1-d/E):0;mx-=f(mouse.x);mx+=f(W-1-mouse.x);my-=f(mouse.y);my+=f(H-1-mouse.y)}
 const fast=held.ShiftLeft||held.ShiftRight?1.9:1;
 const sp=950*CFG.scroll*fast/zoom;
 const tvx=mx*sp,tvy=my*sp;
 if(mx||my)cam.glide=null;
 if(cam.glide){const g=cam.glide,k=Math.min(1,(now-g.t0)/g.d),e=1-Math.pow(1-k,3);cam.x=g.sx+(g.tx-g.sx)*e;cam.y=g.sy+(g.ty-g.sy)*e;clampCam();if(k>=1)cam.glide=null;return}
 if(mouse.pan||mouse.rd&&mouse.rd.moved)return;
 if(CFG.smooth){const a=1-Math.exp(-s*(mx||my?9:6));cam.vx+=(tvx-cam.vx)*a;cam.vy+=(tvy-cam.vy)*a;if(Math.abs(cam.vx)<2&&!mx)cam.vx=0;if(Math.abs(cam.vy)<2&&!my)cam.vy=0}
 else{cam.vx=tvx;cam.vy=tvy}
 if(cam.vx||cam.vy){cam.x+=cam.vx*s;cam.y+=cam.vy*s;clampCam()}
}

/* ---------- commands ---------- */
function ownSel(){return sel.map(id=>game.byId.get(id)).filter(e=>e&&!e.dead&&e.owner===ME)}
function commandAt(sx,sy,am){
 const own=ownSel();if(!own.length)return;
 const w=toW(sx,sy),t=pick(sx,sy);
 if(own.length===1&&own[0].isB){if(B[own[0].kind].prod){issue({t:'rally',bid:own[0].id,x:w.x,y:w.y});mark(w,'#ffd34a');sfx('click')}return}
 const us=own.filter(e=>!e.isB);if(!us.length)return;
 if(t&&t.owner!==ME){const arm=us.filter(e=>UD[e.kind].wp);if(arm.length){issue({t:'attack',ids:arm.map(e=>e.id),tid:t.id});mark(w,'#ff4a3a');sfx('atk')}return}
 const tile=Math.floor(w.y/U)*MW+Math.floor(w.x/U);const hv=us.filter(e=>e.kind==='harv');
 if(hv.length&&!am&&(game.ore[tile]>0||(t&&t.kind==='refinery'&&t.owner===ME))){
  issue({t:'harv',ids:us.map(e=>e.id),tile,ref:t&&t.kind==='refinery'?t.id:0,x:w.x,y:w.y});mark(w,'#53d6ff');sfx('ack');return}
 issue({t:'move',ids:us.map(e=>e.id),x:w.x,y:w.y,am:!!am});mark(w,am?'#ff8a3a':'#6dff7a');sfx(am?'atk':'ack');
}
function mark(w,c){markers.push({x:w.x*TS/U,y:w.y*TS/U,c,at:performance.now()})}
function placeAt(sx,sy){const k=mode.k,d=B[k],w=toW(sx,sy);const tx=Math.round(w.x/U-d.w/2),ty=Math.round(w.y/U-d.h/2);
 if(game.canPlace(ME,k,tx,ty)){issue({t:'place',x:tx,y:ty});mode=null;sfx('place')}else{sfx('err');say('วางตรงนี้ไม่ได้')}}
function bldAction(sx,sy){const h=pick(sx,sy);
 if(!h||!h.isB||h.owner!==ME){sfx('err');return}
 if(mode.t==='repair'){if(h.hp>=h.mhp&&!h.rep){say('อาคารนี้ไม่เสียหาย');sfx('err');return}issue({t:'repair',bid:h.id});sfx('fix');say(h.rep?'หยุดซ่อม '+B[h.kind].n:'เริ่มซ่อม '+B[h.kind].n)}
 else{if(h.kind==='cc'){say('ขายศูนย์บัญชาการไม่ได้');sfx('err');return}issue({t:'sell',bid:h.id});sfx('sell')}}
function toggleMode(t){mode=mode&&mode.t===t?null:{t};sfx('click');if(mode)say(t==='repair'?'โหมดซ่อม: คลิกอาคารของคุณ (คลิกขวาเพื่อออก)':'โหมดขาย: คลิกอาคารเพื่อขายคืนครึ่งราคา (คลิกขวาเพื่อออก)')}

/* ---------- input ---------- */
let overlay=null;
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{if(!running)return;actx();cv.setPointerCapture(e.pointerId);
 const [x,y]=evXY(e);mouse.x=x;mouse.y=y;cam.glide=null;
 if(e.pointerType==='touch'){mouse.touch={x,y,cx:cam.x,cy:cam.y,moved:false};return}
 if(e.button===2){if(mode){mode=null;return}
  if(CFG.rdrag){mouse.rd={x,y,cx:cam.x,cy:cam.y,moved:false,hist:[[x,y,performance.now()]]};return}
  commandAt(x,y,false);return}
 if(e.button===1){e.preventDefault();mouse.pan={x,y,cx:cam.x,cy:cam.y,hist:[[x,y,performance.now()]]};return}
 if(e.button!==0)return;
 if(mode&&mode.t==='place'){placeAt(x,y);return}
 if(mode&&mode.t==='amove'){commandAt(x,y,true);mode=null;return}
 if(mode&&(mode.t==='repair'||mode.t==='sell')){bldAction(x,y);return}
 mouse.down=true;mouse.sx=x;mouse.sy=y;mouse.drag=false});
function panTo(p){cam.x=p.cx-(mouse.x-p.x)/zoom;cam.y=p.cy-(mouse.y-p.y)/zoom;clampCam();const now=performance.now();p.hist.push([mouse.x,mouse.y,now]);while(p.hist.length>2&&now-p.hist[0][2]>90)p.hist.shift()}
function fling(p){if(!CFG.smooth||!p.hist||p.hist.length<2)return;const a=p.hist[0],b=p.hist[p.hist.length-1],dt=(b[2]-a[2])/1000;if(dt<=0.005||performance.now()-b[2]>60)return;
 const cap=1400/zoom,f=v=>Math.max(-cap,Math.min(cap,v*.6));cam.vx=f(-(b[0]-a[0])/dt/zoom);cam.vy=f(-(b[1]-a[1])/dt/zoom)}
cv.addEventListener('pointermove',e=>{const [x,y]=evXY(e);mouse.x=x;mouse.y=y;mouse.in=true;
 if(mouse.touch){const t=mouse.touch,dx=mouse.x-t.x,dy=mouse.y-t.y;if(Math.abs(dx)+Math.abs(dy)>8)t.moved=true;if(t.moved){cam.x=t.cx-dx/zoom;cam.y=t.cy-dy/zoom;clampCam()}return}
 if(mouse.pan){panTo(mouse.pan);return}
 if(mouse.rd){const r=mouse.rd;if(!r.moved&&Math.abs(mouse.x-r.x)+Math.abs(mouse.y-r.y)>7/(CFG.pix||1)){r.moved=true;r.x=mouse.x;r.y=mouse.y;r.cx=cam.x;r.cy=cam.y}if(r.moved)panTo(r);return}
 if(mouse.down&&Math.abs(mouse.x-mouse.sx)+Math.abs(mouse.y-mouse.sy)>5)mouse.drag=true});
cv.addEventListener('pointerleave',()=>{mouse.in=false});
cv.addEventListener('pointerup',e=>{
 if(mouse.touch){const t=mouse.touch;mouse.touch=null;if(t.moved)return;
  if(mode&&mode.t==='place'){placeAt(t.x,t.y);return}
  if(mode&&(mode.t==='repair'||mode.t==='sell')){bldAction(t.x,t.y);return}
  const h=pick(t.x,t.y);if(h&&h.owner===ME){sel=[h.id];sfx('sel')}else if(ownSel().length)commandAt(t.x,t.y,false);else sel=h?[h.id]:[];return}
 if(mouse.pan&&e.button===1){fling(mouse.pan);mouse.pan=null;return}
 if(mouse.rd&&e.button===2){const r=mouse.rd;mouse.rd=null;if(r.moved)fling(r);else commandAt(r.x,r.y,false);return}
 if(!mouse.down||e.button!==0)return;mouse.down=false;
 if(mouse.drag){const x0=Math.min(mouse.sx,mouse.x),x1=Math.max(mouse.sx,mouse.x),y0=Math.min(mouse.sy,mouse.y),y1=Math.max(mouse.sy,mouse.y);
  const ids=[];for(const u of game.ents){if(u.isB||u.dead||u.owner!==ME)continue;const r=rpos(u);const sx=(r.x-cam.x)*zoom,sy=(r.y-cam.y)*zoom;if(sx>=x0&&sx<=x1&&sy>=y0&&sy<=y1)ids.push(u.id)}
  if(ids.length){sel=e.shiftKey?[...new Set([...sel,...ids])]:ids;sfx('sel')}else if(!e.shiftKey)sel=[];mouse.drag=false;return}
 const h=pick(mouse.x,mouse.y);
 if(h){if(e.shiftKey&&h.owner===ME&&!h.isB){sel=sel.includes(h.id)?sel.filter(i=>i!==h.id):[...sel,h.id]}else sel=[h.id];if(h.owner===ME)sfx('sel')}
 else if(!e.shiftKey)sel=[]});
cv.addEventListener('pointercancel',()=>{mouse.pan=null;mouse.rd=null;mouse.down=false;mouse.touch=null});
cv.addEventListener('dblclick',e=>{if(!running)return;const h=pick(mouse.x,mouse.y);if(!h||h.owner!==ME||h.isB)return;
 sel=game.ents.filter(u=>!u.dead&&u.owner===ME&&u.kind===h.kind&&(()=>{const r=rpos(u);return r.x>=cam.x&&r.x<=cam.x+viewW()&&r.y>=cam.y&&r.y<=cam.y+viewH()})()).map(u=>u.id)});
let wheelAcc=0;
cv.addEventListener('wheel',e=>{e.preventDefault();if(!running)return;wheelAcc+=e.deltaY;if(Math.abs(wheelAcc)<40&&e.deltaMode===0)return;const d=wheelAcc<0?1:-1;wheelAcc=0;zoomStep(d,mouse.x,mouse.y)},{passive:false});
function doAction(a,e){
 switch(a){
 case 'amove':if(ownSel().some(u=>!u.isB&&UD[u.kind].wp))mode={t:'amove'};return true;
 case 'stop':{const u=ownSel().filter(u=>!u.isB);if(u.length){issue({t:'stop',ids:u.map(e=>e.id)});sfx('ack')}return true}
 case 'army':{const ids=game.ents.filter(u=>!u.dead&&!u.isB&&u.owner===ME&&u.kind!=='harv').map(u=>u.id);if(ids.length){sel=ids;sfx('sel');say('เลือกกองทัพทั้งหมด '+ids.length+' ยูนิต')}return true}
 case 'home':{const c=game.ents.find(e=>e.owner===ME&&e.kind==='cc')||game.ents.find(e=>e.owner===ME&&e.isB);if(c)glideTo(c.x,c.y);return true}
 case 'alert':if(lastAlert)glideTo(lastAlert.x,lastAlert.y);else say('ยังไม่มีจุดที่ถูกโจมตี');return true;
 case 'repair':case 'sell':toggleMode(a);return true;
 case 'zin':zoomStep(1,cv.width/2,cv.height/2);return true;
 case 'zout':zoomStep(-1,cv.width/2,cv.height/2);return true;
 case 'pause':togglePause();return true;
 case 'mute':CFG.musOn=!CFG.musOn;saveCfg();actx();CFG.musOn?musicOn():musicOff();say(CFG.musOn?'เปิดเพลง':'ปิดเพลง');syncCfgUI();return true;
 case 'menu':openCfg();return true;
 case 'dbg':CFG.dbg=!CFG.dbg;saveCfg();syncCfgUI();return true;
 }
 return false;
}
window.addEventListener('keydown',e=>{
 if(rebinding){e.preventDefault();finishRebind(e.code);return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(!$('#cfg').hidden){if(e.code==='Escape'||e.code===CFG.keys.menu){e.preventDefault();closeCfg()}return}
 const code=e.code;
 if(paused&&code===CFG.keys.pause){togglePause();return}
 if(!running)return;held[code]=true;
 if(/^Digit[1-9]$/.test(code)){const d=+code[5];if(e.ctrlKey||e.metaKey){e.preventDefault();groups[d]=ownSel().filter(u=>!u.isB).map(u=>u.id);say('ตั้งกลุ่ม '+d);return}
  const g=(groups[d]||[]).filter(id=>{const u=game.byId.get(id);return u&&!u.dead});if(!g.length)return;sel=g;sfx('sel');
  const now=performance.now();if(lastDigit.d===d&&now-lastDigit.t<350){const u=game.byId.get(g[0]);glideTo(u.x,u.y)}lastDigit={d,t:now};return}
 if(code==='Escape'){if(mode)mode=null;else if(sel.length)sel=[];else openCfg();return}
 const a=actOf(code);
 if(a&&!/^cam/.test(a)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(a==='alert'||a==='menu'||a==='dbg')e.preventDefault();doAction(a,e);return}
 if(/^Arrow/.test(code)||code==='Space')e.preventDefault();
});
window.addEventListener('keyup',e=>{held[e.code]=false});
window.addEventListener('blur',()=>{for(const k in held)held[k]=false});
function togglePause(){if(NET.on||(!running&&!paused))return;paused=!paused;running=!paused;$('#pause').hidden=!paused;lastT=performance.now()}
// minimap
let miniDrag=false;
mini.addEventListener('contextmenu',e=>e.preventDefault());
const miniW=e=>{const r=mini.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*MW*U,y:(e.clientY-r.top)/r.height*MH*U}};
mini.addEventListener('pointerdown',e=>{if(!game)return;const w=miniW(e);
 if(e.button===2){const us=ownSel().filter(u=>!u.isB);if(us.length){issue({t:'move',ids:us.map(u=>u.id),x:w.x,y:w.y,am:false});mark(w,'#6dff7a');sfx('ack')}return}
 miniDrag=true;mini.setPointerCapture(e.pointerId);centerOn(w.x,w.y);cam.vx=cam.vy=0});
mini.addEventListener('pointermove',e=>{if(miniDrag){const w=miniW(e);centerOn(w.x,w.y)}});
mini.addEventListener('pointerup',()=>{miniDrag=false});
window.addEventListener('resize',()=>{if(game)resize()});
/* ---------- sim events → effects ---------- */
function visPx(x,y){const P=game.players[ME];if(P.lost)return 1;const t=Math.floor(y/U)*MW+Math.floor(x/U);return P.vis[t]}
function onScreen(x,y){const px=x*TS/U,py=y*TS/U;return px>cam.x-60&&px<cam.x+viewW()+60&&py>cam.y-60&&py<cam.y+viewH()+60}
const lowFx=()=>CFG.fx==='low';
function handleEvents(){
 const now=performance.now();
 for(const ev of game.events){
  switch(ev.k){
  case 'shot':{if(!visPx(ev.x,ev.y)&&!visPx(ev.tx,ev.ty))break;const x0=ev.x*TS/U,y0=ev.y*TS/U,x1=ev.tx*TS/U,y1=ev.ty*TS/U;
   const a=Math.atan2(y1-y0,x1-x0),fx=x0+Math.cos(a)*10,fy=y0+Math.sin(a)*10;const os=onScreen(ev.x,ev.y)||onScreen(ev.tx,ev.ty);
   switch(ev.w){
   case 'bullet':effects.push({k:'tracer',x0:fx,y0:fy,x1,y1,at:now,d:80},{k:'flash',x:fx,y:fy,at:now,d:60,s:2},{k:'spark',x:x1,y:y1,at:now+40,d:120});if(os)sfx('bullet');break;
   case 'rocket':effects.push({k:'proj',x0:fx,y0:fy,x1,y1,at:now,d:320,r:1});if(os)sfx('rocket');break;
   case 'flame':effects.push({k:'flame',x0:fx,y0:fy,x1,y1,at:now,d:300});decals.push({x:x1,y:y1,s:4,t:'scorch'});if(os)sfx('flame');break;
   case 'grenade':effects.push({k:'lob',x0:fx,y0:fy,x1,y1,at:now,d:480,h:22,s:7,c:'#2e3a1a'});if(os)sfx('grenade');break;
   case 'snipe':effects.push({k:'snipe',x0:fx,y0:fy,x1,y1,at:now,d:160},{k:'flash',x:fx,y:fy,at:now,d:50,s:2});if(os)sfx('snipe');break;
   case 'shell':effects.push({k:'flash',x:fx,y:fy,at:now,d:100,s:5},{k:'lob',x0:fx,y0:fy,x1,y1,at:now,d:900,h:60,s:12,c:'#1d1f21',big:1});if(os)sfx('shell');break;
   default:effects.push({k:'flash',x:fx,y:fy,at:now,d:80,s:4},{k:'proj',x0:fx,y0:fy,x1,y1,at:now,d:140,r:0});if(os)sfx('cannon');
   }
   break}
  case 'die':{const x=ev.x*TS/U,y=ev.y*TS/U;const big=ev.b;const inf=!big&&UD[ev.kind].cat==='inf';
   if(ev.o!==ME&&!visPx(ev.x,ev.y))break;
   if(inf){effects.push({k:'puff',x,y,at:now,d:500});decals.push({x,y,s:3,t:'blood'})}
   else{effects.push({k:'boom',x,y,at:now,d:big?1100:700,s:big?ev.w*12:12});if(big&&!lowFx())for(let i=0;i<ev.w*2;i++)effects.push({k:'boom',x:x+(Math.random()-.5)*ev.w*20,y:y+(Math.random()-.5)*ev.w*20,at:now+i*120,d:700,s:9});
    if(!lowFx())for(let i=0;i<(big?8:4);i++){const a=Math.random()*6.28,v=.03+Math.random()*.05;effects.push({k:'debris',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.03,at:now,d:600+Math.random()*400})}
    decals.push({x,y,s:big?ev.w*10:9,r:Math.random()*9});if(onScreen(ev.x,ev.y)){sfx(big?'bigboom':'boom');kick(big?7:3)}}
   if(decals.length>200)decals.splice(0,decals.length-200);
   if(ev.o===ME&&!inf&&ev.b)say(B[ev.kind].n+' ถูกทำลาย');
   break}
  case 'sold':{const x=ev.x*TS/U,y=ev.y*TS/U;for(let i=0;i<ev.w*3;i++)effects.push({k:'puff',x:x+(Math.random()-.5)*ev.w*TS,y:y+(Math.random()-.5)*ev.w*TS,at:now+i*40,d:600});
   if(ev.o===ME){say('ขายอาคารได้ $'+ev.v);sfx('cash')}break}
  case 'rank':if(ev.o===ME){sfx('rank');const u=game.byId.get(ev.id);if(u){effects.push({k:'stars',x:u.x*TS/U,y:u.y*TS/U,at:now,d:900});say((UD[u.kind]||{}).n+' เลื่อนยศ '+'★'.repeat(ev.r))}}break;
  case 'ready':if(ev.o===ME){sfx('ready');say('สร้างเสร็จ เลือกแล้ววางบนแผนที่')}break;
  case 'unit':if(ev.o===ME)sfx('unit');break;
  case 'placed':born.set(ev.id,now);break;
  case 'cash':if(ev.o===ME)sfx('cash');break;
  case 'over':break;
  }
 }
 game.events.length=0;
 const p=game.players[ME];
 if(!endShown&&(game.over||p.lost))endGame();
 if(p.low&&!prevLow){say('ไฟฟ้าไม่พอ: ผลิตช้าลงและป้อมปืนดับ');sfx('err')}prevLow=p.low;
 if(game.tick-p.hitAt<3&&p.hitB){lastAlert={x:p.hitX,y:p.hitY};if(now-lastAtkMsg>12000){lastAtkMsg=now;say('ฐานกำลังถูกโจมตี! (กด '+keyName(CFG.keys.alert)+' เพื่อไปดู)');sfx('alarm')}}
}
function kick(n){if(CFG.shake)shake=Math.min(10,shake+n)}
/* ---------- render ---------- */
const DIRN=16;
const dirOf=(fx,fy)=>((Math.round(Math.atan2(fy,fx)/(Math.PI*2/DIRN))%DIRN)+DIRN)%DIRN;
function drawOre(x0,y0,x1,y1,now){const p=game.players[ME];
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*MW+x,a=game.ore[i];if(a<=0||!p.exp[i])continue;const X=x*TS,Y=y*TS;const n=Math.min(5,Math.ceil(a/140));
  for(let k=0;k<n;k++){const h=(i*2654435761+k*40503)>>>0;const cx=X+3+(h%17),cy=Y+3+((h>>>8)%16),s=2+(h>>>16)%3;
   ctx.fillStyle='#0f4d6e';ctx.fillRect(cx-1,cy+s,s*2+2,2);ctx.fillStyle='#2aa6dc';ctx.fillRect(cx,cy,s*2,s*2+1);ctx.fillStyle='#7fe6ff';ctx.fillRect(cx,cy,s,s);ctx.fillStyle='#0a3a55';ctx.fillRect(cx+s*2-1,cy+1,1,s*2);
   if(((now/600+h%7)|0)%7===0){ctx.fillStyle='#e8fbff';ctx.fillRect(cx+1,cy,1,1)}}}}
// segmented 90s health bar
function hpBar(x,y,w,f){const n=Math.max(3,Math.floor((w+1)/3)),on=Math.max(1,Math.ceil(n*f));ctx.fillStyle='#000';ctx.fillRect(x-1,y-1,n*3+1,4);
 const c=f>.6?'#4fe05a':f>.3?'#f2d23a':'#f0412c';for(let i=0;i<n;i++){ctx.fillStyle=i<on?c:'#2a2a2a';ctx.fillRect(x+i*3,y,2,2)}}
function brackets(x,y,w,h,c){ctx.fillStyle=c;const l=Math.max(3,Math.min(6,w/4|0));
 ctx.fillRect(x,y,l,1);ctx.fillRect(x,y,1,l);ctx.fillRect(x+w-l,y,l,1);ctx.fillRect(x+w-1,y,1,l);ctx.fillRect(x,y+h-1,l,1);ctx.fillRect(x,y+h-l,1,l);ctx.fillRect(x+w-l,y+h-1,l,1);ctx.fillRect(x+w-1,y+h-l,1,l)}
function chevrons(x,y,r){for(let i=0;i<r;i++){const yy=y-i*3;ctx.fillStyle='#000';ctx.fillRect(x-3,yy,7,3);ctx.fillStyle=r>1?'#ffd34a':'#e9ecdf';ctx.fillRect(x-2,yy+1,2,1);ctx.fillRect(x+1,yy+1,2,1);ctx.fillRect(x,yy,1,1)}}
function wrench(x,y){ctx.fillStyle='#000';ctx.fillRect(x-4,y-4,9,9);ctx.fillStyle='#ffd34a';ctx.fillRect(x-3,y-3,7,7);ctx.fillStyle='#000';ctx.fillRect(x-2,y-2,2,2);ctx.fillRect(x,y,1,1);ctx.fillRect(x+1,y+1,2,2)}
function showHp(e,selOn){return selOn||CFG.hp==='all'||(CFG.hp==='dmg'&&e.hp<e.mhp)}
function render(now){
 const W=cv.width,H=cv.height;ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 if(!game)return;
 let shx=0,shy=0;if(shake>.2){shx=Math.round((Math.random()-.5)*shake);shy=Math.round((Math.random()-.5)*shake);shake*=.86}else shake=0;
 const cx=Math.round(cam.x*zoom)/zoom,cy=Math.round(cam.y*zoom)/zoom;
 ctx.setTransform(zoom,0,0,zoom,-cx*zoom+shx,-cy*zoom+shy);
 const vx0=Math.max(0,Math.floor(cx/TS)),vy0=Math.max(0,Math.floor(cy/TS)),vx1=Math.min(MW,Math.ceil((cx+viewW())/TS)+1),vy1=Math.min(MH,Math.ceil((cy+viewH())/TS)+1);
 const sx=vx0*TS,sy=vy0*TS,sw=(vx1-vx0)*TS,sh=(vy1-vy0)*TS;ctx.drawImage(terrainCv,sx,sy,sw,sh,sx,sy,sw,sh);
 const P=game.players[ME];
 // water shimmer + shoreline foam
 const ph=(now/450)|0;
 for(let y=vy0;y<vy1;y++)for(let x=vx0;x<vx1;x++){const i=y*MW+x;if(game.ter[i]!==1)continue;const h=(i*7919+ph*131)%97;if(h<12){ctx.fillStyle=TH.wh;ctx.fillRect(x*TS+(h*5)%20,y*TS+(h*3)%22,3,1)}}
 ctx.fillStyle=TH.foam;const fp=(now/380)|0;
 for(const [x,y,e] of shoreFx){if(x<vx0||x>=vx1||y<vy0||y>=vy1)continue;const X=x*TS,Y=y*TS,o=((x*3+y*5+fp)%4);
  for(let k=o;k<TS;k+=4){if(e==='n')ctx.fillRect(X+k,Y+((k+fp)&1),2,1);else if(e==='s')ctx.fillRect(X+k,Y+TS-1-((k+fp)&1),2,1);else if(e==='w')ctx.fillRect(X+((k+fp)&1),Y+k,1,2);else ctx.fillRect(X+TS-1-((k+fp)&1),Y+k,1,2)}}
 for(const d of decals){if(d.t==='scorch'){ctx.fillStyle='rgba(20,12,6,.3)';ctx.fillRect(d.x-d.s,d.y-d.s/2,d.s*2,d.s)}
  else if(d.t==='blood'){ctx.fillStyle='rgba(90,20,10,.45)';ctx.fillRect(d.x-2,d.y-1,4,2);ctx.fillRect(d.x-1,d.y-2,2,4)}
  else{ctx.fillStyle='rgba(20,16,10,.45)';ctx.fillRect(d.x-d.s,d.y-d.s*.6,d.s*2,d.s*1.2);ctx.fillStyle='rgba(20,16,10,.35)';ctx.fillRect(d.x-d.s*.6,d.y-d.s,d.s*1.2,d.s*2)}}
 drawOre(vx0,vy0,vx1,vy1,now);
 const selSet=new Set(sel);
 // buildings
 for(const e of game.ents){if(!e.isB||e.dead||!seen(e))continue;const X=e.tx*TS,Y=e.ty*TS,w=e.w*TS,h=e.h*TS;if(X>cx+viewW()||Y>cy+viewH()||X+w<cx||Y+h<cy)continue;
  const spr=SPR.b[e.owner][e.kind];const bt=born.get(e.id);
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(X+w,Y+4,4,h-2);ctx.fillRect(X+4,Y+h,w,3);
  if(bt&&now-bt<700){const f=(now-bt)/700,hh=Math.ceil(h*f);ctx.drawImage(spr,0,h-hh,w,hh,X,Y+h-hh,w,hh);ctx.fillStyle='rgba(255,220,120,.25)';ctx.fillRect(X,Y+h-hh,w,2)}
  else ctx.drawImage(spr,X,Y);
  const low=game.players[e.owner].low;
  if(SPR.head[e.owner][e.kind]){const d=dirOf(e.fx,e.fy);ctx.globalAlpha=low?.55:1;ctx.drawImage(SPR.head[e.owner][e.kind][d],X,Y);ctx.globalAlpha=1}
  if(!low||e.kind==='cc')for(const [lx,ly] of LIGHTS[e.kind]){if(((now/500+e.id)|0)%2){ctx.fillStyle=e.owner===ME?'#7dff8a':'#ff5a4a';ctx.fillRect(X+lx,Y+ly,2,2)}}
  if(!lowFx()){
   if(SMOKE[e.kind]&&!low&&Math.random()<.06)for(const [sx2,sy2] of SMOKE[e.kind])effects.push({k:'smoke',x:X+sx2,y:Y+sy2,at:now,d:1600,vx:.004,vy:-.012,g:1});
   if(e.hp<e.mhp*.5&&Math.random()<.08)effects.push({k:'smoke',x:X+Math.random()*w,y:Y+Math.random()*h*.6,at:now,d:1400,vx:.003,vy:-.01,g:0,fire:e.hp<e.mhp*.25})}
  if(e.rep&&((now/300)|0)%2){wrench(X+w/2,Y+h/2);if(Math.random()<.1)effects.push({k:'spark',x:X+Math.random()*w,y:Y+Math.random()*h,at:now,d:150})}
  if(selSet.has(e.id)){brackets(X-1,Y-1,w+2,h+2,e.owner===ME?'#fff':'#ff7a6a');hpBar(X+2,Y-5,w-4,e.hp/e.mhp);
   if(e.rally&&e.owner===ME){const rx=e.rally[0]*TS/U,ry=e.rally[1]*TS/U;ctx.strokeStyle='rgba(255,211,74,.7)';ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(e.x*TS/U,(e.ty+e.h)*TS);ctx.lineTo(rx,ry);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#ffd34a';ctx.fillRect(rx-1,ry-6,1,7);ctx.fillRect(rx,ry-6,4,3)}}
  else if(showHp(e,false))hpBar(X+2,Y-5,w-4,e.hp/e.mhp)}
 // units
 const vis=[];for(const e of game.ents){if(e.isB||e.dead||!seen(e))continue;const r=rpos(e);if(r.x<cx-20||r.y<cy-20||r.x>cx+viewW()+20||r.y>cy+viewH()+20)continue;vis.push([e,r])}
 vis.sort((a,b)=>(UD[a[0].kind].cat==='inf')-(UD[b[0].kind].cat==='inf')||a[1].y-b[1].y);
 for(const [e,r] of vis){const S=SPR.u[e.owner][e.kind];
  const ta=Math.atan2(e.fy,e.fx);if(e._ra===undefined)e._ra=ta;let da=ta-e._ra;while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;
  e._ra+=UD[e.kind].cat==='inf'?da:da*.25;const d=((Math.round(e._ra/(Math.PI*2/DIRN))%DIRN)+DIRN)%DIRN;
  const moving=e.x!==e.px||e.y!==e.py;const bob=UD[e.kind].cat==='inf'&&moving&&((now/120|0)%2)?1:0;
  const X=Math.round(r.x)-16,Y=Math.round(r.y)-16-bob;ctx.drawImage(S.s[d],X+2,Y+2+bob);ctx.drawImage(S.a[d],X,Y);
  if(moving&&UD[e.kind].cat==='veh'&&!lowFx()&&Math.random()<.12)effects.push({k:'dust',x:r.x-Math.cos(e._ra)*10,y:r.y-Math.sin(e._ra)*10,at:now,d:420,c:TH===THEMES.snow?'200,215,230':'150,130,90'});
  if(e.kind==='harv'&&e.hs==='mine'&&Math.random()<.3)effects.push({k:'dust',x:r.x+(Math.random()-.5)*12,y:r.y+(Math.random()-.5)*12,at:now,d:400,c:'120,220,255'});
  const rad=Math.round(e.rad*TS/U)+2;
  if(e.rank)chevrons(Math.round(r.x)+rad-1,Math.round(r.y)-rad+2,e.rank);
  if(selSet.has(e.id)){brackets(Math.round(r.x)-rad,Math.round(r.y)-rad,rad*2,rad*2,e.owner===ME?'#fff':'#ff7a6a');hpBar(Math.round(r.x)-rad,Math.round(r.y)-rad-5,rad*2,e.hp/e.mhp);
   if(e.kind==='harv'){ctx.fillStyle='#111';ctx.fillRect(Math.round(r.x)-rad-1,Math.round(r.y)+rad+1,rad*2+2,3);ctx.fillStyle='#53d6ff';ctx.fillRect(Math.round(r.x)-rad,Math.round(r.y)+rad+2,Math.round(rad*2*e.load/CAP),1)}}
  else if(showHp(e,false))hpBar(Math.round(r.x)-rad,Math.round(r.y)-rad-4,rad*2,e.hp/e.mhp)}
 drawFx(now);
 // fog
 for(let y=vy0;y<vy1;y++)for(let x=vx0;x<vx1;x++){const i=y*MW+x;if(!P.exp[i]){ctx.fillStyle='#000';ctx.fillRect(x*TS,y*TS,TS,TS)}else if(!P.vis[i]){ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(x*TS,y*TS,TS,TS)}}
 // shroud edge dither
 ctx.fillStyle='#000';
 for(let y=vy0;y<vy1;y++)for(let x=vx0;x<vx1;x++){const i=y*MW+x;if(!P.exp[i])continue;
  if(y>0&&!P.exp[i-MW])for(let k=0;k<TS;k+=2)ctx.fillRect(x*TS+k,y*TS,1,((k*7)%4)+1);
  if(y<MH-1&&!P.exp[i+MW])for(let k=1;k<TS;k+=2)ctx.fillRect(x*TS+k,y*TS+TS-((k*5)%4)-1,1,((k*5)%4)+1);
  if(x>0&&!P.exp[i-1])for(let k=0;k<TS;k+=2)ctx.fillRect(x*TS,y*TS+k,((k*3)%4)+1,1);
  if(x<MW-1&&!P.exp[i+1])for(let k=1;k<TS;k+=2)ctx.fillRect(x*TS+TS-((k*7)%4)-1,y*TS+k,((k*7)%4)+1,1)}
 // markers
 markers=markers.filter(m=>now-m.at<550);for(const m of markers){const f=(now-m.at)/550,s=Math.round(8*(1-f))+2;ctx.globalAlpha=1-f;ctx.fillStyle=m.c;
  ctx.fillRect(m.x-s,m.y,s*2,1);ctx.fillRect(m.x,m.y-s,1,s*2);ctx.fillRect(m.x-s,m.y-s,2,2);ctx.fillRect(m.x+s-1,m.y-s,2,2);ctx.fillRect(m.x-s,m.y+s-1,2,2);ctx.fillRect(m.x+s-1,m.y+s-1,2,2);ctx.globalAlpha=1}
 // placement ghost
 if(mode&&mode.t==='place'&&mouse.in){const d=B[mode.k],w=toW(mouse.x,mouse.y),tx=Math.round(w.x/U-d.w/2),ty=Math.round(w.y/U-d.h/2);const ok=game.canPlace(ME,mode.k,tx,ty);
  ctx.globalAlpha=.6;ctx.drawImage(SPR.b[ME][mode.k],tx*TS,ty*TS);ctx.globalAlpha=1;
  for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++){const i=(ty+y)*MW+tx+x;const bad=!ok||tx+x<0||ty+y<0||tx+x>=MW||ty+y>=MH||game.ter[i]||game.bmap[i]||game.ore[i]>0;ctx.fillStyle=bad?'rgba(255,60,40,.38)':'rgba(90,255,110,.3)';ctx.fillRect((tx+x)*TS,(ty+y)*TS,TS,TS)}
  if(mode.k==='refinery'){ctx.fillStyle='rgba(83,214,255,.35)';ctx.fillRect((tx+1)*TS,(ty+2)*TS,TS,TS)}
  if(d.wp){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc((tx+d.w/2)*TS,(ty+d.h/2)*TS,d.wp.rng*TS,0,6.283);ctx.stroke();ctx.setLineDash([])}}
 // screen space
 ctx.setTransform(1,0,0,1,0,0);
 if(mouse.drag){ctx.strokeStyle='#7dff8a';ctx.lineWidth=1;const x0=Math.min(mouse.sx,mouse.x)+.5,y0=Math.min(mouse.sy,mouse.y)+.5;ctx.strokeRect(x0,y0,Math.abs(mouse.x-mouse.sx),Math.abs(mouse.y-mouse.sy));ctx.fillStyle='rgba(125,255,138,.08)';ctx.fillRect(x0,y0,Math.abs(mouse.x-mouse.sx),Math.abs(mouse.y-mouse.sy))}
 ctx.font='600 14px "Chakra Petch",sans-serif';ctx.textAlign='center';
 msgs=msgs.filter(m=>now-m.at<4500);msgs.forEach((m,i)=>{const a=Math.min(1,(4500-(now-m.at))/600);ctx.globalAlpha=a;const y=26+i*22;const tw=ctx.measureText(m.t).width;
  ctx.fillStyle='rgba(6,10,5,.78)';ctx.fillRect(W/2-tw/2-10,y-15,tw+20,21);ctx.fillStyle='#2f4a24';ctx.fillRect(W/2-tw/2-10,y+5,tw+20,1);ctx.fillStyle='#b8ffb0';ctx.fillText(m.t,W/2,y);ctx.globalAlpha=1});
 ctx.textAlign='left';
 if(mode&&mode.t==='amove'){ctx.fillStyle='rgba(10,12,9,.72)';ctx.fillRect(8,H-58,240,22);ctx.fillStyle='#ff8a3a';ctx.fillText('โหมดเคลื่อนแบบโจมตี: คลิกซ้ายเลือกจุด',14,H-42)}
 if(NET.on&&NET.wait){ctx.font='700 20px "Chakra Petch",sans-serif';ctx.textAlign='center';ctx.fillStyle='rgba(10,12,9,.8)';ctx.fillRect(W/2-150,H/2-22,300,40);ctx.fillStyle='#ffd34a';ctx.fillText(NET.ws&&NET.ws.readyState===1?'รอข้อมูลจากเซิร์ฟเวอร์…':'กำลังต่อเซิร์ฟเวอร์ใหม่…',W/2,H/2+5);ctx.textAlign='left';ctx.font='12px ui-monospace,monospace'}
 if(game.np>2||NET.on){ctx.font='600 12px "Chakra Petch",sans-serif';game.players.forEach((q,i)=>{const y=12+i*17,nm=(NAMES?NAMES[i]:i===ME?'คุณ':'บอท')+(q.lost?' · แพ้แล้ว':'');ctx.fillStyle='rgba(10,12,9,.6)';ctx.fillRect(W-150,y-11,144,15);ctx.fillStyle=TEAM[i].m;ctx.fillRect(W-146,y-7,8,8);ctx.fillStyle=q.lost?'#777':'#e9ecdf';ctx.fillText(nm.slice(0,22),W-134,y)})}
 if(CFG.dbg){const mm=Math.floor(game.tick/TPS/60),ss=Math.floor(game.tick/TPS)%60;
  const t=`${mm}:${String(ss).padStart(2,'0')} · tick ${game.tick} · hash ${(game.hashes[game.hashes.length-1]||0).toString(16).padStart(8,'0')} · ซูม ${zoomT}×${NET.on?` · ping ${NET.ping}ms`:''}`;
  ctx.font='16px VT323,ui-monospace,monospace';ctx.fillStyle='rgba(10,12,9,.6)';ctx.fillRect(6,H-24,ctx.measureText(t).width+12,18);ctx.fillStyle='#8cff8a';ctx.fillText(t,12,H-10)}
 drawCRT(W,H);
 // cursor
 let cur=CUR.arrow;
 if(mouse.pan||mouse.rd&&mouse.rd.moved)cur=CUR.pan;
 else if(mode){if(mode.t==='amove')cur=CUR.atk;else if(mode.t==='place')cur=CUR.sel;else{const h=mouse.in&&pick(mouse.x,mouse.y);const ok=h&&h.isB&&h.owner===ME&&(mode.t==='repair'||h.kind!=='cc');cur=ok?CUR[mode.t]:CUR.no}}
 else if(mouse.in){const h=pick(mouse.x,mouse.y),has=ownSel().some(u=>!u.isB);if(h&&h.owner!==ME&&has)cur=CUR.atk;else if(h)cur=CUR.sel;else if(has)cur=CUR.move}
 if(cv.style.cursor!==cur)cv.style.cursor=cur;
}
// CRT: scanlines + vignette + faint phosphor mask, rebuilt when the canvas size changes
function drawCRT(W,H){if(!CFG.crt)return;
 if(!overlay||overlay.width!==W||overlay.height!==H||overlay._s!==CFG.scan){overlay=mk(W,H,(p,x)=>{
   const step=(CFG.pix||1)>1?1:2;x.fillStyle=`rgba(0,0,0,${CFG.scan})`;for(let y=0;y<H;y+=step*2)x.fillRect(0,y,W,step);
   const g=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');x.fillStyle=g;x.fillRect(0,0,W,H);
   x.fillStyle='rgba(120,255,140,.025)';x.fillRect(0,0,W,H)});overlay._s=CFG.scan}
 ctx.drawImage(overlay,0,0)}
function boomSpr(s){const b=SPR.boom;for(const x of b)if(x.r>=s)return x;return b[b.length-1]}
function drawFx(now){
 const keep=[];
 for(const f of effects){const t=now-f.at;if(t<0){keep.push(f);continue}if(t>f.d)continue;keep.push(f);const k=t/f.d;
  switch(f.k){
  case 'tracer':ctx.strokeStyle='rgba(255,236,150,'+(1-k)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(f.x0+(f.x1-f.x0)*k*.6,f.y0+(f.y1-f.y0)*k*.6);ctx.lineTo(f.x1,f.y1);ctx.stroke();break;
  case 'snipe':ctx.strokeStyle='rgba(230,250,255,'+(1-k)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(f.x0,f.y0);ctx.lineTo(f.x1,f.y1);ctx.stroke();break;
  case 'flash':ctx.fillStyle=k<.5?'#fff6c8':'#ffb43a';ctx.fillRect(f.x-f.s,f.y-f.s,f.s*2,f.s*2);break;
  case 'spark':ctx.fillStyle='#ffe27a';ctx.fillRect(f.x-1+k*3,f.y-1-k*3,1,1);ctx.fillRect(f.x+1-k*3,f.y-k*2,1,1);break;
  case 'flame':{for(let i=0;i<7;i++){const q=Math.min(1,k*1.6+i/9),x=f.x0+(f.x1-f.x0)*q+(Math.random()-.5)*4*q,y=f.y0+(f.y1-f.y0)*q+(Math.random()-.5)*4*q,s=1+q*4;
    ctx.fillStyle=q<.3?'#fff2a8':q<.65?'#ffb238':'#e0501c';ctx.globalAlpha=1-k*.6;ctx.fillRect(x-s/2,y-s/2,s,s)}ctx.globalAlpha=1;
   if(k>.6&&Math.random()<.3)keep.push({k:'smoke',x:f.x1,y:f.y1,at:now,d:600,vx:0,vy:-.01,g:0,s:2});break}
  case 'proj':{const x=f.x0+(f.x1-f.x0)*k,y=f.y0+(f.y1-f.y0)*k;
   if(f.r){ctx.fillStyle='#fff';ctx.fillRect(x-1,y-1,2,2);ctx.fillStyle='#ff9a3a';ctx.fillRect(x-2,y,1,1);if(!lowFx()&&Math.random()<.6)keep.push({k:'smoke',x,y,at:now,d:500,vx:0,vy:-.004,g:1,s:1})}
   else{ctx.fillStyle='#ffd77a';ctx.fillRect(x-1,y-1,3,3)}
   if(t+17>=f.d)keep.push({k:'boom',x:f.x1,y:f.y1,at:now,d:f.r?380:300,s:f.r?5:6});break}
  case 'lob':{const x=f.x0+(f.x1-f.x0)*k,y=f.y0+(f.y1-f.y0)*k,z=Math.sin(Math.PI*k)*f.h;
   ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(x-1,y,3,2);ctx.fillStyle=f.c;ctx.fillRect(x-1,y-z-1,3,3);ctx.fillStyle='#fff';ctx.fillRect(x,y-z-1,1,1);
   if(f.big&&!lowFx()&&Math.random()<.5)keep.push({k:'smoke',x,y:y-z,at:now,d:400,vx:0,vy:-.004,g:1,s:1});
   if(t+17>=f.d){keep.push({k:'boom',x:f.x1,y:f.y1,at:now,d:f.big?650:420,s:f.s});keep.push({k:'ring',x:f.x1,y:f.y1,at:now,d:300,s:f.s*1.6});decals.push({x:f.x1,y:f.y1,s:f.s*.7});
    if(f.big&&onScreen(f.x1*U/TS,f.y1*U/TS)){sfx('boom');kick(3)}}break}
  case 'ring':{ctx.globalAlpha=1-k;ctx.strokeStyle='#ffd77a';ctx.lineWidth=1;ctx.beginPath();ctx.arc(f.x,f.y,f.s*k+2,0,6.283);ctx.stroke();ctx.globalAlpha=1;break}
  case 'boom':{const bs=boomSpr(f.s),fr=bs.f[Math.min(bs.f.length-1,Math.floor(k*bs.f.length))],sc=f.s/bs.r;
   ctx.drawImage(fr,f.x-bs.r*sc,f.y-bs.r*sc*1.1,bs.r*2*sc,bs.r*2*sc);break}
  case 'debris':{const x=f.x+f.vx*t,y=f.y+f.vy*t+.00012*t*t;ctx.fillStyle=k<.3?'#ffb238':'#2a2622';ctx.fillRect(x,y,2,2);break}
  case 'stars':{ctx.fillStyle='#ffd34a';for(let i=0;i<5;i++){const a=i*1.256+k*2,r=6+k*10;ctx.fillRect(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r-k*8,2,2)}break}
  case 'puff':ctx.globalAlpha=1-k;ctx.fillStyle='#b8b39f';ctx.fillRect(f.x-3-k*4,f.y-3-k*4,6+k*8,6+k*8);ctx.globalAlpha=1;break;
  case 'smoke':{const s=(f.s||2)+k*6,x=f.x+f.vx*t,y=f.y+f.vy*t;ctx.globalAlpha=(1-k)*.55;
   if(f.fire&&k<.35){ctx.fillStyle='#ff8a2a';ctx.fillRect(x-2,y-2,4,4)}ctx.fillStyle=f.g?'#c9cbc4':'#3b3a36';ctx.fillRect(x-s/2,y-s/2,s,s);ctx.globalAlpha=1;break}
  case 'dust':ctx.fillStyle='rgba('+(f.c||'120,220,255')+','+(1-k)*.8+')';ctx.fillRect(f.x,f.y-k*6,1+k*2,1+k*2);break;
  }}
 effects=keep.length>1500?keep.slice(-1500):keep;
}
function drawMini(){
 const P=game.players[ME];const im=new ImageData(new Uint8ClampedArray(miniBase.data),MW*3,MH*3),d=im.data;
 const put=(tx,ty,r,g,b)=>{for(let y=0;y<3;y++)for(let x=0;x<3;x++){const i=((ty*3+y)*MW*3+tx*3+x)*4;d[i]=r;d[i+1]=g;d[i+2]=b}};
 for(let i=0;i<N;i++)if(game.ore[i]>0)put(i%MW,(i/MW)|0,80,200,240);
 const tc=[[90,160,255],[255,90,64],[242,194,48],[176,110,245]];
 for(const e of game.ents){if(e.dead||!seen(e))continue;const c=tc[e.owner];
  if(e.isB){for(let y=e.ty;y<e.ty+e.h;y++)for(let x=e.tx;x<e.tx+e.w;x++)put(x,y,c[0],c[1],c[2])}
  else{const tx=Math.floor(e.x/U),ty=Math.floor(e.y/U),i=((ty*3+1)*MW*3+tx*3+1)*4;const l=e.owner===ME?[255,255,255]:c;for(const o of [0,4,-4,MW*12,-MW*12]){if(i+o<0||i+o>=d.length)continue;d[i+o]=l[0];d[i+o+1]=l[1];d[i+o+2]=l[2]}}}
 for(let i=0;i<N;i++){const m=!P.exp[i]?0:!P.vis[i]?.55:1;if(m===1)continue;const tx=i%MW,ty=(i/MW)|0;
  for(let y=0;y<3;y++)for(let x=0;x<3;x++){const k=((ty*3+y)*MW*3+tx*3+x)*4;d[k]*=m;d[k+1]*=m;d[k+2]*=m}}
 if(lastAlert&&performance.now()-lastAtkMsg<6000&&((performance.now()/250)|0)%2){const tx=Math.floor(lastAlert.x/U),ty=Math.floor(lastAlert.y/U);for(let k=-2;k<=2;k++){if(inb2(tx+k,ty))put(tx+k,ty,255,60,40);if(inb2(tx,ty+k))put(tx,ty+k,255,60,40)}}
 mctx.putImageData(im,0,0);
 // scanlines on the radar screen
 mctx.fillStyle='rgba(0,0,0,.18)';for(let y=0;y<MH*3;y+=2)mctx.fillRect(0,y,MW*3,1);
 mctx.strokeStyle='#fff';mctx.lineWidth=1;mctx.strokeRect(cam.x/TS*3+.5,cam.y/TS*3+.5,viewW()/TS*3,viewH()/TS*3);
}
const inb2=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;
/* ---------- online (lockstep client) ---------- */
const NET={on:false,ws:null,room:null,slot:-1,token:null,turns:new Map(),top:-1,lastStep:0,wait:false,tickMs:TICK,ping:0,lobby:null,url:'',retry:0,started:false};
const SS={get(){try{return JSON.parse(sessionStorage.getItem('ifnet')||'null')}catch(e){return null}},set(v){try{v?sessionStorage.setItem('ifnet',JSON.stringify(v)):sessionStorage.removeItem('ifnet')}catch(e){}}};
function servedByServer(){return /^https?:$/.test(location.protocol)&&!/(^|\.)claude\.(ai|com)$|claudeusercontent|anthropic/.test(location.hostname)}
function defaultURL(){return servedByServer()?(location.protocol==='https:'?'wss://':'ws://')+location.host:''}
function nsend(m){if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(m))}
function netStatus(t,bad){const e=$('#nStat');e.textContent=t;e.classList.toggle('bad',!!bad)}
function netConnect(first){
 let url=($('#srv').value||'').trim()||defaultURL();
 if(!url){netStatus('ใส่ที่อยู่เซิร์ฟเวอร์ เช่น ws://localhost:8080',true);return}
 if(/^https?:/.test(url))url=url.replace(/^http/,'ws');
 NET.url=url;netStatus('กำลังเชื่อมต่อ '+url+' …');
 let ws;try{ws=new WebSocket(url)}catch(e){netStatus('เชื่อมต่อไม่ได้: '+e.message,true);return}
 NET.ws=ws;
 ws.onopen=()=>{NET.retry=0;first(ws)};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}netMsg(m)};
 ws.onerror=()=>{if(!NET.room)netStatus(servedByServer()?'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้':'หน้านี้ต่อเซิร์ฟเวอร์ภายนอกไม่ได้ ให้เปิดเกมจากเซิร์ฟเวอร์ที่รันเอง เช่น http://localhost:8080',true)};
 ws.onclose=()=>{if(NET.ws!==ws)return;
  if(NET.room&&NET.token){NET.wait=true;if(!NET.on)netStatus('หลุดจากเซิร์ฟเวอร์ กำลังต่อใหม่…',true);
   const d=Math.min(5000,800*(++NET.retry));setTimeout(()=>{if(NET.ws===ws)netConnect(w=>nsend({t:'rejoin',code:NET.room,token:NET.token}))},d)}};
}
function netLeave(){const ws=NET.ws;NET.ws=null;NET.on=false;NET.room=null;NET.token=null;NET.lobby=null;SS.set(null);if(ws)try{ws.close()}catch(e){}renderLobby()}
let pingT=null;
function netMsg(m){
 switch(m.t){
 case 'joined':NET.room=m.code;NET.slot=m.slot;NET.token=m.token;SS.set({code:m.code,token:m.token,url:NET.url});
  if(!pingT)pingT=setInterval(()=>nsend({t:'ping',at:performance.now()}),2000);break;
 case 'pong':NET.ping=Math.round(performance.now()-m.at);break;
 case 'lobby':NET.lobby=m;renderLobby();break;
 case 'err':netStatus(m.msg,true);sfx('err');if(m.gone){NET.room=null;NET.token=null;SS.set(null);renderLobby()}break;
 case 'start':netStart(m);break;
 case 'turn':NET.turns.set(m.n,m.c);if(m.n>NET.top)NET.top=m.n;break;
 case 'turns':m.list.forEach((c,i)=>{const n=m.from+i;if(n>=(game?game.tick:0))NET.turns.set(n,c)});NET.top=Math.max(NET.top,m.from+m.list.length-1);break;
 case 'left':say((NAMES&&NAMES[m.p]||'ผู้เล่น')+' หลุดการเชื่อมต่อ');break;
 case 'back':say((NAMES&&NAMES[m.p]||'ผู้เล่น')+' กลับเข้าเกมแล้ว');break;
 case 'dropped':say((NAMES&&NAMES[m.p]||'ผู้เล่น')+' หลุดนานเกินไป จึงยอมแพ้อัตโนมัติ');break;
 case 'desync':$('#desync').hidden=false;$('#dsT').textContent='ข้อมูลเกมของผู้เล่นไม่ตรงกันที่ tick '+m.n+' เกมจึงหยุด เซิร์ฟเวอร์บันทึกไฟล์ debug ไว้แล้ว';NET.wait=false;break;
 }
}
function netStart(m){
 const same=m.resume&&game&&NET.on&&NET.room===m.code&&game.seed===m.seed>>>0;
 NET.tickMs=m.tickMs||TICK;NAMES=m.names.map((n,i)=>i===m.you?n+' (คุณ)':n);
 if(same){NET.wait=false;return}
 ME=m.you;NET.on=true;NET.turns=new Map();NET.top=-1;NET.lastStep=performance.now();
 game=new Game({seed:m.seed,map:m.map,factions:m.factions,bots:m.bots});
 initView();sfx('ready');say('แผนที่: '+MAPS[game.map].n);
 say(m.resume?'กลับเข้าเกม กำลังเล่นคำสั่งย้อนหลัง…':game.np>2?'ทุกฝ่ายสู้กันเอง: ฝ่ายสุดท้ายที่เหลืออาคารคือผู้ชนะ':'เริ่มเกมออนไลน์!');
}
function netStep(now){
 let n=0;const behind=NET.top-game.tick,fast=behind>30,lim=fast?400:2;
 while(n<lim&&NET.turns.has(game.tick)){
  const T=game.tick,cs=NET.turns.get(T);NET.turns.delete(T);
  if(cs.length){let a=game.cq.get(T);if(!a)game.cq.set(T,a=[]);for(const c of cs){a.push(c);game.log.push([T,JSON.parse(JSON.stringify(c))])}}
  game.step();n++;NET.lastStep=now;
  if(game.tick%30===0)nsend({t:'hash',n:game.tick,h:game.hashes[game.hashes.length-1]});
  if(fast)game.events=game.events.filter(e=>e.k==='placed'||e.k==='over');
  handleEvents();
 }
 NET.wait=!NET.turns.has(game.tick)&&now-NET.lastStep>400&&$('#desync').hidden;
}
function renderLobby(){
 const L=NET.lobby,box=$('#lobby'),join=$('#nJoin');
 if(!L||!NET.room){box.hidden=true;join.hidden=false;return}
 box.hidden=false;join.hidden=true;
 $('#lCode').textContent=L.code;
 const host=L.you===L.host,list=$('#lSlots');list.textContent='';
 L.slots.forEach((s,i)=>{const row=document.createElement('div');row.className='slot'+(s.kind==='closed'?' off':'');
  const sw=document.createElement('i');sw.style.background=TEAM[i].m;row.appendChild(sw);
  const nm=document.createElement('b');
  if(s.kind==='human')nm.textContent=s.name+(i===L.you?' (คุณ)':'')+(i===L.host?' · หัวห้อง':'')+(s.online?'':' · หลุด');
  else nm.textContent=s.kind==='bot'?'บอท':s.kind==='open'?'ว่าง: รอผู้เล่นเข้าห้อง':'ปิด';
  row.appendChild(nm);
  const info=document.createElement('span');
  if(s.kind==='human'||s.kind==='bot')info.textContent=(s.fac==='union'?'Union':'League')+(s.kind==='human'?(s.ready?' · พร้อม':' · ยังไม่พร้อม'):'');
  row.appendChild(info);
  if(host&&i!==L.you&&s.kind!=='human'){const sel=document.createElement('select');sel.setAttribute('aria-label','ช่อง '+(i+1));
   [['open','ว่าง (รอคน)'],['bot0','บอทง่าย'],['bot1','บอทปกติ'],['bot2','บอทยาก'],['closed','ปิด']].forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;sel.appendChild(o)});
   sel.value=s.kind==='bot'?'bot'+s.diff:s.kind;
   sel.onchange=()=>{const v=sel.value;nsend(v.startsWith('bot')?{t:'setSlot',i,kind:'bot',diff:+v[3],fac:s.fac}:{t:'setSlot',i,kind:v})};row.appendChild(sel);
   if(s.kind==='bot'){const fb=document.createElement('button');fb.className='btn2 sm';fb.textContent='สลับฝ่าย';fb.onclick=()=>nsend({t:'setSlot',i,kind:'bot',diff:s.diff,fac:s.fac==='union'?'league':'union'});row.appendChild(fb)}}
  if(host&&s.kind==='human'&&i!==L.you){const k=document.createElement('button');k.className='btn2 sm';k.textContent='เชิญออก';k.onclick=()=>nsend({t:'kick',i});row.appendChild(k)}
  list.appendChild(row)});
 const mr=document.createElement('div');mr.className='slot';const ml=document.createElement('b');ml.textContent='แผนที่';mr.appendChild(ml);
 if(host){const ms=document.createElement('select');ms.setAttribute('aria-label','แผนที่');MAPOPTS.forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;ms.appendChild(o)});
  ms.value=L.map||'random';ms.onchange=()=>nsend({t:'setMap',map:ms.value});mr.appendChild(ms)}
 else{const sp=document.createElement('span');sp.textContent=(MAPOPTS.find(o=>o[0]===(L.map||'random'))||MAPOPTS[0])[1];mr.appendChild(sp)}
 list.appendChild(mr);
 const me=L.slots[L.you];
 $('#lReady').hidden=host;$('#lReady').textContent=me&&me.ready?'ยกเลิกพร้อม':'พร้อม';
 $('#lStart').hidden=!host;
 netStatus(host?'ส่งรหัสห้องให้เพื่อน แล้วกดเริ่มเมื่อทุกคนพร้อม':'รอหัวห้องกดเริ่มเกม');
}
function netUI(){
 const tOff=$('#tOff'),tOn=$('#tOn');
 const tab=on=>{tOff.classList.toggle('on',!on);tOn.classList.toggle('on',on);$('#pOff').hidden=on;$('#pOn').hidden=!on};
 tOff.onclick=()=>tab(false);tOn.onclick=()=>{tab(true);actx()};
 $('#srv').value=defaultURL();
 $('#srvRow').hidden=servedByServer();
 if(!servedByServer())$('#nNote').hidden=false;
 const name=()=>($('#pname').value||'').trim().slice(0,20);
 $('#nCreate').onclick=()=>netConnect(()=>nsend({t:'create',name:name(),fac:setup.fac}));
 $('#nJoinB').onclick=()=>{const c=($('#ncode').value||'').trim().toUpperCase();if(c.length!==6){netStatus('รหัสห้องมี 6 ตัวอักษร',true);return}netConnect(()=>nsend({t:'join',code:c,name:name(),fac:setup.fac}))};
 $('#lReady').onclick=()=>{const me=NET.lobby&&NET.lobby.slots[NET.lobby.you];nsend({t:'ready',v:!(me&&me.ready)})};
 $('#lStart').onclick=()=>{actx();nsend({t:'start'})};
 $('#lLeave').onclick=()=>{netLeave();netStatus('ออกจากห้องแล้ว')};
 $('#lCopy').onclick=()=>{try{navigator.clipboard.writeText(NET.room).then(()=>netStatus('คัดลอกรหัสแล้ว'),()=>{})}catch(e){}};
 $('#dsSave').onclick=()=>{try{const blob=new Blob([JSON.stringify({seed:game.seed,factions:game.o.factions,bots:game.o.bots,log:game.log,hashes:game.hashes,tick:game.tick})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='iron-frontier-desync-'+game.tick+'.json';a.click()}catch(e){}};
 $('#dsClose').onclick=()=>{$('#desync').hidden=true;$('#start').hidden=false;netLeave();running=false};
 const saved=SS.get();
 if(saved&&servedByServer()){tab(true);NET.room=saved.code;NET.token=saved.token;$('#srv').value=saved.url||defaultURL();netConnect(()=>nsend({t:'rejoin',code:saved.code,token:saved.token}))}
}

/* ---------- loop ---------- */
function frame(now){
 const dt=Math.min(100,now-lastT);lastT=now;
 if(game&&running&&!paused){
  if(NET.on)netStep(now);
  else if(!game.over){const TK=TICK/(CFG.speed||1);acc+=dt;let n=0;while(acc>=TK&&n<8){game.step();acc-=TK;n++;handleEvents()}if(n>=8)acc=0}
  updCamera(dt,now);
 }
 ALPHA=NET.on?Math.min(1,(now-NET.lastStep)/NET.tickMs):game&&running?Math.min(1,acc/(TICK/(CFG.speed||1))):1;
 render(now);
 if(game){tickCredits();if(frameN%5===0){updSide();drawMini()}}
 frameN++;
 requestAnimationFrame(frame);
}

/* ---------- settings menu ---------- */
let rebinding=null,cfgPaused=false;
function openCfg(){$('#cfg').hidden=false;syncCfgUI();if(running&&!NET.on&&!paused){togglePause();cfgPaused=true;$('#pause').hidden=true}}
function closeCfg(){$('#cfg').hidden=true;rebinding=null;if(cfgPaused){cfgPaused=false;if(paused)togglePause()}}
function syncCfgUI(){
 for(const el of document.querySelectorAll('#cfg [data-c]')){const k=el.dataset.c,v=CFG[k];
  if(el.type==='checkbox')el.checked=!!v;else if(el.type==='range'){el.value=v;const o=el.parentNode.querySelector('output');if(o)o.textContent=el.dataset.fmt==='pct'?Math.round(v*100)+'%':v+'×'}
  else el.value=String(v)}
 const kb=$('#kbList');kb.textContent='';
 for(const [a,label] of ACTIONS){const row=document.createElement('div');row.className='kb';const l=document.createElement('span');l.textContent=label;
  const b=document.createElement('button');b.className='btn2 sm key';b.textContent=rebinding===a?'กดปุ่ม…':keyName(CFG.keys[a]);b.onclick=()=>{rebinding=a;syncCfgUI()};
  const x=document.createElement('button');x.className='btn2 sm';x.textContent='ล้าง';x.title='ไม่ใช้ปุ่มลัด';x.onclick=()=>{CFG.keys[a]='';saveCfg();syncCfgUI()};
  row.append(l,b,x);kb.appendChild(row)}
}
function finishRebind(code){const a=rebinding;rebinding=null;
 if(code!=='Escape'){if(/^Digit[1-9]$/.test(code)){say('ปุ่ม 1–9 ใช้เรียกกลุ่ม');sfx('err')}
  else{const prev=actOf(code);if(prev&&prev!==a){CFG.keys[prev]='';say('ย้ายปุ่ม '+keyName(code)+' ออกจาก "'+ACTIONS.find(x=>x[0]===prev)[1]+'"')}CFG.keys[a]=code;saveCfg()}}
 syncCfgUI()}
function cfgUI(){
 for(const el of document.querySelectorAll('#cfg [data-c]')){const k=el.dataset.c;
  el.addEventListener(el.type==='range'?'input':'change',()=>{let v=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;
   if(typeof DEFCFG[k]==='number')v=+v;CFG[k]=v;saveCfg();
   if(k==='master'||k==='sfx'||k==='music'){actx();applyVol();if(k==='sfx')sfx('click')}
   if(k==='musOn'){actx();v?musicOn():musicOff();$('#musChk').checked=v}
   if(k==='pix'){resize()}
   if(k==='outline'){buildSprites();if(game)buildSide()}
   if(k==='crt'||k==='scan')overlay=null;
   syncCfgUI()})}
 for(const b of document.querySelectorAll('#cfg .tabs2 button'))b.onclick=()=>{for(const x of document.querySelectorAll('#cfg .tabs2 button'))x.classList.toggle('on',x===b);
  for(const p of document.querySelectorAll('#cfg .cpane'))p.hidden=p.id!==b.dataset.p};
 $('#kbWasd').onclick=()=>{Object.assign(CFG.keys,{camU:'KeyW',camL:'KeyA',camD:'KeyS',camR:'KeyD',amove:'KeyQ',stop:'KeyF'});if(CFG.keys.army==='KeyW'||CFG.keys.army==='KeyD')CFG.keys.army='KeyE';saveCfg();syncCfgUI();say('ใช้ WASD เลื่อนกล้อง · Q เคลื่อนแบบโจมตี · F หยุด')};
 $('#kbReset').onclick=()=>{CFG.keys=Object.assign({},DEFKEYS);saveCfg();syncCfgUI()};
 $('#cfgReset').onclick=()=>{const keys=CFG.keys;Object.assign(CFG,DEFCFG,{keys});saveCfg();actx();applyVol();resize();overlay=null;syncCfgUI()};
 $('#cfgX').onclick=closeCfg;
 $('#bCfg').onclick=openCfg;$('#sCfg').onclick=openCfg;
}
/* ---------- menus ---------- */
const MAPOPTS=[['random','สุ่มแผนที่'],...Object.keys(MAPS).map(k=>[k,MAPS[k].n])];
function drawPreview(){const c=$('#mapPrev');if(!c)return;const x=c.getContext('2d');const seed=(parseInt($('#seed').value,10)>>>0)||0;
 const m=SIM.genMap(seed,setup.np,setup.map),th=THEMES[MAPS[m.key].th],cols={0:hexRGB(th.base),1:hexRGB(th.water),2:hexRGB(th.rk.mid)};
 const im=x.createImageData(MW*2,MH*2);
 for(let y=0;y<MH*2;y++)for(let X=0;X<MW*2;X++){const i=((y>>1)*MW+(X>>1)),c=m.ore[i]>0?[80,200,240]:cols[m.ter[i]],k=(y*MW*2+X)*4,dd=((X+y)&1)?0:10;im.data[k]=c[0]+dd;im.data[k+1]=c[1]+dd;im.data[k+2]=c[2]+dd;im.data[k+3]=255}
 x.putImageData(im,0,0);const st=[[7,7],[54,54],[54,7],[7,54]].slice(0,setup.np);
 st.forEach(([sx,sy],i)=>{x.fillStyle='#000';x.fillRect(sx*2-1,sy*2-1,8,8);x.fillStyle=TEAM[i].m;x.fillRect(sx*2,sy*2,6,6)});
 $('#mapName').textContent=MAPS[m.key].n+(setup.map==='random'?' (สุ่มจาก seed)':'')}
function startScreen(){
 const fu=$('#facU'),fl=$('#facL');
 const draw=(c,t,k)=>{const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.clearRect(0,0,c.width,c.height);const s=SPR.u[0][k].a[13];x.drawImage(SPR.u[0][k].s[13],8,8,96,96);x.drawImage(s,4,4,96,96)};
 draw(fu.querySelector('canvas'),0,'heavy');draw(fl.querySelector('canvas'),0,'bike');
 const pick=f=>{setup.fac=f;fu.classList.toggle('on',f==='union');fl.classList.toggle('on',f==='league');if(NET.room&&!NET.on)nsend({t:'fac',fac:f})};
 fu.onclick=()=>{pick('union');actx();sfx('sel')};fl.onclick=()=>{pick('league');actx();sfx('sel')};pick(setup.fac);
 document.querySelectorAll('[data-diff]').forEach(b=>{b.onclick=()=>{setup.diff=+b.dataset.diff;document.querySelectorAll('[data-diff]').forEach(x=>x.classList.toggle('on',x===b));actx();sfx('click')}});
 const ms=$('#mapSel');MAPOPTS.forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;ms.appendChild(o)});ms.value=setup.map;
 ms.onchange=()=>{setup.map=ms.value;drawPreview()};
 $('#seed').value=setup.seed;$('#rseed').onclick=()=>{$('#seed').value=Math.floor(Math.random()*1e6);drawPreview()};$('#seed').oninput=drawPreview;
 $('#go').onclick=startGame;
 document.querySelectorAll('[data-np]').forEach(b=>{b.onclick=()=>{setup.np=+b.dataset.np;document.querySelectorAll('[data-np]').forEach(x=>x.classList.toggle('on',x===b));sfx('click');drawPreview()}});
 $('#musChk').checked=CFG.musOn;$('#musChk').onchange=()=>{CFG.musOn=$('#musChk').checked;saveCfg()};
 for(const b of document.querySelectorAll('.stabs button'))b.onclick=()=>{setTab(b.dataset.tab);sfx('click')};
 drawPreview();netUI();cfgUI();
}
$('#tRep').onclick=()=>{if(running)toggleMode('repair')};
$('#tSell').onclick=()=>{if(running)toggleMode('sell')};
$('#bHelp').onclick=()=>{$('#help').hidden=false;if(running)togglePause()};
$('#helpX').onclick=()=>{$('#help').hidden=true;if(paused)togglePause()};
$('#bPause').onclick=()=>togglePause();
$('#pause').onclick=()=>togglePause();
$('#bQuit').onclick=()=>{if(!running)return;$('#confirm').hidden=false};
$('#cNo').onclick=()=>{$('#confirm').hidden=true};
$('#cYes').onclick=()=>{$('#confirm').hidden=true;issue({t:'surrender'})};
$('#bVer').onclick=verifyReplay;
$('#bAgain').onclick=()=>{$('#end').hidden=true;$('#start').hidden=false;musicOff();if(NET.on)netLeave();running=false;drawPreview()};
$('#bWatch').onclick=()=>{$('#end').hidden=true;running=true;lastT=performance.now()};
window.IF={get game(){return game},get cam(){return cam},get zoom(){return zoom},CFG,toScreen:(x,y)=>[(x-cam.x)*zoom,(y-cam.y)*zoom],sel:()=>sel,setSel:a=>{sel=a},step(n){for(let i=0;i<n&&!game.over;i++){game.step();handleEvents()}}};
buildCursors();buildSprites();startScreen();resize();requestAnimationFrame(frame);
}
