/* =================================================================
   My Health Journal: the login and lock screen animation.
   The logo opens as a journal, its three pages play (BP cuff, heartbeat line, glucose drop),
   the pages turn into glass cards, and the cards fold back into the logo. Blood cells drift behind.
   It plays by itself, also on phones set to fewer animations (the owner's choice), and every part answers a finger. All numbers are examples, never the user's own.
   ================================================================= */
'use strict';

for (const [u, stage] of document.querySelectorAll('[data-scene]').entries()) {
const entry=stage.closest('.entry'),found={},$=s=>found[s]||(found[s]=stage.querySelector(s));
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),near=(r,dt)=>1-Math.exp(-r*dt);
const local=(el,e,w,h)=>{const r=el.getBoundingClientRect();return[(e.clientX-r.left)/r.width*w,(e.clientY-r.top)/r.height*h]};
stage.innerHTML=`<div class="j-fade"><div class="j-book">
<svg class="j-note" viewBox="0 0 380 380" aria-hidden="true">
<defs><linearGradient id="or${u}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFA02B"/><stop offset="1" stop-color="#FF6F00"/></linearGradient><linearGradient id="nv${u}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#16306B"/><stop offset="1" stop-color="#061538"/></linearGradient><linearGradient id="fl${u}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFA533"/><stop offset="1" stop-color="#E96400"/></linearGradient></defs>
<rect x="56" y="50" width="290" height="322" rx="38" fill="url(#nv${u})"/>
<path d="M30 96C30 66 40 54 66 49L252 11C274 7 286 18 287 38L290 110H30Z" fill="url(#fl${u})"/>
<path d="M28 100C28 80 40 70 60 70H120V350L92 372H66C42 372 28 358 28 334Z" fill="url(#or${u})"/>
<rect x="77" y="71" width="256" height="286" rx="16" fill="#DCE2EA"/>
</svg>
<div class="j-leaf" data-leaf="3"><div class="j-face"><svg viewBox="0 0 256 286" class="j-pg3"></svg></div></div>
<div class="j-leaf" data-leaf="2"><div class="j-face j-back"></div><div class="j-face"><svg viewBox="0 0 256 286" class="j-pg2"></svg></div></div>
<div class="j-leaf" data-leaf="1"><div class="j-face j-back"></div><div class="j-face"><svg viewBox="0 0 256 286" class="j-pg1"></svg></div></div>
<svg class="j-note j-rings" viewBox="0 0 380 380" aria-hidden="true"></svg>
<div class="j-cover"><i></i><img src="logo-mark.webp" alt="" draggable="false"></div>
</div></div><div class="j-cards"></div>`;
const HEART='M0 34C-46 4-40-34-16-34-6-34 0-27 0-21 0-27 6-34 16-34 40-34 46 4 0 34Z',DROP='M0-20C9-6 14 1 14 9A14 14 0 0 1-14 9C-14 1-9-6 0-20Z';
const title=t=>`<text x="18" y="37" font-size="25" font-weight="800">${t}</text>`;
const chip=(x,y,id)=>`<g class="j-${id}" opacity="0"><rect x="${x}" y="${y}" width="92" height="34" rx="17" fill="#E2F4EA"/><text x="${x+46}" y="${y+24}" text-anchor="middle" font-size="21" font-weight="700" fill="#1B7F4B">Normal</text></g>`;
const show=(id,v)=>$(id).setAttribute('opacity',v);
const write=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v};
$('.j-rings').innerHTML=[123,177,230,283].map(y=>`<rect x="7" y="${y-13}" width="50" height="26" rx="13" fill="url(#nv${u})"/><rect x="15" y="${y-9}" width="32" height="5" rx="2.5" fill="#fff" opacity=".16"/>`).join('');

