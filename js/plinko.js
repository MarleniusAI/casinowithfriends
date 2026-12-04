/* =========================================================
   ПЛИНКО: шарик падает через пирамиду штырьков и попадает в ячейку
   с множителем. На каждом штырьке — 50/50 влево или вправо, поэтому
   центр выпадает часто, а края — редко. 8–16 рядов, три уровня риска.
   ========================================================= */
(()=>{
const RISK={low:[10,2,'Низкий'],mid:[80,2.3,'Средний'],high:[1000,2.6,'Высокий']};
const ROWS=[8,10,12,14,16];
const C=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r};
const nice=v=>v>=100?Math.round(v/10)*10:v>=10?Math.round(v):v>=1?Math.round(v*10)/10:Math.max(.1,Math.round(v*20)/20);
/* таблица выплат: чем дальше от центра, тем больше; подгоняется так, чтобы возврат был ≈98,5% */
const TB={};
function table(n,risk){const id=n+risk;if(TB[id])return TB[id];const[A,p]=RISK[risk],P=k=>C(n,k)/2**n,raw=[];
  for(let k=0;k<=n;k++){const d=Math.abs(k-n/2)/(n/2);raw.push(Math.pow(A,Math.pow(d,p)))}
  const ev=raw.reduce((s,v,k)=>s+v*P(k),0);let best=null;
  for(let s=.9;s<1.1;s+=.0005){const m=raw.map(v=>nice(v*s*.985/ev)),r=m.reduce((a,v,k)=>a+v*P(k),0);if(r<=.99&&(!best||Math.abs(r-.985)<Math.abs(best.r-.985)))best={m,r}}
  return TB[id]=best}

const PL={rows:S.plRows||12,risk:S.plRisk||'mid',balls:[],flash:{},slotHit:{},last:S.plLast||[]};
const cv=$('#pl-canvas'),c=cv.getContext('2d');let W=760,H=640,dpr=1;
function fit(){dpr=Math.min(2,devicePixelRatio||1);const w=cv.clientWidth||760;W=760;H=640;cv.width=W*dpr;cv.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0)}
function geo(){const n=PL.rows,g=W/(n+3),top=48,gy=(H-top-86)/n;return{n,g,top,gy,cx:W/2,pr:Math.max(3,g*.1),br:g*.22,slotY:top+n*gy+8}}
function slotCol(k,n){const d=Math.abs(k-n/2)/(n/2);const h=50-50*d,l=52-6*d;return`hsl(${h},95%,${l}%)`}

function draw(now){const G=geo(),m=table(PL.rows,PL.risk).m;c.clearRect(0,0,W,H);
  // штырьки
  for(let i=0;i<G.n;i++)for(let j=0;j<i+3;j++){const x=G.cx+(j-(i+2)/2)*G.g,y=G.top+i*G.gy,f=PL.flash[i+':'+j],a=f?Math.max(0,1-(now-f)/350):0;
    if(a){c.beginPath();c.arc(x,y,G.pr*3.2,0,7);c.fillStyle=`rgba(255,216,77,${a*.35})`;c.fill()}
    c.beginPath();c.arc(x,y,G.pr,0,7);c.fillStyle=a?'#ffe48a':'#dfe6ff';c.fill()}
  // ячейки с множителями
  const sw=G.g-4,sh=34;c.textAlign='center';c.textBaseline='middle';c.font=`800 ${Math.min(15,G.g*.33)}px system-ui,sans-serif`;
  for(let k=0;k<=G.n;k++){const x=G.cx+(k-G.n/2)*G.g,h=PL.slotHit[k],a=h?Math.max(0,1-(now-h)/450):0,y=G.slotY+a*6;
    c.fillStyle=slotCol(k,G.n);c.beginPath();c.roundRect(x-sw/2,y,sw,sh,6);c.fill();
    c.fillStyle='rgba(0,0,0,.28)';c.fillRect(x-sw/2+2,y+sh-5,sw-4,3);
    const v=m[k];c.fillStyle='#1a1000';c.fillText((v>=100?v:v>=10?v:v)+'×',x,y+sh/2-1)}
  // шарики
  for(const b of PL.balls){const p=ballPos(b,now,G);c.beginPath();c.arc(p.x,p.y,G.br,0,7);const gr=c.createRadialGradient(p.x-G.br*.35,p.y-G.br*.35,1,p.x,p.y,G.br);
    gr.addColorStop(0,'#fff6c8');gr.addColorStop(1,'#f5a400');c.fillStyle=gr;c.fill()}}
/* положение шарика: прыжок от штырька к штырьку по дуге */
const ROW_MS=115;
function ballPos(b,now,G){const t=(now-b.t0)/ROW_MS,i=Math.floor(t),f=t-i;
  const xAt=r=>G.cx+(b.k[r]-r/2)*G.g,yAt=r=>G.top+r*G.gy-G.pr-G.br;
  if(i<0)return{x:G.cx,y:yAt(0)-40*(1+t)};
  if(i>=G.n){const x=xAt(G.n),y=Math.min(G.slotY-G.br+4,yAt(G.n-1)+G.gy*(1+(t-G.n)));return{x,y}}
  const x0=xAt(i),x1=xAt(i+1),y0=yAt(i),y1=yAt(i)+G.gy;
  return{x:x0+(x1-x0)*f,y:y0+(y1-y0)*f*f-G.gy*.55*f*(1-f)}}
