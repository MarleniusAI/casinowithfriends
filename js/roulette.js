/* =========================================================
   РУЛЕТКА: колесо и шарик рисуются на canvas.
   Шарик крутится по ободу навстречу колесу, теряет скорость,
   скатывается, бьётся о ромбы и прыгает по лункам.
   ========================================================= */
(()=>{
const ORDER=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const colorOf=n=>n===0?'g':REDS.has(n)?'r':'b';
const SEG=TAU/37,CX=360,CY=360;
// радиусы (холст 720×720)
const R_RIM=358,R_TRACK_O=346,R_TRACK_I=290,R_NUM_O=290,R_NUM_I=248,R_POCK_I=204;
const BALL_TRACK=328,BALL_POCKET=226,BALL_R=10,IDLE=.35;

/* ---------- статичные слои ---------- */
const wheelImg=document.createElement('canvas');wheelImg.width=wheelImg.height=720;
(()=>{const c=wheelImg.getContext('2d');c.translate(CX,CY);
  for(let i=0;i<37;i++){const a=i*SEG,n=ORDER[i],col=n===0?'#0b8a3c':REDS.has(n)?'#c0202c':'#16161a';
    c.beginPath();c.arc(0,0,R_NUM_O,a-SEG/2,a+SEG/2);c.arc(0,0,R_NUM_I,a+SEG/2,a-SEG/2,true);c.closePath();c.fillStyle=col;c.fill();
    c.beginPath();c.arc(0,0,R_NUM_I,a-SEG/2,a+SEG/2);c.arc(0,0,R_POCK_I,a+SEG/2,a-SEG/2,true);c.closePath();
    const g=c.createRadialGradient(0,0,R_POCK_I,0,0,R_NUM_I);g.addColorStop(0,shade(col,-.6));g.addColorStop(1,shade(col,-.15));c.fillStyle=g;c.fill();
    c.save();c.rotate(a+Math.PI/2);c.fillStyle='#fff';c.font='bold 27px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText(n,0,-(R_NUM_I+R_NUM_O)/2);c.restore()}
  c.strokeStyle='#e6c76a';c.lineWidth=3;
  for(let i=0;i<37;i++){const a=i*SEG+SEG/2;c.beginPath();c.moveTo(Math.cos(a)*R_POCK_I,Math.sin(a)*R_POCK_I);c.lineTo(Math.cos(a)*R_NUM_O,Math.sin(a)*R_NUM_O);c.stroke()}
  [R_NUM_O,R_NUM_I,R_POCK_I].forEach(r=>{c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=4;c.strokeStyle='#d9b85a';c.stroke()});
  const cg=c.createRadialGradient(-50,-50,10,0,0,R_POCK_I);cg.addColorStop(0,'#c89a5a');cg.addColorStop(.55,'#7a5228');cg.addColorStop(1,'#3a2410');c.beginPath();c.arc(0,0,R_POCK_I-2,0,TAU);c.fillStyle=cg;c.fill();
  for(let i=0;i<4;i++){c.save();c.rotate(i*TAU/4);const sg=c.createLinearGradient(0,0,0,-150);sg.addColorStop(0,'#fff3c4');sg.addColorStop(1,'#b8902e');c.fillStyle=sg;c.beginPath();c.moveTo(-9,0);c.lineTo(-4,-148);c.arc(0,-150,9,Math.PI,0);c.lineTo(9,0);c.closePath();c.fill();c.restore()}
  const tg=c.createRadialGradient(-8,-8,2,0,0,36);tg.addColorStop(0,'#fff8d8');tg.addColorStop(1,'#a07820');c.beginPath();c.arc(0,0,34,0,TAU);c.fillStyle=tg;c.fill()})();
const rimImg=document.createElement('canvas');rimImg.width=rimImg.height=720;
(()=>{const c=rimImg.getContext('2d');c.translate(CX,CY);
  const wg=c.createRadialGradient(0,0,R_TRACK_I,0,0,R_RIM);wg.addColorStop(0,'#2a1608');wg.addColorStop(.8,'#8a5426');wg.addColorStop(1,'#3a200c');c.beginPath();c.arc(0,0,R_RIM,0,TAU);c.fillStyle=wg;c.fill();
  const tg=c.createRadialGradient(0,0,R_TRACK_I,0,0,R_TRACK_O);tg.addColorStop(0,'#160c05');tg.addColorStop(.55,'#4a2c12');tg.addColorStop(1,'#1e110a');c.beginPath();c.arc(0,0,R_TRACK_O,0,TAU);c.arc(0,0,R_TRACK_I,0,TAU,true);c.fillStyle=tg;c.fill();
  c.beginPath();c.arc(0,0,R_TRACK_O,0,TAU);c.strokeStyle='#c9a24a';c.lineWidth=3;c.stroke();
  for(let k=0;k<8;k++){c.save();c.rotate(k*TAU/8+TAU/16);c.translate(0,-(R_TRACK_I+15));c.beginPath();c.moveTo(0,-10);c.lineTo(6,0);c.lineTo(0,10);c.lineTo(-6,0);c.closePath();const dg=c.createLinearGradient(-6,-10,6,10);dg.addColorStop(0,'#fff');dg.addColorStop(1,'#8a9aa0');c.fillStyle=dg;c.fill();c.restore()}})();

/* ---------- состояние ---------- */
const cv=$('#rl-wheel'),ctx=cv.getContext('2d');
const rl={next:0,rot:0,rel:0,br:BALL_POCKET,spin:null,hl:null,active:false,looping:false,prev:0,busy:false};
S.rlLast=S.rlLast||[];

// Режим владельца: заранее выбираем следующее число и показываем его в «Будущем»
function preRoll(){rl.next=rint(37);const n=rl.next,c=colorOf(n);peek('roulette',`Выпадет <b>${n}</b> ${{g:'🟢 зеро',r:'🔴 красное',b:'⚫ чёрное'}[c]}`)}
preRoll();
function drawBall(x,y){ctx.beginPath();ctx.arc(x+3,y+4,BALL_R,0,TAU);ctx.fillStyle='rgba(0,0,0,.45)';ctx.fill();
  const g=ctx.createRadialGradient(x-3,y-4,1,x,y,BALL_R);g.addColorStop(0,'#fff');g.addColorStop(.6,'#e4e4e4');g.addColorStop(1,'#8a8a8a');ctx.beginPath();ctx.arc(x,y,BALL_R,0,TAU);ctx.fillStyle=g;ctx.fill()}
function draw(now){
  ctx.clearRect(0,0,720,720);ctx.drawImage(rimImg,0,0);
  ctx.save();ctx.translate(CX,CY);ctx.rotate(rl.rot);ctx.drawImage(wheelImg,-CX,-CY);
  if(rl.hl!=null){const a=rl.hl*SEG,p=.5+.5*Math.sin(now/140);ctx.beginPath();ctx.arc(0,0,R_NUM_O,a-SEG/2,a+SEG/2);ctx.arc(0,0,R_POCK_I,a+SEG/2,a-SEG/2,true);ctx.closePath();ctx.fillStyle=`rgba(255,215,90,${.18+.3*p})`;ctx.fill();ctx.strokeStyle='#ffd84d';ctx.lineWidth=4;ctx.stroke()}
  ctx.restore();
  // блик стекла
  const gl=ctx.createLinearGradient(0,0,720,720);gl.addColorStop(0,'rgba(255,255,255,.10)');gl.addColorStop(.45,'rgba(255,255,255,0)');ctx.beginPath();ctx.arc(CX,CY,R_RIM,0,TAU);ctx.fillStyle=gl;ctx.fill();
  const a=rl.rot+rl.rel;drawBall(CX+Math.cos(a)*rl.br,CY+Math.sin(a)*rl.br)}

function frame(now){
  const dt=Math.min(.05,(now-(rl.prev||now))/1000);rl.prev=now;const s=rl.spin;
  if(s){const t=now-s.t0;
    rl.rot=s.w0+s.idle*t/1000+s.extra*ease.outCubic(Math.min(1,t/s.T));
    const q=Math.min(1,t/s.Td);
    rl.rel=s.rel0-s.D*(1-(1-q)**2.2);
    if(q<.06)rl.br=lerp(s.br0,BALL_TRACK,ease.outCubic(q/.06));                       // бросок на обод
    else if(q<.46)rl.br=BALL_TRACK+Math.sin(t/35)*.7;                                   // катится по ободу
    else if(q<.68){const u=(q-.46)/.22;rl.br=lerp(BALL_TRACK,BALL_POCKET+34,ease.inOut(u))+9*Math.sin(u*TAU*1.5)*(1-u); // спираль к ромбам
      if(u>.45&&!s.diam){s.diam=true;SFX.clack()}}
    else{const u=(q-.68)/.32,k=Math.floor(u*s.bounces);rl.br=BALL_POCKET+Math.abs(Math.sin(u*Math.PI*s.bounces))*(1-u)**1.6*34; // прыжки по лункам
      if(k!==s.lastB){s.lastB=k;SFX.clack()}}
    if(s.roll){if(q<.62)s.roll.set(.03+.09*(1-q),300+900*(1-q));else{s.roll.stop();s.roll=null}}
    if(q>=1&&!s.settled){s.settled=true;rl.br=BALL_POCKET;SFX.drop();rl.hl=s.idx;s.done()}
    if(t>=s.T)rl.spin=null}
  else rl.rot+=dt*IDLE;
  draw(now);
  if(rl.active||rl.spin)requestAnimationFrame(frame);else rl.looping=false}
function startLoop(){if(!rl.looping){rl.looping=true;rl.prev=0;requestAnimationFrame(frame)}}
const dealer=new Dealer($('#rl-dealer'),DEALERS.roulette);let greeted=false;
PAGES.roulette={show(){rl.active=true;startLoop();if(!greeted){greeted=true;setTimeout(()=>dealer.say('Добро пожаловать! Делайте ваши ставки.'),400)}},hide(){rl.active=false}};
draw(0);

/* ---------- стол ставок ---------- */
const getChip=chipBar($('#rl-chips'),100);
(()=>{let h=`<div class="cell rc-g" data-k="n0" style="grid-row:1/4;grid-column:1">0</div>`;
  for(let r=0;r<3;r++)for(let c=0;c<12;c++){const n=3*c+(3-r);h+=`<div class="cell rc-${colorOf(n)}" data-k="n${n}" style="grid-row:${r+1};grid-column:${c+2}">${n}</div>`}
  ['c3','c2','c1'].forEach((k,r)=>h+=`<div class="cell o" data-k="${k}" style="grid-row:${r+1};grid-column:14">2:1</div>`);
  ['1–12','13–24','25–36'].forEach((t,i)=>h+=`<div class="cell o" data-k="d${i+1}" style="grid-row:4;grid-column:${2+i*4}/${6+i*4}">${t}</div>`);
  [['low','1–18'],['even','Чёт'],['red','<span style="color:#ff5560">◆</span>'],['black','◆'],['odd','Нечет'],['high','19–36']].forEach(([k,t],i)=>h+=`<div class="cell o" data-k="${k}" style="grid-row:5;grid-column:${2+i*2}/${4+i*2}">${t}</div>`);
  $('#rl-board').innerHTML=h})();
/* на узком экране поле рулетки становится вертикальным */
(()=>{const B=$('#rl-board');let vert=null;const place=()=>{const w=B.parentElement.clientWidth;if(!w)return;const v=w<560;if(v===vert)return;vert=v;B.classList.toggle('vert',v);
  $$('.cell',B).forEach(c=>{const k=c.dataset.k;let col,row;
    if(k[0]==='n'){const n=+k.slice(1);if(!v){if(n===0){col='1';row='1/4'}else{col=Math.ceil(n/3)+1;row=3-((n-1)%3)}}else if(n===0){col='3/6';row='1'}else{col=3+((n-1)%3);row=Math.ceil(n/3)+1}}
    else if(k[0]==='c'){const i=+k[1];if(!v){col=14;row=4-i}else{col=2+i;row=14}}
    else if(k[0]==='d'){const i=+k[1];if(!v){col=(2+(i-1)*4)+'/span 4';row=4}else{col=2;row=(2+(i-1)*4)+'/span 4'}}
    else{const i=['low','even','red','black','odd','high'].indexOf(k);if(!v){col=(2+i*2)+'/span 2';row=5}else{col=1;row=(2+i*2)+'/span 2'}}
    c.style.gridColumn=String(col);c.style.gridRow=String(row)})};
  new ResizeObserver(place).observe(B.parentElement);place()})();
function rlWin(k,n){if(k[0]==='n')return +k.slice(1)===n?36:0;if(n===0)return 0;
  switch(k){case'red':return REDS.has(n)?2:0;case'black':return REDS.has(n)?0:2;case'even':return n%2===0?2:0;case'odd':return n%2?2:0;case'low':return n<=18?2:0;case'high':return n>=19?2:0;
    case'd1':return n<=12?3:0;case'd2':return n>12&&n<=24?3:0;case'd3':return n>24?3:0;case'c1':return n%3===1?3:0;case'c2':return n%3===2?3:0;case'c3':return n%3===0?3:0}return 0}
const T=new BetTable($('#rl-board'),'.cell',getChip);T.rule='roulette';
T.onChange=()=>$('#rl-total').textContent=fmt(T.total());
$('#rl-undo').onclick=()=>T.undo();$('#rl-clear').onclick=()=>T.clear();$('#rl-repeat').onclick=()=>T.repeat();
// подсветка чисел, которые покрывает внешняя ставка
$('#rl-board').addEventListener('mouseover',e=>{const c=e.target.closest('.cell');$$('#rl-board .cov').forEach(x=>x.classList.remove('cov'));if(!c||c.dataset.k[0]==='n')return;for(let n=1;n<=36;n++)if(rlWin(c.dataset.k,n))$(`.cell[data-k="n${n}"]`).classList.add('cov')});
$('#rl-board').addEventListener('mouseleave',()=>$$('#rl-board .cov').forEach(x=>x.classList.remove('cov')));

/* ---------- история и статистика ---------- */
function renderStats(fresh){
  const L=S.rlLast;$('#rl-last').innerHTML=L.slice(0,18).map((n,i)=>`<div class="ln rc-${colorOf(n)}${fresh&&i===0?' in':''}">${n}</div>`).join('');
  if(!L.length){$('#rl-stats').innerHTML='<span class="sub">Статистика появится после первых вращений</span>';return}
  const z=L.filter(n=>n===0).length,r=L.filter(n=>REDS.has(n)).length,b=L.length-z-r,p=x=>(x/L.length*100).toFixed(0);
  const cnt={};L.forEach(n=>cnt[n]=(cnt[n]||0)+1);const all=range(0,36).map(n=>[n,cnt[n]||0]);
  const hot=[...all].sort((a,b)=>b[1]-a[1]).slice(0,4),cold=[...all].sort((a,b)=>a[1]-b[1]).slice(0,4);
  const chip=n=>`<span class="ln rc-${colorOf(n)}" style="width:26px;height:26px;font-size:11px">${n}</span>`;
  $('#rl-stats').innerHTML=`<b>Последние ${L.length} вращений</b><div class="rbar"><i style="width:${p(r)}%;background:#c0202c"></i><i style="width:${p(z)}%;background:#0b8a3c"></i><i style="width:${p(b)}%;background:#33333d"></i></div>
  <div class="row" style="justify-content:space-between"><span>🔴 ${p(r)}%</span><span>🟢 ${p(z)}%</span><span>⚫ ${p(b)}%</span></div>
  <div class="hotcold">🔥 Горячие: ${hot.map(x=>chip(x[0])).join('')}</div><div class="hotcold">❄️ Холодные: ${cold.map(x=>chip(x[0])).join('')}</div>`}
renderStats(false);

/* ---------- вращение ---------- */
function resolve(n,tot){
  const col=colorOf(n);
  $('#rl-result').innerHTML=`<span class="rnum rc-${col}">${n}</span> ${{g:'Зеро',r:'Красное',b:'Чёрное'}[col]}${n?' · '+(n%2?'нечёт':'чёт')+' · '+(n<=18?'1–18':'19–36'):''}`;pop($('#rl-result'));
  $(`.cell[data-k="n${n}"]`).classList.add('win');
  let pay=0;const wins=new Set();
  for(const[k,v]of Object.entries(T.bets)){const m=rlWin(k,n);if(m){pay+=v*m;wins.add(k);const el=T.el(k);el.classList.add('win');floatText(el,'+'+fmt(v*m))}}
  T.settle(wins);
  if(pay){give(pay);FX.at(cv,50,{speed:9})}else SFX.lose();
  dealer.say(n?`${n}, ${{g:'зеро',r:'красное',b:'чёрное'}[col]}, ${n%2?'нечётное':'чётное'}.`+(pay?' Поздравляю!':''):'Зеро!'+(pay?' Поздравляю!':''));
  logBet('Рулетка',tot,pay,'выпало '+n);
  S.rlLast.unshift(n);if(S.rlLast.length>100)S.rlLast.length=100;save();renderStats(true);
  setTimeout(()=>$$('#rl-board .cell.win').forEach(c=>c.classList.remove('win')),2600);
  rl.busy=false;T.lock=false;$('#rl-spin').disabled=false;preRoll()}
$('#rl-spin').onclick=()=>{
  if(rl.busy)return;const tot=T.total();if(!tot){toast('Поставьте фишки на поле');shake($('#rl-board'));return}if(!canBet(tot))return;
  rl.busy=true;T.lock=true;$('#rl-spin').disabled=true;take(tot);T.last={...T.bets};rl.hl=null;SFX.chips();
  $('#rl-result').textContent='Шарик запущен… ставок больше нет';dealer.act('spin');dealer.say('Ставки сделаны. Ставок больше нет!');
  const n=rl.next,idx=ORDER.indexOf(n);
  const s={t0:performance.now(),T:8800,Td:6800,w0:rl.rot,idle:IDLE,extra:TAU*3.2,rel0:rl.rel,br0:rl.br,idx,bounces:4+rint(3),lastB:-1,diam:false,settled:false,roll:SFX.loop(900,.12)};
  s.D=(((rl.rel-idx*SEG)%TAU)+TAU)%TAU+TAU*9;   // шарик закончит ровно в лунке выпавшего числа
  s.done=()=>{rl.rel=idx*SEG;rl.rot%=TAU;s.w0-=0;resolve(n,tot)};
  rl.spin=s;startLoop()};
})();