/* page one: the cuff */
const ticks=Array.from({length:11},(_,i)=>{const a=(-135+27*i)*Math.PI/180,s=Math.sin(a),c=-Math.cos(a),r=i%5?40:35;return`<path d="M${s*r} ${c*r}L${s*45} ${c*45}"/>`}).join('');
$('.j-pg1').innerHTML=`${title('Blood Pressure')}
<path d="M150 92h106v46H150z" fill="#F2BE98"/><path d="M150 126h106v12H150z" fill="#E3A67D"/>
<g class="j-cuff"><rect x="164" y="80" width="72" height="70" rx="14" fill="url(#nv${u})"/><rect x="172" y="87" width="56" height="7" rx="3.5" fill="#fff" opacity=".15"/><rect x="214" y="80" width="10" height="70" fill="#FF8308"/></g>
<path d="M184 148C184 182 150 172 128 180 96 190 78 186 78 164" fill="none" stroke="#0B1F4D" stroke-width="9" stroke-linecap="round"/><path d="M128 180C152 172 172 180 192 204" fill="none" stroke="#0B1F4D" stroke-width="9" stroke-linecap="round"/>
<circle cx="78" cy="112" r="60" fill="url(#nv${u})"/><circle cx="78" cy="112" r="49" fill="#fff"/><g transform="translate(78 112)" stroke="#8793A6" stroke-width="3" stroke-linecap="round">${ticks}</g>
<g class="j-needle"><path d="M0 9V-36" stroke="#FF6F00" stroke-width="8" stroke-linecap="round"/></g><circle cx="78" cy="112" r="10" fill="#0B1F4D"/>
<text class="j-bpv" x="16" y="236" font-size="42" font-weight="800" letter-spacing="-1.500">--/--</text>${chip(14,244,'bpn')}<text x="111" y="267" font-size="18" fill="#536074">mmHg</text>
<g class="j-hold j-bulb"><circle cx="208" cy="232" r="50" fill="transparent"/><g class="j-sq"><ellipse rx="33" ry="45" transform="rotate(28)" fill="url(#nv${u})"/><ellipse cx="-9" cy="-14" rx="8" ry="17" transform="rotate(28)" fill="#fff" opacity=".16"/></g></g>`;
const bp={},resetBP=()=>{Object.assign(bp,{P:0,T:0,mode:'idle',sq:0,gap:.25});write('.j-bpv','--/--');show('.j-bpn',0)};
const pump=()=>{if(bp.mode==='fall')return;if(bp.mode==='done')resetBP();bp.mode='pump';bp.T=Math.min(178,bp.T+45);bp.sq=1};
const tickBP=(dt,auto)=>{const b=bp;b.sq=Math.max(0,b.sq-dt*4.5);
 if(auto&&(b.mode==='idle'||b.mode==='pump')){b.gap-=dt;if(b.gap<=0){b.gap=.32;pump()}}
 if(b.mode==='pump'){b.P+=(b.T-b.P)*near(9,dt);if(b.P>172)b.mode='fall'}
 if(b.mode==='fall'){b.P-=dt*(b.P>124?75:b.P>78?52:190);if(b.P<=120)write('.j-bpv',b.P>80?'120/--':'120/80');if(b.P<=80)show('.j-bpn',1);if(b.P<=0){b.P=0;b.mode='done'}}
 const beat=b.mode==='fall'&&b.P<122&&b.P>78?Math.max(0,Math.sin(performance.now()/60))*5:0;
 $('.j-needle').setAttribute('transform',`translate(78 112) rotate(${-135+(b.P+beat)*1.35})`);const s=1+b.P/176*.16;
 $('.j-cuff').setAttribute('transform',`translate(200 115) scale(${1+(s-1)*.5} ${s}) translate(-200 -115)`);$('.j-sq').setAttribute('transform',`translate(214 236) scale(.94) scale(${1-b.sq*.2} ${1-b.sq*.08})`);return b.mode==='done'};
$('.j-bulb').addEventListener('pointerdown',e=>{e.stopPropagation();touched();pump()});

