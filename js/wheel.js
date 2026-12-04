/* =========================================================
   КОЛЕСО ФОРТУНЫ (Big Six): 54 сектора, язычок-«трещотка»
   отскакивает от каждого штифта, лампы мигают при вращении.
   ========================================================= */
(()=>{
const TY={'1':{n:24,p:1,c:'#efe6cc',t:'#3a2a10',l:'1'},'2':{n:15,p:2,c:'#2f74e0',t:'#fff',l:'2'},'5':{n:7,p:5,c:'#7c4ddb',t:'#fff',l:'5'},'10':{n:4,p:10,c:'#ef7a1a',t:'#fff',l:'10'},'20':{n:2,p:20,c:'#d81f45',t:'#fff',l:'20'},'J':{n:1,p:40,c:'#139a55',t:'#fff',l:'🃏'},'L':{n:1,p:40,c:'#e6b10a',t:'#3a2a10',l:'★'}};
const KEYS=['1','2','5','10','20','J','L'],NAMES={J:'Джокер',L:'Звезда'};
const N=54,SW=TAU/N,seq=new Array(N).fill(null),OFF={L:0,J:27,'20':13,'10':6,'5':3,'2':1};
for(const k of ['L','J','20','10','5','2']){const t=TY[k];for(let j=0;j<t.n;j++){const ideal=Math.round(j*N/t.n+OFF[k])%N;for(let d=0;d<N;d++){const a=(ideal+d)%N,b=(ideal-d+N)%N;if(seq[a]===null){seq[a]=k;break}if(seq[b]===null){seq[b]=k;break}}}}
for(let i=0;i<N;i++)if(seq[i]===null)seq[i]='1';

const cv=$('#wf-canvas'),c=cv.getContext('2d'),CX=320,CY=340,R=292,RI=R-26;
const img=document.createElement('canvas');img.width=img.height=640;
(()=>{const g=img.getContext('2d');g.translate(320,320);
  for(let i=0;i<N;i++){const a=i*SW,t=TY[seq[i]];g.beginPath();g.moveTo(0,0);g.arc(0,0,RI,a-SW/2,a+SW/2);g.closePath();const gr=g.createRadialGradient(0,0,60,0,0,RI);gr.addColorStop(0,shade(t.c,-.35));gr.addColorStop(1,t.c);g.fillStyle=gr;g.fill();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1.5;g.stroke();
    g.save();g.rotate(a);g.translate(RI-44,0);g.rotate(Math.PI/2);g.fillStyle=t.t;g.font=`900 ${t.l.length>1&&seq[i]!=='J'?26:30}px Segoe UI,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t.l,0,0);g.restore()}
  for(let i=0;i<N;i++){const a=i*SW+SW/2;g.beginPath();g.arc(Math.cos(a)*(RI-8),Math.sin(a)*(RI-8),4.5,0,TAU);g.fillStyle='#f3e2a0';g.fill();g.strokeStyle='#7a5a10';g.lineWidth=1;g.stroke()}
  const hg=g.createRadialGradient(-20,-20,5,0,0,70);hg.addColorStop(0,'#fff3c4');hg.addColorStop(1,'#8a6410');g.beginPath();g.arc(0,0,66,0,TAU);g.fillStyle=hg;g.fill();g.lineWidth=5;g.strokeStyle='#5a3a00';g.stroke();
  g.fillStyle='#3a2400';g.font='900 22px Segoe UI';g.textAlign='center';g.textBaseline='middle';g.fillText('LUCKY',0,-8);g.font='700 13px Segoe UI';g.fillText('VIRTUAL',0,14)})();

const W={rot:-Math.PI/2,spinning:false,active:false,looping:false,flap:0,flapV:0,lastK:null,busy:false};
S.wfLast=S.wfLast||[];
/* Режим владельца: сектор следующего вращения выбирается заранее */
function wfRoll(){W.nextIdx=rint(N);const k=seq[W.nextIdx],t=TY[k];peek('wheel',`Выпадет: <b>${NAMES[k]||k}</b> (${t.p}:1)`)}
wfRoll();
function pegK(){return Math.floor((-Math.PI/2-W.rot-SW/2)/SW)}
function draw(now){
  c.clearRect(0,0,640,660);
  // обод с лампами
  const rg=c.createRadialGradient(CX,CY,RI,CX,CY,R+6);rg.addColorStop(0,'#5a3a00');rg.addColorStop(.5,'#f5c542');rg.addColorStop(1,'#7a5200');c.beginPath();c.arc(CX,CY,R+6,0,TAU);c.fillStyle=rg;c.fill();
  const step=W.spinning?80:450,ph=Math.floor(now/step);
  for(let i=0;i<36;i++){const a=i*TAU/36,on=(i+ph)%2===0,x=CX+Math.cos(a)*(R-7),y=CY+Math.sin(a)*(R-7);c.beginPath();c.arc(x,y,6,0,TAU);c.fillStyle=on?'#fffbe0':'#8a6a20';if(on){c.shadowColor='#ffd84d';c.shadowBlur=14}c.fill();c.shadowBlur=0}
  c.save();c.translate(CX,CY);c.rotate(W.rot);c.drawImage(img,-320,-320);c.restore();
  // язычок-указатель
  c.save();c.translate(CX,CY-R-14);c.rotate(W.flap);c.beginPath();c.moveTo(-16,0);c.lineTo(16,0);c.lineTo(0,56);c.closePath();const pg=c.createLinearGradient(-16,0,16,0);pg.addColorStop(0,'#b8860b');pg.addColorStop(.5,'#fff3c4');pg.addColorStop(1,'#b8860b');c.fillStyle=pg;c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=8;c.fill();c.shadowBlur=0;c.beginPath();c.arc(0,0,11,0,TAU);c.fillStyle='#5a3a00';c.fill();c.restore()}
function frame(now){
  const k=pegK();if(W.lastK!==null&&k!==W.lastK){W.flapV-=.22;SFX.tick(.3)}W.lastK=k;
  W.flapV+=-W.flap*.28;W.flapV*=.72;W.flap=clamp(W.flap+W.flapV,-.6,.6);
  draw(now);if(W.active||W.spinning||Math.abs(W.flap)>.001)requestAnimationFrame(frame);else W.looping=false}
function startLoop(){if(!W.looping){W.looping=true;requestAnimationFrame(frame)}}
const dealer=new Dealer($('#wf-dealer'),DEALERS.wheel);
PAGES.wheel={show(){W.active=true;startLoop()},hide(){W.active=false}};
draw(0);

const getChip=chipBar($('#wf-chips'),100);
$('#wf-zones').innerHTML=KEYS.map(k=>{const t=TY[k];return `<div class="wzn" data-k="${k}" style="--zc:${t.c};--zt:${t.t}">${t.l}<small>${NAMES[k]?NAMES[k]+' · ':''}${t.p}:1</small></div>`}).join('');
const T=new BetTable($('#wf-zones'),'.wzn',getChip);T.rule='wheel';
T.onChange=()=>$('#wf-total').textContent=fmt(T.total());
$('#wf-undo').onclick=()=>T.undo();$('#wf-clear').onclick=()=>T.clear();$('#wf-repeat').onclick=()=>T.repeat();
function renderLast(fresh){$('#wf-last').innerHTML=S.wfLast.slice(0,16).map((k,i)=>`<span class="hc${fresh&&!i?' in':''}" style="background:${TY[k].c};color:${TY[k].t}">${TY[k].l}</span>`).join('')}
renderLast(false);

$('#wf-spin').onclick=async()=>{if(W.busy)return;const tot=T.total();if(!tot){toast('Поставьте фишки на сектор');shake($('#wf-zones'));return}if(!canBet(tot))return;
  W.busy=true;T.lock=true;$('#wf-spin').disabled=true;take(tot);T.last={...T.bets};SFX.chips();banner($('#wf-msg'),'');dealer.act('spin');dealer.say('Крутим колесо удачи!');
  const idx=W.nextIdx,jit=(rfloat()-.5)*SW*.7;let target=-Math.PI/2-idx*SW+jit;while(target<W.rot+TAU*5)target+=TAU;
  const from=W.rot;W.spinning=true;startLoop();
  await tween(7000,e=>W.rot=from+(target-from)*e,ease.outQuart);
  const r0=W.rot;await tween(450,e=>W.rot=r0-SW*.07*Math.sin(e*Math.PI),ease.linear);W.rot=r0;
  W.spinning=false;W.rot%=TAU;
  const k=seq[idx],t=TY[k];let pay=0;const wins=new Set();
  if(T.bets[k]){pay=T.bets[k]*(t.p+1);wins.add(k);floatText(T.el(k),'+'+fmt(pay))}
  const zw=T.el(k);zw.classList.add('win');setTimeout(()=>zw.classList.remove('win'),2600);
  T.settle(wins);
  dealer.say(`Выпало ${NAMES[k]||k}!`+(pay?' Поздравляю!':' Попробуем ещё?'));
  banner($('#wf-msg'),`Выпало: ${NAMES[k]||k} (${t.p}:1)`+(pay?` · выигрыш ${fmt(pay)}`:''),pay?'win':'lose');
  if(pay){give(pay);FX.at(cv,60,{speed:10})}else SFX.lose();
  logBet('Колесо фортуны',tot,pay,'сектор '+(NAMES[k]||k));
  S.wfLast.unshift(k);if(S.wfLast.length>50)S.wfLast.length=50;save();renderLast(true);
  W.busy=false;T.lock=false;$('#wf-spin').disabled=false;wfRoll()};
})();
