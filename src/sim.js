const SIM=(()=>{
'use strict';
const MW=64,MH=64,N=MW*MH,U=1000,TPS=15;
const B={
 cc:{n:'ศูนย์บัญชาการ',w:3,h:3,cost:0,pw:20,hp:1500,req:null,sight:7,d:'สร้างอาคาร'},
 power:{n:'โรงไฟฟ้า',w:2,h:2,cost:300,pw:100,hp:400,req:'cc',sight:4,d:'จ่ายไฟ +100'},
 refinery:{n:'โรงแยกแร่',w:3,h:2,cost:1500,pw:-30,hp:900,req:'power',sight:5,d:'รับแร่ แถมรถเก็บแร่ 1 คัน'},
 barracks:{n:'ค่ายทหาร',w:2,h:2,cost:400,pw:-20,hp:500,req:'power',sight:5,prod:'inf',d:'ผลิตทหารราบ'},
 factory:{n:'โรงงานรถถัง',w:3,h:3,cost:1500,pw:-40,hp:1000,req:'refinery',sight:5,prod:'veh',d:'ผลิตยานพาหนะ'},
 tech:{n:'ศูนย์วิจัย',w:2,h:2,cost:1200,pw:-60,hp:700,req:'factory',sight:6,d:'ปลดล็อกปืนใหญ่วิถีโค้งและรถถังหนัก'},
 gtower:{n:'ป้อมปืนกล',w:1,h:1,cost:450,pw:-10,hp:350,req:'barracks',sight:6,wp:{dmg:12,cd:.6,rng:5,t:'bullet'},d:'ยิงเร็ว แรงกับทหารราบ'},
 turret:{n:'ป้อมปืนใหญ่',w:1,h:1,cost:650,pw:-20,hp:450,req:'factory',sight:7,wp:{dmg:32,cd:1.5,rng:6,t:'cannon'},d:'แรงกับยานเกราะ ดับเมื่อไฟไม่พอ'}
};
const UD={
 rifle:{n:'ทหารปืนไรเฟิล',cost:100,hp:50,wp:{dmg:8,cd:1,rng:4,t:'bullet'},spd:1.5,ar:'inf',cat:'inf',req:'barracks',d:'ถูกและเร็ว แรงกับทหารราบ'},
 rocket:{n:'ทหารจรวด',cost:250,hp:45,wp:{dmg:30,cd:2,rng:5,t:'rocket'},spd:1.2,ar:'inf',cat:'inf',req:'barracks',d:'แรงกับยานเกราะ'},
 flame:{n:'ทหารพ่นไฟ',cost:250,hp:70,wp:{dmg:16,cd:.8,rng:2.5,t:'flame',spl:900},spd:1.4,ar:'inf',cat:'inf',req:'barracks',d:'ระยะใกล้ ไฟลามเป็นวง เผาทหารและอาคาร'},
 grenadier:{n:'ทหารระเบิดมือ',cost:250,hp:55,wp:{dmg:16,cd:1.8,rng:4.5,t:'grenade',spl:700},spd:1.3,ar:'inf',cat:'inf',req:'barracks',fac:'union',d:'ขว้างระเบิดโดนเป็นวง (Union)'},
 sniper:{n:'พลซุ่มยิง',cost:350,hp:45,wp:{dmg:55,cd:2.5,rng:7,t:'snipe'},spd:1.3,ar:'inf',cat:'inf',req:'barracks',fac:'league',d:'ยิงไกล นัดเดียวจอดทหารราบ (League)'},
 harv:{n:'รถเก็บแร่',cost:1100,hp:600,spd:1.5,ar:'heavy',cat:'veh',req:'factory',sight:4,d:'เก็บแร่ส่งโรงแยกแร่'},
 jeep:{n:'รถจี๊ปลาดตระเวน',cost:450,hp:160,wp:{dmg:10,cd:.6,rng:4.5,t:'bullet'},spd:3.2,ar:'light',cat:'veh',req:'factory',sight:8,d:'เร็ว มองไกล ไล่ทหารราบ'},
 tank:{n:'รถถังหลัก',cost:750,hp:320,wp:{dmg:35,cd:1.5,rng:5,t:'cannon'},spd:2,ar:'heavy',cat:'veh',req:'factory',d:'ยานเกราะหลัก'},
 bike:{n:'รถจักรยานยนต์จู่โจม',cost:500,hp:140,wp:{dmg:26,cd:1,rng:4,t:'rocket'},spd:3.6,ar:'light',cat:'veh',req:'factory',fac:'league',d:'เร็ว ลอบโจมตี (League)'},
 heavy:{n:'รถถังหนัก',cost:1500,hp:650,wp:{dmg:70,cd:2,rng:5,t:'cannon'},spd:1.2,ar:'heavy',cat:'veh',req:'tech',fac:'union',d:'เกราะหนา ยิงแรง (Union)'},
 arty:{n:'ปืนใหญ่วิถีโค้ง',cost:1100,hp:140,sight:6,wp:{dmg:60,cd:3.5,rng:8.5,t:'shell',spl:1300},spd:1.3,ar:'light',cat:'veh',req:'tech',d:'ยิงไกลมาก ระเบิดเป็นวง แต่บอบบาง'}
};
const MULT={
 bullet:{inf:100,light:60,heavy:25,bld:25},
 rocket:{inf:35,light:100,heavy:100,bld:70},
 cannon:{inf:45,light:90,heavy:100,bld:80},
 flame:{inf:100,light:70,heavy:35,bld:100},
 grenade:{inf:90,light:70,heavy:45,bld:70},
 snipe:{inf:100,light:20,heavy:8,bld:5},
 shell:{inf:90,light:80,heavy:60,bld:90}
};
const bt=c=>Math.max(45,Math.round(c*15/120));
const KC={};
Object.keys(B).forEach((k,i)=>{KC[k]=i+1;const d=B[k];d.bt=bt(d.cost);if(d.wp){d.wp.cdT=Math.round(d.wp.cd*TPS);d.wp.rU=Math.round(d.wp.rng*U)}});
Object.keys(UD).forEach((k,i)=>{KC[k]=i+20;const d=UD[k];d.sp=Math.round(d.spd*U/TPS);d.bt=bt(d.cost);d.rad=k==='harv'?420:d.cat==='inf'?220:380;
 if(d.wp){d.wp.cdT=Math.round(d.wp.cd*TPS);d.wp.rU=Math.round(d.wp.rng*U);d.sight=d.sight||Math.ceil(d.wp.rng)+2}d.acq=d.wp?Math.max(d.sight,Math.ceil(d.wp.rng)):0});
const MAPS={frontier:{n:'ชายแดน',th:'grass'},canyon:{n:'หุบเขาทราย',th:'desert'},lakes:{n:'ทะเลสาบน้ำแข็ง',th:'snow'},plains:{n:'ทุ่งกว้าง',th:'autumn'}};
const RANKS=[0,3,7];
const CAP=700;
function mulberry(a){a|=0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return (t^t>>>14)>>>0}}
const isqrt=n=>Math.floor(Math.sqrt(n));
const inb=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;
const SPIRAL=[];for(let dy=-20;dy<=20;dy++)for(let dx=-20;dx<=20;dx++){const d=dx*dx+dy*dy;if(d<=400)SPIRAL.push([dx,dy,d])}
SPIRAL.sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
const CIRC={};const circ=r=>CIRC[r]||(CIRC[r]=SPIRAL.filter(o=>o[2]<=r*r+r));
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];