/* page two: the heartbeat */
$('.j-pg2').innerHTML=`${title('Pulse')}<defs><radialGradient id="h1${u}" cx=".34" cy=".24" r=".85"><stop stop-color="#FFD596"/><stop offset=".3" stop-color="#FFA02B"/><stop offset=".68" stop-color="#FF7A05"/><stop offset="1" stop-color="#EE6200"/></radialGradient><linearGradient id="h2${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="h3${u}"><stop stop-color="#101A31" stop-opacity=".34"/><stop offset="1" stop-color="#101A31" stop-opacity="0"/></radialGradient><linearGradient id="h4${u}" x1="0" y1="0" x2="1" y2="1"><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient></defs>
<ellipse class="j-hs" cx="128" cy="135" rx="40" ry="6" fill="url(#h3${u})"/><g class="j-ht"><g transform="scale(1.3)"><path d="${HEART}" fill="#E36000" transform="translate(2.5 3.5)"/><path d="${HEART}" fill="url(#h1${u})"/><path d="${HEART}" fill="none" stroke="url(#h4${u})" stroke-width="2.5" transform="scale(.9)"/><path d="M-29-9C-30-22-21-29-13-28-6-27-3-23-3-18-9-21-20-19-29-9Z" fill="url(#h2${u})"/><path d="M8-23C14-29 24-28 28-20 22-23 14-23 8-23Z" fill="url(#h2${u})" opacity=".8"/><circle cx="-24" cy="-2" r="2.6" fill="#fff" opacity=".75"/></g></g>
<g class="j-hold j-pad"><rect y="140" width="256" height="88" fill="#FFF0DE"/><path d="M0 162h256M0 184h256M0 206h256" stroke="#fff" stroke-width="2"/><path class="j-ecg" fill="none" stroke="#0B1F4D" stroke-width="5.500" stroke-linejoin="round" stroke-linecap="round"/><circle class="j-tch" r="0" cy="186" fill="none" stroke="#FF8308" stroke-width="4"/></g>
<text class="j-bpm" x="16" y="272" font-size="42" font-weight="800" letter-spacing="-1.500">72</text><text class="j-bpu" x="70" y="272" font-size="20" fill="#536074">BPM</text>${chip(150,242,'pn')}`;
const hb={},resetHB=()=>Object.assign(hb,{beats:[],bpm:72,next:0,thump:0,last:-9,r:99,tx:0,t:0});
const wave=d=>{const g=(c,w)=>Math.exp(-((d-c)**2)/(2*w*w));return 5*g(-15,3)-6*g(-4.5,1.6)+38*g(0,2.2)-15*g(4.8,1.9)+8*g(17,4.4)};
const tapBeat=x=>{const n=performance.now()/1000,g=n-hb.last;hb.last=n;if(g<1.6)hb.bpm=mix(hb.bpm,cl(60/g,45,170),.55);hb.beats=hb.beats.filter(b=>Math.abs(b.x-x)>20);hb.beats.push({x,a:.2});hb.thump=1;hb.r=0;hb.tx=x;hb.next=60/hb.bpm};
const tickHB=(dt,auto)=>{const h=hb,n=performance.now()/1000;h.t+=dt;if(n-h.last>1.2)h.bpm+=(72-h.bpm)*near(2,dt);h.next-=dt;if(h.next<=0){h.next+=60/h.bpm;h.beats.push({x:250,a:.1});h.thump=1;h.r=0;h.tx=238}
 h.beats.forEach(b=>{b.x-=92*dt;b.a=Math.min(1,b.a+dt*8)});h.beats=h.beats.filter(b=>b.x>-30);h.thump=Math.max(0,h.thump-dt*3.4);
 let d='';for(let x=0;x<=256;x+=2){let y=0;for(const b of h.beats)if(Math.abs(b.x-x)<34)y+=wave(x-b.x)*b.a;d+=(x?'L':'M')+x+' '+(190-y).toFixed(1)}
 $('.j-ecg').setAttribute('d',d);$('.j-ht').setAttribute('transform',`translate(128 87) scale(${1+.14*Math.sin(h.thump*Math.PI)}) skewY(${Math.sin(n*2.2)*2.5}) scale(${.96+.04*Math.cos(n*2.2)} 1)`);$('.j-hs').setAttribute('rx',40+7*Math.sin(h.thump*Math.PI));
 h.r+=dt*90;$('.j-tch').setAttribute('cx',h.tx);$('.j-tch').setAttribute('r',Math.min(40,h.r));show('.j-tch',cl(1-h.r/40));
 const v=Math.round(h.bpm);write('.j-bpm',v);$('.j-bpu').setAttribute('x',v>99?90:70);show('.j-pn',v>=60&&v<=100?1:0);return h.t>2.7&&Math.abs(h.bpm-72)<3};