let raf=0;
function loop(now){raf=0;const G=geo();
  for(const b of PL.balls.slice()){const t=(now-b.t0)/ROW_MS,i=Math.floor(t);
    if(i>=0&&i<G.n&&b.hit<i){b.hit=i;const j=b.k[i]-i/2+(i+2)/2;PL.flash[i+':'+Math.round(j)]=now;SFX.tick(.05)}
    if(t>=G.n+.6){PL.balls.splice(PL.balls.indexOf(b),1);land(b,now)}}
  draw(now);if(PL.balls.length||Object.values(PL.slotHit).some(h=>now-h<450)||Object.values(PL.flash).some(h=>now-h<350))raf=requestAnimationFrame(loop)}
const kick=()=>{if(!raf)raf=requestAnimationFrame(loop)};

// режим владельца: заранее бросаем 16 шагов влево/вправо (хватит для любых рядов) и показываем итоговую ячейку
function rollBits(){PL.bits=Array.from({length:16},()=>Math.random()<.5?1:0);peekPl()}
function peekPl(){let k=0;for(let r=0;r<PL.rows;r++)k+=PL.bits[r];peek('plinko','Шарик упадёт в ячейку <b>№'+(k+1)+'</b> из '+(PL.rows+1)+': <b>×'+table(PL.rows,PL.risk).m[k]+'</b>')}
function drop(){const bet=getBet('pl');if(!canBet(bet))return false;take(bet);SFX.chip();
  // путь задаётся заранее: k[r] — сколько раз шарик ушёл вправо до ряда r
  const k=[0];for(let r=0;r<PL.rows;r++)k.push(k[r]+PL.bits[r]);rollBits();
  PL.balls.push({bet,k,rows:PL.rows,risk:PL.risk,t0:performance.now(),hit:-1});lockUI();kick();return true}
function land(b,now){const n=b.rows,k=b.k[n],mult=table(n,b.risk).m[k],pay=Math.round(b.bet*mult*100)/100;PL.slotHit[k]=now;
  if(pay>0)give(pay);logBet('Плинко',b.bet,pay,`${n} рядов, ${RISK[b.risk][2].toLowerCase()} риск: ×${mult}`,{quiet:true});
  if(mult>=1){SFX.win();floatText($('#pl-wrap'),'+'+fmt(pay))}else SFX.tick(.12);
  if(mult>=10)FX.at($('#pl-wrap'),Math.min(120,20+mult),{speed:7});
  PL.last.unshift({m:mult,k,n});if(PL.last.length>14)PL.last.length=14;S.plLast=PL.last;save();renderLast();lockUI()}
function renderLast(){$('#pl-last').innerHTML=PL.last.map(r=>`<span class="pl-h" style="background:${slotCol(r.k,r.n)}">${r.m}×</span>`).join('')}
function lockUI(){const busy=PL.balls.length>0;$$('#pl-rows button,#pl-risk button').forEach(b=>b.disabled=busy);$('#pl-note').textContent=busy?'Ряды и риск можно сменить, когда упадут все шарики':''}
function info(){const t=table(PL.rows,PL.risk),m=t.m;$('#pl-info').innerHTML=`Возврат <b>${(t.r*100).toFixed(1)}%</b> · максимум <b>×${m[0]}</b> · центр ×${m[PL.rows/2]}`}
function seg(){$$('#pl-rows button').forEach(b=>b.classList.toggle('on',+b.dataset.r===PL.rows));$$('#pl-risk button').forEach(b=>b.classList.toggle('on',b.dataset.k===PL.risk))}

$('#pl-rows').innerHTML=ROWS.map(r=>`<button data-r="${r}">${r}</button>`).join('');
$('#pl-risk').innerHTML=Object.entries(RISK).map(([k,v])=>`<button data-k="${k}" data-tip="${k==='low'?'Выплаты ровнее: проигрыш маленький, но и большие множители скромнее.':k==='mid'?'Золотая середина между частыми мелкими и редкими крупными выигрышами.':'В центре почти всё сгорает, зато на краях множители огромные.'}">${v[2]}</button>`).join('');
$('#pl-rows').onclick=e=>{const b=e.target.closest('[data-r]');if(!b||PL.balls.length)return;PL.rows=S.plRows=+b.dataset.r;save();seg();info();peekPl();draw(performance.now());SFX.click()};
$('#pl-risk').onclick=e=>{const b=e.target.closest('[data-k]');if(!b||PL.balls.length)return;PL.risk=S.plRisk=b.dataset.k;save();seg();info();peekPl();draw(performance.now());SFX.click()};
$('#pl-drop').onclick=()=>drop();
$('#pl-drop10').onclick=async()=>{const b=$('#pl-drop10');if(b.disabled)return;b.disabled=true;for(let i=0;i<10;i++){if(!drop())break;await sleep(170)}b.disabled=false};
seg();info();renderLast();fit();rollBits();
PAGES.plinko={show(){fit();draw(performance.now())}};
})();