function genMap4(seed){
 const R=mulberry(seed^0x4444),ri=n=>R()%n;
 const ter=new Uint8Array(N),ore=new Int32Array(N);
 const M=(x,y)=>[[x,y],[MW-1-x,y],[x,MH-1-y],[MW-1-x,MH-1-y]];
 const setT=(x,y,v)=>{if(!inb(x,y))return;for(const [X,Y] of M(x,y))ter[Y*MW+X]=v};
 const setO=(x,y,v)=>{if(!inb(x,y)||ter[y*MW+x])return;for(const [X,Y] of M(x,y))ore[Y*MW+X]=v};
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const ax=Math.abs(x-31.5),ay=Math.abs(y-31.5);
  const arm=(ax<2&&ay>=5)||(ay<2&&ax>=5);const ford=(ax<2&&ay>=13&&ay<=16)||(ay<2&&ax>=13&&ax<=16);
  if(arm&&!ford)ter[y*MW+x]=1}
 for(let i=0;i<10;i++){let x=ri(28),y=ri(28);if(Math.abs(x-8)+Math.abs(y-8)<15)continue;
  const n=3+ri(5);for(let j=0;j<n;j++){if(x<28&&y<28&&x>=0&&y>=0)setT(x,y,2);x+=ri(3)-1;y+=ri(3)-1}}
 for(let y=2;y<=15;y++)for(let x=2;x<=15;x++)setT(x,y,0);
 const field=(cx,cy,r,a)=>{for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+1)continue;const v=ri(10);if(v<2)continue;const x=cx+dx,y=cy+dy;if(x>31||y>31)continue;setO(x,y,a+ri(5)*50)}};
 field(18,6,2,450);field(6,18,2,450);field(21,21,2,600);field(31,31,2,800);
 return {ter,ore};
}
function genFrontier(seed,np){
 if(np>2)return genMap4(seed);
 const R=mulberry(seed),ri=n=>R()%n;
 const ter=new Uint8Array(N),ore=new Int32Array(N);
 const mir=i=>(MH-1-((i/MW)|0))*MW+(MW-1-i%MW);
 const setT=(x,y,v)=>{if(!inb(x,y))return;const i=y*MW+x;ter[i]=v;ter[mir(i)]=v};
 const setO=(x,y,v)=>{if(!inb(x,y))return;const i=y*MW+x;if(ter[i])return;ore[i]=v;ore[mir(i)]=v};
 let w=0;
 for(let x=0;x<32;x++){w+=ri(3)-1;if(w>3)w=3;if(w<-3)w=-3;
  if((x>=10&&x<=12)||x>=29)continue;
  for(let k=-1;k<=2;k++)setT(x,63-x+w+k,1)}
 for(let i=0;i<16;i++){let x=ri(64),y=ri(64);
  if(x+y>56||Math.abs(x-8)+Math.abs(y-8)<15)continue;
  const n=3+ri(6);for(let j=0;j<n;j++){if(x+y<57)setT(x,y,2);x+=ri(3)-1;y+=ri(3)-1}}
 for(let y=2;y<=15;y++)for(let x=2;x<=15;x++)setT(x,y,0);
 const field=(cx,cy,r,a)=>{for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+1)continue;const v=ri(10);if(v<2)continue;setO(cx+dx,cy+dy,a+ri(5)*50)}};
 field(18,6,2,450);field(6,19,2,450);field(29,15,3,600);field(15,29,3,600);field(24,24,2,700);
 // connectivity
 const seen=new Uint8Array(N),q=[8*MW+8];seen[q[0]]=1;
 for(let h=0;h<q.length;h++){const c=q[h],cx=c%MW,cy=(c/MW)|0;for(let k=0;k<4;k++){const nx=cx+DX[k],ny=cy+DY[k];if(!inb(nx,ny))continue;const n=ny*MW+nx;if(!seen[n]&&ter[n]===0){seen[n]=1;q.push(n)}}}
 if(!seen[55*MW+55])for(let i=8;i<=55;i++){setT(i,i,0);setT(i+1,i,0)}
 return {ter,ore};
}