$('.j-pad').addEventListener('pointerdown',e=>{e.stopPropagation();touched();tapBeat(local($('.j-pg2'),e,256,286)[0])});

/* page three: the drop falls from a fingertip */
$('.j-pg3').innerHTML=`${title('Blood Glucose')}
<path d="M256 52H128C104 52 96 62 96 74S104 96 128 96H256Z" fill="#F2BE98"/><path d="M256 88H112C116 94 122 96 128 96H256Z" fill="#E3A67D"/><path d="M100 66C104 57 114 54 128 54V66C116 66 108 68 100 66Z" fill="#FBE3D2"/>
<rect x="22" y="180" width="212" height="96" rx="22" fill="url(#nv${u})"/><rect x="34" y="192" width="146" height="72" rx="12" fill="#E6EFFF"/><text class="j-gv" x="44" y="242" font-size="42" font-weight="800" letter-spacing="-1.500">--</text><text x="110" y="242" font-size="19">mg/dL</text><circle cx="207" cy="228" r="14" fill="#FF8308"/>
<rect x="107" y="150" width="30" height="36" rx="6" fill="#fff" stroke="#8793A6" stroke-width="2.500"/><rect class="j-pad3" x="112" y="155" width="20" height="17" rx="3" fill="#CFE0FB"/><g class="j-rip" fill="none" stroke="#D9485F" stroke-width="3.500"></g>
<path class="j-neck" fill="#D9485F"/><g class="j-drop"><path d="${DROP}" fill="#D9485F" transform="scale(1.1)"/><ellipse cx="-5" cy="8" rx="3" ry="5" fill="#fff" opacity=".55"/></g>
<rect class="j-hold j-dg" x="70" y="84" width="104" height="66" fill="transparent"/>${chip(8,128,'gn')}<text class="j-gf" x="150" y="164" font-size="21" font-weight="700" opacity="0">Fasting</text>`;
const gd={},resetGD=()=>{Object.assign(gd,{x:122,y:104,v:0,size:0,mode:'grow',n:0,rip:9,w:.2});write('.j-gv','--');show('.j-gn',0);show('.j-gf',0);$('.j-pad3').setAttribute('fill','#CFE0FB')};
const letGo=()=>{if(gd.mode==='pull'){gd.mode='fall';gd.v=0}};
const tickGD=(dt,auto)=>{const g=gd;
 if(g.mode==='grow'){g.size=Math.min(1,g.size+dt*2.4);g.x+=(122-g.x)*near(10,dt);g.y+=(116-g.y)*near(8,dt);if(g.size>=1&&auto){g.w-=dt;if(g.w<=0)g.mode='stretch'}}
 if(g.mode==='stretch'){g.y+=42*dt;if(g.y>=131){g.mode='fall';g.v=0}}
 if(g.mode==='fall'){g.v+=700*dt;g.y+=g.v*dt;g.x+=(122-g.x)*near(20,dt);if(g.y>=158){g.mode='count';g.rip=0;g.size=0;$('.j-pad3').setAttribute('fill','#D9485F')}}
 if(g.mode==='count'){g.n=Math.min(1,g.n+dt/.95);write('.j-gv',Math.round(95*ease(g.n)));if(g.n>=1){g.mode='done';show('.j-gn',1);show('.j-gf',1)}}
 g.rip+=dt;if(g.rip<1.3)$('.j-rip').innerHTML=[0,.16,.32].map(k=>{const t=g.rip-k;return t>0&&t<.8?`<ellipse cx="122" cy="163" rx="${14+t*80}" ry="${5+t*22}" opacity="${1-t/.8}"/>`:''}).join('');
 $('.j-drop').setAttribute('transform',`translate(${g.x} ${g.y}) scale(${g.size})`);const on=['grow','stretch','pull'].includes(g.mode),s=on?cl(1-(g.y-112)/34,.14,1)*g.size:0;
 $('.j-neck').setAttribute('d',s?`M${122-14*s} 95C${122-5*s} 99 ${g.x-3*s} ${g.y-20} ${g.x} ${g.y-14}C${g.x+3*s} ${g.y-20} ${122+5*s} 99 ${122+14*s} 95Z`:'');return g.mode==='done'};
{const h=$('.j-dg');h.addEventListener('pointerdown',e=>{e.stopPropagation();touched();if(gd.mode==='done'){resetGD();gd.size=1}if(['grow','stretch'].includes(gd.mode)){gd.mode='pull';gd.size=1;h.setPointerCapture(e.pointerId)}});
h.addEventListener('pointermove',e=>{if(gd.mode==='pull'){touched();const[x,y]=local($('.j-pg3'),e,256,286);gd.x=cl(x,98,146);gd.y=cl(y,108,140)}});h.addEventListener('pointerup',letGo);h.addEventListener('pointercancel',letGo)}

/* the glass cards */
$('.j-cards').innerHTML=[['#A85600','#FFB45E','Blood Pressure','120/80','mmHg','<circle cx="12" cy="13" r="8"/><path d="m12 13 3.5-4M12 5V3M10 3h4"/>'],['#B5283F','#F3A0AD','Pulse','72','BPM','<path d="M2 12h5l2.5-6 4 12 2.5-6h6"/>'],['#1F5FC4','#9CC0F7','Blood Glucose','95','mg/dL','<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>']].map(a=>`<div class="j-gl" style="background:linear-gradient(145deg,#ffffffd9,${a[1]}b8)"><div><svg viewBox="0 0 24 24" stroke="${a[0]}">${a[5]}</svg><b>${a[2]}</b><strong>${a[3]}</strong><span>${a[4]}</span></div></div>`).join('');
const K=[...$('.j-cards').children].map((e,i)=>({e,s:i,t:i}));
const cd={},resetCD=()=>{Object.assign(cd,{fly:0,sw:false,dir:-1,off:0,seen:1,w:.5,g:null,tilt:[0,0],cur:[0,0]});K.forEach((k,i)=>k.s=k.t=i)};
const send=d=>{if(!cd.fly){cd.fly=.001;cd.sw=false;cd.dir=d;cd.seen++;cd.w=.5}};
const tickCD=(dt,n,auto,glass)=>{const c=cd;if(auto&&glass>.98&&!c.fly&&c.seen<4){c.w-=dt;if(c.w<=0)send(c.dir=-c.dir)}
 if(c.g===null)c.tilt=[Math.sin(n*2)*.75,Math.cos(n*1.7)*.55];c.cur=c.cur.map((v,i)=>v+(c.tilt[i]-v)*near(8,dt));if(c.g===null&&!c.fly)c.off*=Math.exp(-dt*12);
 if(c.fly){c.fly+=dt*2.7;if(c.fly>=1&&!c.sw){c.sw=true;K.forEach(k=>k.t=(k.t+2)%3)}if(c.fly>=2){c.fly=0;c.off=0;c.sw=false}}
 K.forEach((k,i)=>{k.s+=(k.t-k.s)*near(11,dt);const lead=c.fly?(c.sw?k.t===2:k.t===0):k.t===0;let x=0,sp=lead&&c.fly?Math.sin(c.fly*Math.PI/2)*c.dir:0;if(lead)x=c.fly?c.dir*(c.fly<1?mix(Math.abs(c.off),165,ease(c.fly)):165*(1-ease(c.fly-1))):c.off;
 const p=cl(glass*1.5-i*.25),z=ease(p),f=mix(0,1,z);k.e.style.visibility=glass>.01?'visible':'hidden';k.e.style.opacity=z*(1-k.s*.1);k.e.style.zIndex=3-k.t;
 k.e.firstChild.style.opacity=cl(1-Math.abs(k.s)*1.6);
 k.e.style.transform=`translate3d(${8*(1-f)+(x+k.s*17-14)*f}px,${(k.s*-10+8)*f+10*(1-f)}px,${-k.s*30*f}px) rotateY(${(c.cur[0]*22+sp*62)*f-70*(1-f)}deg) rotateX(${-c.cur[1]*16*f}deg) rotateZ(${(x*.07+k.s*4)*f}deg) scale(${mix(.86,1,f)})`});
 return c.seen>=4&&!c.fly};