// symmetric map helper: 2 players = point symmetry, 4 players = mirror on both axes
function symMap(np){
 const ter=new Uint8Array(N),ore=new Int32Array(N);
 const M=np>2?(x,y)=>[[x,y],[MW-1-x,y],[x,MH-1-y],[MW-1-x,MH-1-y]]:(x,y)=>[[x,y],[MW-1-x,MH-1-y]];
 const setT=(x,y,v)=>{if(!inb(x,y))return;for(const [X,Y] of M(x,y))ter[Y*MW+X]=v};
 const setO=(x,y,v)=>{if(!inb(x,y)||ter[y*MW+x])return;for(const [X,Y] of M(x,y))if(!ter[Y*MW+X])ore[Y*MW+X]=v};
 const disk=(cx,cy,r,v)=>{for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r+r)setT(cx+dx,cy+dy,v)};
 return {ter,ore,setT,setO,disk};
}
function field(m,R,cx,cy,r,a){for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+1)continue;const v=R()%10;if(v<2)continue;m.setO(cx+dx,cy+dy,a+(R()%5)*50)}}
function clearBases(m){for(let y=2;y<=15;y++)for(let x=2;x<=15;x++)m.setT(x,y,0)}
// carve a straight 3-wide path if the bases are not connected
function connect(m,np){
 const ter=m.ter,seen=new Uint8Array(N),q=[8*MW+8];seen[q[0]]=1;
 for(let h=0;h<q.length;h++){const c=q[h],cx=c%MW,cy=(c/MW)|0;for(let k=0;k<4;k++){const nx=cx+DX[k],ny=cy+DY[k];if(!inb(nx,ny))continue;const n=ny*MW+nx;if(!seen[n]&&ter[n]===0){seen[n]=1;q.push(n)}}}
 const goals=np>2?[[55,8],[8,55],[55,55]]:[[55,55]];
 for(const [gx,gy] of goals)if(!seen[gy*MW+gx]){const n=Math.max(Math.abs(gx-8),Math.abs(gy-8));
  for(let s=0;s<=n;s++){const x=Math.round(8+(gx-8)*s/n),y=Math.round(8+(gy-8)*s/n);for(let k=-1;k<=1;k++){m.setT(x+k,y,0);m.setT(x,y+k,0)}}}
}
function genCanyon(seed,np){
 const R=mulberry(seed^0xC4A1),ri=n=>R()%n,m=symMap(np);
 if(np>2){
  // ridge across each corner with two passes, rocky ring round a rich centre
  const pass=[4+ri(8),16+ri(8)];
  for(let x=0;x<32;x++){const y=30-x;if(y<0)continue;if(pass.some(p=>Math.abs(x-p)<=1))continue;m.setT(x,y,2);m.setT(x+1,y,2)}
  for(let a=0;a<32;a++)for(let b=0;b<32;b++){const d=Math.max(31.5-a,31.5-b);if(d>=7&&d<8.6&&Math.abs(a-b)>2)m.setT(a,b,2)}
 }else{
  for(const c of [40,63]){const gaps=c===63?[14+ri(8),30+ri(4)]:[6+ri(6),22+ri(8)];
   for(let x=0;x<MW;x++){const y=c-x;if(y<0||y>=MH)continue;const t=c===63?x:x;if(gaps.some(g=>Math.abs(t-g)<=1))continue;
    if(c===63&&x>31)continue;m.setT(x,y,2);if(x+1<MW)m.setT(x+1,y,2)}}
 }
 for(let i=0;i<14;i++){let x=ri(32),y=ri(32);if(Math.abs(x-8)+Math.abs(y-8)<16)continue;const n=2+ri(4);for(let j=0;j<n;j++){m.setT(x,y,2);x+=ri(3)-1;y+=ri(3)-1}}
 clearBases(m);
 field(m,R,18,6,2,450);field(m,R,6,18,2,450);
 if(np>2){field(m,R,31,31,3,900);field(m,R,22,10,2,500);field(m,R,10,22,2,500)}
 else{field(m,R,31,31,3,900);field(m,R,26,12,2,550);field(m,R,12,26,2,550);field(m,R,44,6,2,500)}
 connect(m,np);return m;
}
function genLakes(seed,np){
 const R=mulberry(seed^0x1A4E),ri=n=>R()%n,m=symMap(np);
 // big central lake with an ore island joined by fords
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const dx=x-31.5,dy=y-31.5,d=dx*dx+dy*dy;if(d<=12*12&&d>4.5*4.5)m.setT(x,y,1)}
 const fords=np>2?[[1,1],[-1,1],[1,-1],[-1,-1]]:[[1,-1],[-1,1]];
 for(const [sx,sy] of fords)for(let r=4;r<=13;r++)for(let k=-1;k<=1;k++){const x=Math.round(31.5+sx*r*.7071)+k,y=Math.round(31.5+sy*r*.7071);if(inb(x,y))m.ter[y*MW+x]=0;if(inb(x,y+k))m.ter[(y+k)*MW+x]=0}
 for(let i=0;i<5;i++){const x=4+ri(26),y=4+ri(26);if(Math.abs(x-8)+Math.abs(y-8)<17)continue;m.disk(x,y,1+ri(2),1)}
 for(let i=0;i<8;i++){let x=ri(32),y=ri(32);if(Math.abs(x-8)+Math.abs(y-8)<15)continue;const n=2+ri(4);for(let j=0;j<n;j++){m.setT(x,y,2);x+=ri(3)-1;y+=ri(3)-1}}
 clearBases(m);
 field(m,R,18,6,2,450);field(m,R,6,18,2,450);field(m,R,31,31,3,1000);field(m,R,20,22,2,500);
 if(np<=2)field(m,R,44,8,2,500);
 connect(m,np);return m;
}
function genPlains(seed,np){
 const R=mulberry(seed^0x9A11),ri=n=>R()%n,m=symMap(np);
 for(let i=0;i<7;i++){let x=ri(32),y=ri(32);if(Math.abs(x-8)+Math.abs(y-8)<16)continue;const n=2+ri(3);for(let j=0;j<n;j++){m.setT(x,y,2);x+=ri(3)-1;y+=ri(3)-1}}
 for(let i=0;i<2;i++){const x=12+ri(18),y=12+ri(18);if(Math.abs(x-8)+Math.abs(y-8)<18)continue;m.disk(x,y,1+ri(2),1)}
 clearBases(m);
 field(m,R,18,6,2,500);field(m,R,6,18,2,500);field(m,R,22,22,2,600);field(m,R,31,31,3,700);field(m,R,30,10,2,550);field(m,R,10,30,2,550);
 if(np<=2){field(m,R,46,10,2,550);field(m,R,10,46,2,550)}
 connect(m,np);return m;
}
function mapKey(map,seed){const ks=Object.keys(MAPS);return MAPS[map]?map:ks[(seed>>>0)%ks.length]}
function genMap(seed,np,map){
 const k=mapKey(map,seed);
 const m=k==='canyon'?genCanyon(seed,np):k==='lakes'?genLakes(seed,np):k==='plains'?genPlains(seed,np):genFrontier(seed,np);
 return {ter:m.ter,ore:m.ore,key:k};
}

const gS=new Int32Array(N),came=new Int32Array(N),stp=new Int32Array(N),cl=new Int32Array(N);let st=0;
const hf=[],hn=[];
function hpush(f,n){let i=hf.length;hf.push(f);hn.push(n);while(i>0){const p=(i-1)>>1;if(hf[p]<f||(hf[p]===f&&hn[p]<n))break;hf[i]=hf[p];hn[i]=hn[p];i=p}hf[i]=f;hn[i]=n}
function hpop(){const n=hn[0];const lf=hf.pop(),ln=hn.pop();const L=hf.length;if(L){let i=0;for(;;){const l=2*i+1,r=l+1;let m=i,mf=lf,mn=ln;
 if(l<L&&(hf[l]<mf||(hf[l]===mf&&hn[l]<mn))){m=l;mf=hf[l];mn=hn[l]}
 if(r<L&&(hf[r]<mf||(hf[r]===mf&&hn[r]<mn))){m=r}
 if(m===i)break;hf[i]=hf[m];hn[i]=hn[m];i=m}hf[i]=lf;hn[i]=ln}return n}