const cards=$('.j-cards'),tiltTo=e=>{const p=local(stage,e,2,2);cd.tilt=[cl(p[0]-1,-1,1),cl(p[1]-1,-1,1)]};
cards.addEventListener('pointerdown',e=>{e.stopPropagation();touched();cd.g=e.clientX;cards.setPointerCapture(e.pointerId);tiltTo(e)});
cards.addEventListener('pointermove',e=>{if(cd.g!==null)touched();tiltTo(e);if(cd.g!==null&&!cd.fly)cd.off=e.clientX-cd.g});
{const up=()=>{if(cd.g!==null&&Math.abs(cd.off)>36)send(Math.sign(cd.off));cd.g=null};cards.addEventListener('pointerup',up);cards.addEventListener('pointercancel',up)}

/* the blood flow behind the whole screen */
const cv=document.createElement('canvas');cv.className='j-flow';cv.setAttribute('aria-hidden','true');entry.prepend(cv);
const c2=cv.getContext('2d');let W=0,H=0,finger=null;
const cells=Array.from({length:30},(_,i)=>({x:(i*.381)%1,y:(i*.7549+.2)%1,z:.5+.5*i/30,a:i*1.7,s:(i%5-2)*.22,dx:0,dy:0}));
const size=()=>{const d=Math.min(2,devicePixelRatio);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;c2.setTransform(d,0,0,d,0,0)};addEventListener('resize',size);size();
const feel=e=>{finger=[e.clientX,e.clientY]};
entry.addEventListener('pointermove',feel);entry.addEventListener('pointerdown',feel);entry.addEventListener('pointerleave',()=>finger=null);entry.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')finger=null});entry.addEventListener('pointercancel',()=>finger=null);
const flow=(dt,n)=>{c2.clearRect(0,0,W,H);const f=finger||[W*(.5+.42*Math.sin(n*.55)),H*(.42+.36*Math.sin(n*.37+1))],R=finger?105:80;
 for(const o of cells){o.x+=dt*.075*o.z;if(o.x>1.12)o.x=-.12;o.a+=dt*o.s*2;const x=o.x*W,y=o.y*H+Math.sin(n*.7+o.y*9)*9,dx=x-f[0],dy=y-f[1],d=Math.hypot(dx,dy)||1,k=d<R?(R-d)*.95:0;
 o.dx+=(dx/d*k-o.dx)*near(6,dt);o.dy+=(dy/d*k-o.dy)*near(6,dt);const r=21*o.z;c2.save();c2.translate(x+o.dx,y+o.dy);c2.rotate(o.a*.5);c2.scale(1,.64+.24*Math.sin(o.a));
 c2.globalAlpha=.07+.11*o.z;c2.fillStyle='#D63B4E';c2.beginPath();c2.arc(0,0,r,0,7);c2.fill();c2.fillStyle='#A81F33';c2.globalAlpha*=.7;c2.beginPath();c2.arc(0,0,r*.5,0,7);c2.fill();c2.restore()}};

/* the show: logo, three pages, glass, logo */
const book=$('.j-book'),cover=$('.j-cover'),leaves=[1,2,3].map(i=>$(`[data-leaf="${i}"]`)),HOLD=.5;
let pos=0,vel=0,to=0,glass=0,glassTo=0,wait=HOLD,lastTouch=-99,drag=null,now=0;
const touched=()=>{lastTouch=now};
const fresh=()=>{resetBP();resetHB();resetGD();resetCD()};fresh();
const start=()=>{fresh();pos=vel=to=glass=glassTo=0;wait=HOLD;lastTouch=-99};
stage.addEventListener('pointerdown',e=>{if(e.button||glassTo)return;touched();drag={x:e.clientX,p:pos,on:false,id:e.pointerId,l:e.clientX,v:0}});
addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>7)drag.on=true;if(drag.on){touched();drag.v=e.clientX-drag.l;drag.l=e.clientX;const b=Math.round(drag.p);pos=to=cl(drag.p-dx/200,Math.max(0,b-1),Math.min(3,b+1));vel=0}});
{const up=e=>{if(!drag||e.pointerId!==drag.id)return;const b=Math.round(drag.p),d=pos-b;if(drag.on){const go=Math.abs(d)>.2||Math.abs(drag.v)>5;if(b===3&&e.clientX<drag.x-45)glassTo=1;else go2(go?b+Math.sign(d):b)}else if(b===0)go2(1);drag=null};addEventListener('pointerup',up);addEventListener('pointercancel',up)}
function go2(n){n=cl(n,0,3);if(n!==to||n!==Math.round(pos)){if(n===1)resetBP();if(n===2)resetHB();if(n===3)resetGD()}to=n;wait=HOLD}
const paint=()=>{const o=cl(pos),g=ease(glass),s=mix(.63,.66,ease(o))*(1-.18*g)*fit;book.style.transform=`translateX(${mix(0,5,o)*fit}px) scale(${s}) rotateX(${Math.sin(o*Math.PI)*8}deg)`;$('.j-fade').style.opacity=cl(1-glass*1.7);$('.j-fade').style.pointerEvents=glass>.3?'none':'auto';
 const a=o*180;cover.style.transform=`translateZ(4px) rotateY(${-a}deg)`;[...cover.children].forEach((c,i)=>{c.style.opacity=cl((165-a)/50);c.style.visibility=a>164||(i===0)===(a<90)?'hidden':'visible'});cover.style.visibility=a>164?'hidden':'visible';const n=cl(a/14);$('.j-note').style.opacity=n;$('.j-rings').style.opacity=n;
 leaves.forEach((l,i)=>{const t=cl(pos-i-1)*180;l.style.transform=`translateZ(${(3-i)*.4}px) rotateY(${-t}deg)`;[...l.children].forEach(c=>{const k=c.classList.contains('j-back');c.style.opacity=n*cl((165-t)/50);c.style.visibility=(l.children.length>1&&k===(t<90))||t>164||n===0?'hidden':'visible'});l.style.visibility=t>164||n===0?'hidden':'visible';l.style.pointerEvents=Math.round(pos)===i+1?'auto':'none'})};
const tick=(dt,n)=>{now+=dt;const auto=now-lastTouch>1.2&&!drag;
 if(!drag?.on){vel+=((to-pos)*60-vel*15)*dt;pos=cl(pos+vel*dt,0,3)}const still=Math.abs(to-pos)<.02&&!drag;
 glass+=cl(glassTo-glass,-dt*1.7,dt*1.7);const p=Math.round(pos);let done=false;
 if(glass>0){const d=tickCD(dt,now,auto,glass);if(glassTo){done=glass>.98&&d}else if(glass<=0)tickCD(0,now,false,0)}
 else if(still){done=p===0||[tickBP,tickHB,tickGD][p-1](dt,auto)}
 if(done&&auto){wait-=dt;if(wait<=0){wait=HOLD;if(glassTo){fresh();pos=to=vel=0;glassTo=0}else if(p===3){glassTo=1;resetCD()}else go2(p+1)}}else if(!done)wait=HOLD;
 paint();flow(dt,now)};
// The size follows the space on the screen. The clock runs only while this screen is open.
let fit=1,last=0,id=0,seen=false;
const room=new ResizeObserver(()=>{fit=cl(stage.clientHeight/262,.66,1.1);$('.j-cards').style.transform=`scale(${fit})`});room.observe(stage);
const frame=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;tick(dt);if(seen)id=requestAnimationFrame(frame)};
new IntersectionObserver(e=>{const v=e.at(-1).isIntersecting;if(v===seen)return;seen=v;cancelAnimationFrame(id);if(v){start();last=performance.now();id=requestAnimationFrame(frame)}}).observe(stage);
tickBP(0);tickHB(0);tickGD(0);
}