class Game{
 constructor(o){
  this.o=o;this.seed=o.seed>>>0;this.tick=0;
  this.np=o.factions.length;const m=genMap(this.seed,this.np,o.map);this.ter=m.ter;this.ore=m.ore;this.map=m.key;this.oreMax=Int32Array.from(m.ore);
  this.ents=[];this.byId=new Map();this.nid=1;this.bmap=new Int32Array(N);
  this.rng=mulberry(this.seed^0x5bd1e995);this.cq=new Map();this.events=[];this.log=[];this.hashes=[];
  this.headless=!!o.headless;this.over=false;this.winner=-1;this.cells=null;
  this.players=o.factions.map((f,i)=>({i,fac:f,cr:5000,pwIn:0,pwOut:0,low:false,build:null,q:{inf:[],veh:[]},pp:{inf:0,veh:0},
   vis:new Uint8Array(N),exp:new Uint8Array(N),lost:false,rally:null,inc:100,hitAt:-999,hitX:0,hitY:0,
   stats:{mined:0,kills:0,lost:0,built:0,made:0}}));
  const DIFF=[{inc:75,first:4800,ws:5},{inc:100,first:3600,ws:6},{inc:130,first:2400,ws:8}];
  this.bots=(o.bots||[]).map(b=>{const d=DIFF[b.diff|0];this.players[b.p].inc=d.inc;return {p:b.p,first:d.first,ws:d.ws}});
  [[7,7],[54,54],[54,7],[7,54]].slice(0,this.np).forEach(([x,y],i)=>{
   this.addB(i,'cc',x,y);
   const oy=i===0?y+4:y-2;
   for(let k=0;k<3;k++)this.addU(i,'rifle',(x+k)*U+500,oy*U+500);
  });
  this.power();this.updFog();
 }
 queue(c,delay=2){const t=this.tick+delay;let a=this.cq.get(t);if(!a)this.cq.set(t,a=[]);a.push(c);if(!c.bot)this.log.push([t,JSON.parse(JSON.stringify(c))])}
 ev(e){if(!this.headless)this.events.push(e)}
 addB(p,kind,tx,ty){const d=B[kind];const e={id:this.nid++,kind,owner:p,isB:1,tx,ty,w:d.w,h:d.h,hp:d.hp,mhp:d.hp,x:tx*U+d.w*500,y:ty*U+d.h*500,cd:0,target:0,rally:null,fx:1,fy:0};
  for(let y=ty;y<ty+d.h;y++)for(let x=tx;x<tx+d.w;x++)this.bmap[y*MW+x]=e.id;
  this.ents.push(e);this.byId.set(e.id,e);return e}
 addU(p,kind,x,y){const d=UD[kind];const e={id:this.nid++,kind,owner:p,isB:0,x,y,px:x,py:y,hp:d.hp,mhp:d.hp,order:'idle',path:null,gx:x,gy:y,target:0,auto:0,cd:0,fx:1,fy:0,rad:d.rad,load:0,hs:null,oreT:-1,parked:0,rp:0,sx0:x,sy0:y,stk:0};
  this.ents.push(e);this.byId.set(e.id,e);return e}
 pass(i){return this.ter[i]===0&&this.bmap[i]===0}
 tileOf(e){return Math.floor(e.y/U)*MW+Math.floor(e.x/U)}
 hasReq(p,req){return !req||this.ents.some(e=>e.owner===p&&e.isB&&e.kind===req&&!e.dead)}
 own(c){return (c.ids||[]).map(id=>this.byId.get(id)).filter(e=>e&&!e.dead&&!e.isB&&e.owner===c.p)}
 step(){
  const T=this.tick;
  for(const e of this.ents){e.px=e.x;e.py=e.y}
  const cs=this.cq.get(T);
  if(cs){this.cq.delete(T);cs.sort((a,b)=>a.p-b.p);for(const c of cs)this.exec(c)}
  for(const b of this.bots)if((T+b.p*7)%15===0)this.botThink(b);
  this.power();this.produce();
  for(const e of this.ents)if(!e.dead){if(e.isB)this.updB(e);else this.updU(e)}
  this.separate();
  if(this.ents.some(e=>e.dead))this.reap();
  if(T%3===0)this.updFog();
  if(T%60===30)this.regrow();
  if(T%15===0)this.checkEnd();
  this.tick++;
  if(this.tick%30===0)this.hashes.push(this.hash());
 }
 exec(c){
  const p=this.players[c.p];if(!p||p.lost||this.over)return;
  switch(c.t){
  case 'move':{const us=this.own(c);if(us.length)this.groupMove(us,c.x|0,c.y|0,!!c.am);break}
  case 'attack':{const t=this.byId.get(c.tid);if(!t||t.dead||t.owner===c.p)break;
   for(const u of this.own(c))if(UD[u.kind].wp){u.order='attack';u.target=t.id;u.auto=0;u.path=null;u.rp=0}break}
  case 'harv':{const us=this.own(c);const other=[];
   for(const u of us){if(u.kind!=='harv'){other.push(u);continue}
    u.order='harvest';u.parked=0;u.path=null;
    const r=c.ref&&this.byId.get(c.ref);
    if(r&&r.kind==='refinery'&&r.owner===c.p&&u.load>0){u.ref=r.id;u.hs='ret2'}else{u.oreT=c.tile|0;u.hs='seek'}}
   if(other.length)this.groupMove(other,c.x|0,c.y|0,false);break}
  case 'stop':for(const u of this.own(c)){u.order='idle';u.path=null;u.target=0;u.auto=0;if(u.kind==='harv')u.parked=1}break;
  case 'build':{const d=B[c.kind];if(!d||c.kind==='cc'||p.build||!this.hasReq(c.p,d.req)||p.cr<d.cost)break;
   p.cr-=d.cost;p.build={kind:c.kind,prog:0,total:d.bt,ready:0};break}
  case 'cancel':if(p.build){p.cr+=B[p.build.kind].cost;p.build=null}break;
  case 'place':{if(!p.build||!p.build.ready)break;const k=p.build.kind;if(!this.canPlace(c.p,k,c.x|0,c.y|0))break;
   const b=this.addB(c.p,k,c.x|0,c.y|0);p.build=null;p.stats.built++;this.ev({k:'placed',id:b.id,o:c.p});
   if(k==='refinery'){const h=this.addU(c.p,'harv',(b.tx+1)*U+500,(b.ty+2)*U+500);h.order='harvest';h.hs='seek';p.stats.made++}
   this.power();break}
  case 'train':{const d=UD[c.kind];if(!d||(d.fac&&d.fac!==p.fac)||!this.hasReq(c.p,d.req)||p.cr<d.cost||p.q[d.cat].length>=9)break;
   p.cr-=d.cost;p.q[d.cat].push(c.kind);break}
  case 'untrain':{const q=p.q[c.cat];if(!q||!q.length)break;const k=q.pop();p.cr+=UD[k].cost;if(!q.length)p.pp[c.cat]=0;break}
  case 'rally':{const b=this.byId.get(c.bid);if(b&&b.isB&&b.owner===c.p)b.rally=[c.x|0,c.y|0];break}
  case 'repair':{const b=this.byId.get(c.bid);if(b&&b.isB&&!b.dead&&b.owner===c.p)b.rep=b.rep?0:(b.hp<b.mhp?1:0);break}
  case 'sell':{const b=this.byId.get(c.bid);if(!b||!b.isB||b.dead||b.owner!==c.p||b.kind==='cc')break;
   const v=Math.floor(B[b.kind].cost*b.hp/b.mhp/2);p.cr+=v;b.dead=1;this.ev({k:'sold',x:b.x,y:b.y,w:b.w,o:c.p,v});this.power();break}
  case 'surrender':p.lost=true;this.checkEnd();break;
  }
 }
 groupMove(us,x,y,am){
  us.sort((a,b)=>a.id-b.id);
  x=Math.max(0,Math.min(MW*U-1,x));y=Math.max(0,Math.min(MH*U-1,y));
  const tx=Math.floor(x/U),ty=Math.floor(y/U),slots=[];
  for(const [dx,dy] of SPIRAL){if(slots.length>=us.length)break;const X=tx+dx,Y=ty+dy;if(inb(X,Y)&&this.pass(Y*MW+X))slots.push(Y*MW+X)}
  us.forEach((u,i)=>{const s=slots[i];let gx=x,gy=y;
   if(s!==undefined&&!(i===0&&s===ty*MW+tx)){gx=(s%MW)*U+500;gy=((s/MW)|0)*U+500}
   u.order=am?'amove':'move';u.target=0;u.auto=0;u.gx=gx;u.gy=gy;u.stk=0;u.sx0=u.x;u.sy0=u.y;
   if(u.kind==='harv'){u.hs=null;u.parked=1}
   u.path=this.findPath(u,gx,gy)});
 }
 findPath(u,gx,gy){
  const s=this.tileOf(u),g=Math.floor(gy/U)*MW+Math.floor(gx/U);
  if(s===g)return [g];
  const path=this.astar(s,g);
  if(!path.length)return null;
  const l=path[path.length-1];
  if(l!==g){u.gx=(l%MW)*U+500;u.gy=((l/MW)|0)*U+500}
  return path;
 }
 astar(s,g){
  st++;hf.length=0;hn.length=0;
  const gx=g%MW,gy=(g/MW)|0;
  const H=i=>{const dx=Math.abs(i%MW-gx),dy=Math.abs(((i/MW)|0)-gy);return 10*(dx+dy)-6*Math.min(dx,dy)};
  stp[s]=st;gS[s]=0;came[s]=-1;hpush(H(s),s);
  let best=s,bh=H(s);
  while(hf.length){
   const c=hpop();if(cl[c]===st)continue;cl[c]=st;
   if(c===g){best=c;break}
   const h=H(c);if(h<bh){bh=h;best=c}
   const cx=c%MW,cy=(c/MW)|0;
   for(let k=0;k<8;k++){const dx=DX[k],dy=DY[k],nx=cx+dx,ny=cy+dy;
    if(nx<0||ny<0||nx>=MW||ny>=MH)continue;const n=ny*MW+nx;
    if(cl[n]===st||!this.pass(n))continue;
    if(dx&&dy&&(!this.pass(cy*MW+nx)||!this.pass(ny*MW+cx)))continue;
    const ng=gS[c]+(dx&&dy?14:10);
    if(stp[n]!==st||ng<gS[n]){stp[n]=st;gS[n]=ng;came[n]=c;hpush(ng+H(n),n)}}
  }
  const path=[];let c=best;while(c!==s&&c!==-1){path.push(c);c=came[c]}
  path.reverse();return path;
 }
 moveAlong(u){
  if(!u.path||!u.path.length)return true;
  const n=u.path[0];
  if(!this.pass(n)&&n!==this.tileOf(u)){u.path=this.findPath(u,u.gx,u.gy);return !u.path||!u.path.length}
  const last=u.path.length===1;
  const tx=last?u.gx:(n%MW)*U+500,ty=last?u.gy:((n/MW)|0)*U+500;
  const dx=tx-u.x,dy=ty-u.y,d=isqrt(dx*dx+dy*dy),sp=UD[u.kind].sp;
  if(d<=sp){u.x=tx;u.y=ty;u.path.shift();if(dx||dy){u.fx=dx;u.fy=dy}return u.path.length===0}
  u.x+=Math.trunc(dx*sp/d);u.y+=Math.trunc(dy*sp/d);u.fx=dx;u.fy=dy;return false;
 }
 stuck(u){
  if((this.tick+u.id)%15!==0)return false;
  const m=Math.abs(u.x-u.sx0)+Math.abs(u.y-u.sy0);u.sx0=u.x;u.sy0=u.y;
  if(m>=150){u.stk=0;return false}
  u.stk++;
  if((u.path&&u.path.length<=2)||u.stk>=4){u.path=null;return true}
  u.path=this.findPath(u,u.gx,u.gy);return false;
 }
 dist2(a,b){const dx=a.x-b.x,dy=a.y-b.y;return dx*dx+dy*dy}
 inRange(a,t,r){
  if(t.isB){const x0=t.tx*U,y0=t.ty*U,x1=x0+t.w*U,y1=y0+t.h*U;
   const cx=Math.max(x0,Math.min(x1,a.x)),cy=Math.max(y0,Math.min(y1,a.y));const dx=a.x-cx,dy=a.y-cy;return dx*dx+dy*dy<=r*r}
  const rr=r+t.rad;return this.dist2(a,t)<=rr*rr;
 }
 nearestEnemy(a,r){
  let best=null,bd=0;const r2=(r+1500)*(r+1500);
  for(const e of this.ents){if(e.dead||e.owner===a.owner)continue;
   let d=this.dist2(a,e);if(d>r2)continue;
   if(!this.inRange(a,e,r))continue;
   if(e.isB)d+=9000000;else if(e.kind==='harv')d+=2000000;
   if(!best||d<bd){best=e;bd=d}}
  return best;
 }
 fire(a,t,wp){
  a.cd=wp.cdT;a.fx=t.x-a.x;a.fy=t.y-a.y;
  const vet=100+15*(a.rank|0);
  let hx=t.x,hy=t.y;if(t.isB){hx+=((a.id*37+this.tick*13)%(t.w*600))-t.w*300;hy+=((a.id*53+this.tick*7)%(t.h*600))-t.h*300}
  this.ev({k:'shot',w:wp.t,x:a.x,y:a.y,tx:hx,ty:hy,o:a.owner,a:a.id});
  this.hurt(a,t,Math.floor(wp.dmg*vet/100),wp.t);
  if(wp.spl){const r=wp.spl,r2=r*r,cx=t.isB?t.x:hx,cy=t.isB?t.y:hy;
   for(const e of this.ents){if(e===t||e.dead||e.owner===a.owner)continue;
    let d2;if(e.isB){const x0=e.tx*U,y0=e.ty*U,qx=Math.max(x0,Math.min(x0+e.w*U,cx)),qy=Math.max(y0,Math.min(y0+e.h*U,cy));d2=(qx-cx)**2+(qy-cy)**2}
    else d2=(e.x-cx)**2+(e.y-cy)**2;
    if(d2>r2)continue;const f=100-Math.floor(50*d2/r2);
    this.hurt(a,e,Math.floor(wp.dmg*vet/100*f/100),wp.t)}}
 }
 hurt(a,t,base,wt){
  if(t.dead)return;
  let dmg=Math.floor(base*MULT[wt][t.isB?'bld':UD[t.kind].ar]/100);if(dmg<1)dmg=1;
  t.hp-=dmg;
  const tp=this.players[t.owner];
  tp.hitAt=this.tick;tp.hitX=a.x;tp.hitY=a.y;tp.hitB=t.isB||t.kind==='harv';
  if(t.hp<=0&&!t.dead){t.dead=1;this.players[a.owner].stats.kills++;tp.stats.lost++;
   if(!a.isB&&!a.dead){a.kills=(a.kills|0)+1;const r=a.kills>=RANKS[2]?2:a.kills>=RANKS[1]?1:0;if(r>(a.rank|0)){a.rank=r;this.ev({k:'rank',id:a.id,o:a.owner,r})}}
   this.ev({k:'die',x:t.x,y:t.y,b:t.isB,w:t.isB?t.w:0,kind:t.kind,o:t.owner})}
  else if(!t.isB&&!t.target&&UD[t.kind].wp&&t.order!=='move'){t.target=a.id;t.auto=1}
 }
 updB(b){
  const p=this.players[b.owner];
  if(b.rep&&(this.tick+b.id)%5===0){const h=Math.min(b.mhp-b.hp,Math.max(6,b.mhp/60|0)),cost=Math.max(1,Math.floor(h*Math.max(B[b.kind].cost,1000)/(2*b.mhp)));
   if(h<=0||p.cr<cost)b.rep=0;else{p.cr-=cost;b.hp+=h;if(b.hp>=b.mhp)b.rep=0}}
  const wp=B[b.kind].wp;if(!wp)return;
  if(b.cd>0)b.cd--;if(p.low)return;
  let t=b.target&&this.byId.get(b.target);
  if(!t||t.dead||!this.inRange(b,t,wp.rU)){b.target=0;t=null;
   if((this.tick+b.id)%5===0){t=this.nearestEnemy(b,wp.rU);if(t)b.target=t.id}}
  if(t&&b.cd<=0)this.fire(b,t,wp);
 }
 updU(u){
  if(u.cd>0)u.cd--;
  const d=UD[u.kind];
  if(u.rank===2&&u.hp<u.mhp&&(this.tick+u.id)%30===0)u.hp=Math.min(u.mhp,u.hp+Math.max(1,u.mhp/50|0));
  if(u.kind==='harv'){this.harvest(u);return}
  if(u.target){const t=this.byId.get(u.target);
   if(!t||t.dead||(u.auto&&this.dist2(u,t)>((d.acq+3)*U)**2)){
    u.target=0;u.auto=0;
    if(u.order==='attack'){u.order='idle';u.path=null}
    else if(u.order==='amove')u.path=this.findPath(u,u.gx,u.gy);
    else u.path=null}}
  if(!u.target&&d.wp&&(u.order==='idle'||u.order==='amove')&&(this.tick+u.id)%6===0){
   const t=this.nearestEnemy(u,d.acq*U);if(t){u.target=t.id;u.auto=1}}
  if(u.target&&u.order!=='move'){this.engage(u,this.byId.get(u.target),d.wp);return}
  if(u.order==='move'||u.order==='amove'){
   if(this.moveAlong(u)||this.stuck(u)){u.order='idle';u.path=null}}
 }
 engage(u,t,wp){
  if(this.inRange(u,t,wp.rU)){u.path=null;u.fx=t.x-u.x;u.fy=t.y-u.y;if(u.cd<=0)this.fire(u,t,wp);return}
  if(!u.path||!u.path.length||this.tick>=u.rp){
   let gx=t.x,gy=t.y;
   if(t.isB){const ux=Math.floor(u.x/U),uy=Math.floor(u.y/U);
    const cx=Math.max(t.tx-1,Math.min(t.tx+t.w,ux)),cy=Math.max(t.ty-1,Math.min(t.ty+t.h,uy));
    gx=cx*U+500;gy=cy*U+500;
    for(const [dx,dy] of SPIRAL){if(dx*dx+dy*dy>16)break;const X=cx+dx,Y=cy+dy;if(inb(X,Y)&&this.pass(Y*MW+X)){gx=X*U+500;gy=Y*U+500;break}}}
   u.gx=gx;u.gy=gy;u.path=this.findPath(u,gx,gy);u.rp=this.tick+12;
   if(u.order==='attack'||u.order==='idle'){} }
  this.moveAlong(u);
 }
 findOre(u){
  const taken=new Set();
  for(const e of this.ents)if(e!==u&&e.kind==='harv'&&e.owner===u.owner&&(e.hs==='go'||e.hs==='mine'))taken.add(e.oreT);
  const c=u.oreT>=0&&this.ore[u.oreT]>0?u.oreT:this.tileOf(u);const cx=c%MW,cy=(c/MW)|0;let fb=-1;
  for(const [dx,dy] of SPIRAL){const X=cx+dx,Y=cy+dy;if(!inb(X,Y))continue;const i=Y*MW+X;
   if(this.ore[i]>0&&this.bmap[i]===0){if(!taken.has(i))return i;if(fb<0)fb=i}}
  if(fb>=0)return fb;
  let best=-1,bd=0;for(let i=0;i<N;i++)if(this.ore[i]>0&&this.bmap[i]===0){const dx=i%MW-cx,dy=((i/MW)|0)-cy,d=dx*dx+dy*dy;if(best<0||d<bd){best=i;bd=d}}
  return best;
 }
 harvest(u){
  if(u.order==='move'){if(this.moveAlong(u)||this.stuck(u)){u.order='idle';u.path=null}return}
  if(u.order!=='harvest'){if(!u.parked&&(this.tick+u.id)%30===0){u.order='harvest';u.hs='seek'}return}
  switch(u.hs){
  case 'seek':{if(u.load>=CAP){u.hs='ret';break}
   const t=this.findOre(u);if(t<0){if(u.load>0)u.hs='ret';else{u.order='idle';u.parked=0}break}
   u.oreT=t;u.gx=(t%MW)*U+500;u.gy=((t/MW)|0)*U+500;u.path=this.findPath(u,u.gx,u.gy);u.hs='go';u.stk=0;break}
  case 'go':{if(this.ore[u.oreT]<=0){u.hs='seek';break}
   if(this.moveAlong(u)||this.stuck(u)){u.path=null;const here=this.tileOf(u);
    if(this.ore[here]>0)u.oreT=here;u.hs=this.ore[u.oreT]>0&&here===u.oreT?'mine':'seek'}break}
  case 'mine':{if(this.ore[u.oreT]<=0){u.hs=u.load>=CAP/2?'ret':'seek';break}
   if(this.tick%2===0){const a=Math.min(20,this.ore[u.oreT],CAP-u.load);this.ore[u.oreT]-=a;u.load+=a}
   if(u.load>=CAP)u.hs='ret';break}
  case 'ret':{let r=null,bd=0;for(const e of this.ents)if(e.kind==='refinery'&&e.owner===u.owner&&!e.dead){const d=this.dist2(u,e);if(!r||d<bd){r=e;bd=d}}
   if(!r)break;u.ref=r.id;u.hs='ret2';}
  // falls through
  case 'ret2':{const r=this.byId.get(u.ref);if(!r||r.dead){u.hs='ret';break}
   u.gx=(r.tx+1)*U+500;u.gy=(r.ty+2)*U+500;u.path=this.findPath(u,u.gx,u.gy);u.hs='goR';u.stk=0;break}
  case 'goR':{const r=this.byId.get(u.ref);if(!r||r.dead){u.hs='ret';break}
   if(this.moveAlong(u)||this.stuck(u)){u.path=null;
    const dx=Math.abs(u.x-((r.tx+1)*U+500)),dy=Math.abs(u.y-((r.ty+2)*U+500));
    if(dx+dy<1600){u.hs='unl';u.ut=12}else u.hs='ret2'}break}
  case 'unl':{if(--u.ut<=0){const p=this.players[u.owner];const v=Math.floor(u.load*p.inc/100);p.cr+=v;p.stats.mined+=v;u.load=0;u.hs='seek';this.ev({k:'cash',o:u.owner,v})}break}
  default:u.hs='seek';
  }
 }
 separate(){
  if(!this.cells)this.cells=Array.from({length:N},()=>[]);
  const cells=this.cells,used=[],us=[];
  for(const e of this.ents)if(!e.isB&&!e.dead){const i=this.tileOf(e);if(i<0||i>=N)continue;if(!cells[i].length)used.push(i);cells[i].push(e);us.push(e);e.sx=0;e.sy=0}
  for(const e of us){const ex=Math.floor(e.x/U),ey=Math.floor(e.y/U);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=ex+dx,Y=ey+dy;if(!inb(X,Y))continue;
    for(const v of cells[Y*MW+X]){if(v.id<=e.id)continue;
     let ddx=v.x-e.x,ddy=v.y-e.y;const rr=e.rad+v.rad;const d2=ddx*ddx+ddy*ddy;if(d2>=rr*rr)continue;
     if(d2===0){ddx=(v.id*7%11)-5||3;ddy=(v.id*5%7)-3||2}
     const d=Math.max(1,isqrt(ddx*ddx+ddy*ddy));const push=Math.min(60,(rr-isqrt(d2))>>1);
     const px=Math.trunc(ddx*push/d),py=Math.trunc(ddy*push/d);
     const em=e.path&&e.path.length,vm=v.path&&v.path.length;
     const we=em&&!vm?1:2,wv=vm&&!em?1:2;
     e.sx-=px*we>>1;e.sy-=py*we>>1;v.sx+=px*wv>>1;v.sy+=py*wv>>1}}}
  for(const e of us){if(!e.sx&&!e.sy)continue;
   const nx=Math.max(1,Math.min(MW*U-2,e.x+e.sx)),ny=Math.max(1,Math.min(MH*U-2,e.y+e.sy));
   const ni=Math.floor(ny/U)*MW+Math.floor(nx/U);
   if(this.pass(ni)||!this.pass(this.tileOf(e))){e.x=nx;e.y=ny}}
  for(const i of used)cells[i].length=0;
 }
 regrow(){
  const ore=this.ore,mx=this.oreMax,T=this.tick;
  for(let i=0;i<N;i++){const m=mx[i];if(!m||this.bmap[i])continue;const o=ore[i];
   if(o>0){if(o<m)ore[i]=Math.min(m,o+12)}
   else if((i*7+((T/60)|0))%9===0){const x=i%MW,y=(i/MW)|0;
    if((x>0&&ore[i-1]>0)||(x<MW-1&&ore[i+1]>0)||(y>0&&ore[i-MW]>0)||(y<MH-1&&ore[i+MW]>0))ore[i]=40}}
 }
 reap(){
  for(const e of this.ents)if(e.dead){this.byId.delete(e.id);
   if(e.isB)for(let y=e.ty;y<e.ty+e.h;y++)for(let x=e.tx;x<e.tx+e.w;x++)this.bmap[y*MW+x]=0}
  this.ents=this.ents.filter(e=>!e.dead);
 }
 power(){
  for(const p of this.players){p.pwIn=0;p.pwOut=0}
  for(const e of this.ents)if(e.isB&&!e.dead){const p=this.players[e.owner],v=B[e.kind].pw;if(v>0)p.pwIn+=v;else p.pwOut-=v}
  for(const p of this.players)p.low=p.pwOut>p.pwIn;
 }
 produce(){
  for(const p of this.players){if(p.lost)continue;
   const sp=p.low?1:2;
   if(p.build&&!p.build.ready){p.build.prog+=sp;if(p.build.prog>=p.build.total*2){p.build.ready=1;this.ev({k:'ready',o:p.i})}}
   for(const cat of ['inf','veh']){const q=p.q[cat];if(!q.length)continue;
    let pb=null;for(const e of this.ents)if(e.isB&&!e.dead&&e.owner===p.i&&B[e.kind].prod===cat){pb=e;break}
    if(!pb)continue;
    p.pp[cat]+=sp;const k=q[0];
    if(p.pp[cat]>=UD[k].bt*2){q.shift();p.pp[cat]=0;this.spawnFrom(p,pb,k)}}}
 }
 spawnFrom(p,b,k){
  const sx=b.tx+(b.w>>1),sy=b.ty+b.h;let t=-1;
  for(const [dx,dy] of SPIRAL){const X=sx+dx,Y=sy+dy;if(inb(X,Y)&&this.pass(Y*MW+X)){t=Y*MW+X;break}}
  if(t<0)return;
  const u=this.addU(p.i,k,(t%MW)*U+500,((t/MW)|0)*U+500);p.stats.made++;
  this.ev({k:'unit',o:p.i,id:u.id});
  const r=b.rally||p.rally;
  if(k==='harv'){u.order='harvest';u.hs='seek'}
  else if(r)this.groupMove([u],r[0],r[1],false);
 }
 updFog(){
  for(const p of this.players){p.vis.fill(0)}
  for(const e of this.ents){if(e.dead)continue;const p=this.players[e.owner];
   const r=e.isB?B[e.kind].sight:UD[e.kind].sight||4;const cx=Math.floor(e.x/U),cy=Math.floor(e.y/U);
   for(const [dx,dy] of circ(r)){const X=cx+dx,Y=cy+dy;if(!inb(X,Y))continue;const i=Y*MW+X;p.vis[i]=1;p.exp[i]=1}}
 }
 checkEnd(){
  if(this.over)return;
  for(const p of this.players)if(!p.lost&&!this.ents.some(e=>e.isB&&!e.dead&&e.owner===p.i))p.lost=true;
  const alive=this.players.filter(p=>!p.lost);
  if(alive.length<=1){this.over=true;this.winner=alive.length?alive[0].i:-1;this.ev({k:'over',w:this.winner})}
 }
 canPlace(p,kind,tx,ty){
  const d=B[kind];if(!d)return false;
  if(tx<0||ty<0||tx+d.w>MW||ty+d.h>MH)return false;
  for(let y=ty;y<ty+d.h;y++)for(let x=tx;x<tx+d.w;x++){const i=y*MW+x;if(this.ter[i]||this.bmap[i]||this.ore[i]>0)return false}
  for(const e of this.ents){if(e.dead)continue;
   if(!e.isB){const ex=Math.floor(e.x/U),ey=Math.floor(e.y/U);if(ex>=tx&&ex<tx+d.w&&ey>=ty&&ey<ty+d.h)return false}
   else if(e.kind==='refinery'){const X=e.tx+1,Y=e.ty+2;if(X>=tx&&X<tx+d.w&&Y>=ty&&Y<ty+d.h)return false}}
  if(kind==='refinery'){const X=tx+1,Y=ty+2;if(!inb(X,Y)||!this.pass(Y*MW+X))return false}
  for(const e of this.ents)if(e.isB&&!e.dead&&e.owner===p){
   const gx=Math.max(0,e.tx-(tx+d.w),tx-(e.tx+e.w)),gy=Math.max(0,e.ty-(ty+d.h),ty-(e.ty+e.h));
   if(Math.max(gx,gy)<=3)return true}
  return false;
 }
 botThink(b){
  const me=b.p,p=this.players[me];if(p.lost||this.over)return;
  const mine=this.ents.filter(e=>e.owner===me&&!e.dead);
  const cnt={};for(const e of mine)cnt[e.kind]=(cnt[e.kind]||0)+1;
  const cc=mine.find(e=>e.kind==='cc')||mine.find(e=>e.isB);if(!cc)return;
  const Q=c=>{c.p=me;c.bot=1;this.queue(c)};
  const ax=32*U,ay=32*U;
  const ddx=Math.sign(ax-cc.x),ddy=Math.sign(ay-cc.y);
  if(!p.rally)p.rally=[cc.x+ddx*9*U,cc.y+ddy*9*U];
  if(!p.build){const k=this.botNext(p,cnt);if(k&&p.cr>=B[k].cost&&this.hasReq(me,B[k].req))Q({t:'build',kind:k})}
  else if(p.build.ready){const s=this.botSpot(me,p.build.kind,cc,ddx,ddy);if(s)Q({t:'place',x:s[0],y:s[1]})}
  const saving=!p.build&&this.botNext(p,cnt);const res=saving?Math.min(1500,B[saving].cost):0;
  if(cnt.barracks&&p.q.inf.length<2&&p.cr>=300+res){const r=this.rng()%10,sp=p.fac==='union'?'grenadier':'sniper';
   Q({t:'train',kind:r<4?'rifle':r<6?'rocket':r<8?'flame':r===9||p.fac==='union'?sp:'rocket'})}
  if(cnt.factory&&p.q.veh.length<1){
   const want=Math.min(4,(cnt.refinery||0)*2);
   if((cnt.harv||0)<want){if(p.cr>=1100)Q({t:'train',kind:'harv'})}
   else if(p.cr>=900+res){const r=this.rng()%10;let k=r<4?'tank':r<6?'jeep':p.fac==='union'?'tank':'bike';
    if(cnt.tech&&r>=6)k=r<8?'arty':p.fac==='union'?'heavy':'bike';Q({t:'train',kind:k})}}
  if(this.tick%45===b.p*7%45)for(const e of mine)if(e.isB&&!e.rep&&e.hp<e.mhp*.6&&p.cr>800){Q({t:'repair',bid:e.id});break}
  const army=mine.filter(e=>!e.isB&&e.kind!=='harv');
  const idle=army.filter(e=>e.order==='idle'&&!e.target);
  if(this.tick-p.hitAt<45&&p.hitB){
   const def=idle.filter(e=>this.dist2(e,cc)<(16*U)**2);
   if(def.length)Q({t:'move',ids:def.map(e=>e.id),x:p.hitX,y:p.hitY,am:1});
   return}
  let tg=null,td=0;for(const e of this.ents)if(e.isB&&e.owner!==me&&!e.dead){const d=(e.x-p.rally[0])**2+(e.y-p.rally[1])**2;if(!tg||d<td){tg=e;td=d}}
  if(!tg)return;
  const far=idle.filter(e=>this.dist2(e,cc)>(22*U)**2);
  if(far.length)Q({t:'move',ids:far.map(e=>e.id),x:tg.x,y:tg.y,am:1});
  const home=idle.filter(e=>this.dist2(e,cc)<=(22*U)**2);
  if(this.tick>=b.first&&home.length>=b.ws){Q({t:'move',ids:home.map(e=>e.id),x:tg.x,y:tg.y,am:1});b.ws=Math.min(b.ws+2,20)}
 }
 botNext(p,cnt){
  if(p.low||(p.pwIn-p.pwOut<20&&(cnt.refinery||0)>0))return 'power';
  const order=['power','refinery','barracks','gtower','factory','power','turret','refinery','power','tech','gtower','turret','power','turret','power','turret'];
  const tally={};for(const k of order){tally[k]=(tally[k]||0)+1;if((cnt[k]||0)<tally[k])return k}
  if(p.pwIn-p.pwOut<40)return 'power';
  if((cnt.turret||0)+(cnt.gtower||0)<9&&p.cr>2500)return (cnt.turret||0)>(cnt.gtower||0)?'gtower':'turret';
  return null;
 }
 botSpot(me,kind,cc,ddx,ddy){
  const tw=kind==='turret'||kind==='gtower';const d=B[kind],off=tw?5:kind==='refinery'?-1:1;
  const cx=cc.tx+1+ddx*off,cy=cc.ty+1+ddy*off,pad=tw?0:1;
  for(const [dx,dy] of SPIRAL){const tx=cx+dx-(d.w>>1),ty=cy+dy-(d.h>>1);
   if(!this.canPlace(me,kind,tx,ty))continue;
   let ok=true;
   for(let y=ty-pad;y<ty+d.h+pad&&ok;y++)for(let x=tx-pad;x<tx+d.w+pad;x++){if(!inb(x,y)){if(pad){ok=false;break}continue}if(this.bmap[y*MW+x]){ok=false;break}}
   if(ok)return [tx,ty]}
  return null;
 }
 hash(){
  let h=0x811c9dc5|0;const m=v=>{h=Math.imul(h^(v|0),16777619)};
  m(this.tick);
  for(const p of this.players){m(p.cr);m(p.build?p.build.prog:-1);m(p.q.inf.length);m(p.q.veh.length);m(p.pp.inf);m(p.pp.veh)}
  for(const e of this.ents){m(e.id);m(KC[e.kind]);m(e.owner);m(e.x);m(e.y);m(e.hp);m(e.load||0);m(e.rank||0)}
  let os=0;for(let i=0;i<N;i++)os=os+this.ore[i]|0;m(os);
  return h>>>0;
 }
}
return {Game,B,UD,MULT,MAPS,RANKS,MW,MH,N,U,TPS,CAP,genMap,mapKey,mulberry,KC};
})();
if(typeof module!=='undefined')module.exports=SIM;
