'use strict';
/* В свёрнутой вкладке браузер почти останавливает обычные setTimeout (до 1 раза в минуту).
   Пока вкладка скрыта, таймеры идут через Web Worker — их браузер не замедляет, и онлайн-стол не «засыпает». */
(()=>{try{const src="const t=new Map();onmessage=e=>{const d=e.data;if(d[0])t.set(d[1],setTimeout(()=>{t.delete(d[1]);postMessage(d[1])},d[2]));else{clearTimeout(t.get(d[1]));t.delete(d[1])}}";
  const w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
  const nST=window.setTimeout.bind(window),nCT=window.clearTimeout.bind(window),cbs=new Map();let n=1e7;
  w.onmessage=e=>{const f=cbs.get(e.data);if(f){cbs.delete(e.data);try{f()}catch(err){console.error(err)}}};
  window.setTimeout=function(fn,ms,...a){if(!document.hidden||typeof fn!=='function')return nST(fn,ms,...a);const id=++n;cbs.set(id,()=>fn(...a));w.postMessage([1,id,+ms||0]);return id};
  window.clearTimeout=function(id){if(id>1e7){if(cbs.delete(id))w.postMessage([0,id])}else nCT(id)};
}catch(e){}})();
/* ======================= Утилиты ======================= */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fmt=n=>(+n).toLocaleString('ru-RU',{maximumFractionDigits:2});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const ease={
  linear:t=>t,outQuad:t=>1-(1-t)**2,outCubic:t=>1-(1-t)**3,outQuart:t=>1-(1-t)**4,outQuint:t=>1-(1-t)**5,
  inOut:t=>t<.5?2*t*t:1-(-2*t+2)**2/2,
  outBack:t=>{const c=1.70158;return 1+(c+1)*(t-1)**3+c*(t-1)**2}
};
function tween(dur,fn,e=ease.outCubic){return new Promise(res=>{const t0=performance.now();const f=now=>{const p=Math.min(1,(now-t0)/dur);fn(e(p),p);if(p<1)requestAnimationFrame(f);else res()};requestAnimationFrame(f)})}
function restartAnim(el,cls){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
const pop=el=>restartAnim(el,'pop');
const shake=el=>restartAnim(el,'shake');
function banner(el,text,cls=''){el.textContent=text;el.className='banner '+cls;if(text)restartAnim(el,'show')}
function shade(hex,p){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=p<0?0:255,t=Math.abs(p);r=Math.round((f-r)*t+r);g=Math.round((f-g)*t+g);b=Math.round((f-b)*t+b);return `rgb(${r},${g},${b})`}

/* ======================= Генератор случайных чисел ======================= */
// Криптографический ГСЧ браузера + отбраковка, чтобы не было смещения по модулю.
function rint(n){const lim=Math.floor(0x100000000/n)*n,a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=lim);return a[0]%n}
function rfloat(){const a=new Uint32Array(2);crypto.getRandomValues(a);return (a[0]*2**21+(a[1]>>>11))/2**53}
function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=rint(i+1);[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
function wpick(items){const tot=items.reduce((s,x)=>s+x.w,0);let r=rint(tot);for(const x of items){if(r<x.w)return x;r-=x.w}}
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);

/* ======================= Состояние ======================= */
const START=10000;
const freshState=()=>({bal:START,hist:[],st:{wager:0,won:0,games:0,best:0,bonus:0,bonusSum:0,dep:0,wd:0},per:{},bh:[START],daily:{last:null,streak:0},sound:true,voice:true,bank:null,pkStack:0,rlLast:[],bcRoad:[],wfLast:[],crLast:[],dcLast:[]});
let S=freshState();
try{const s=JSON.parse(localStorage.getItem('lvc_state'));if(s&&typeof s.bal==='number'){S=Object.assign(freshState(),s);S.st=Object.assign(freshState().st,s.st)}}catch(e){}
function save(){try{localStorage.setItem('lvc_state',JSON.stringify(S))}catch(e){}}
/* Общий сброс денег: при каждом новом RESET_ID у всех игроков баланс, банк и стек холдема
   возвращаются к стартовым (статистика и достижения остаются). Увеличьте число, чтобы сбросить снова. */
const RESET_ID=1;
if(S.reset!==RESET_ID){const was=S.reset!=null||S.st.games>0;S.bal=START;S.bh=[START];S.bank=null;S.pkStack=0;S.tour=null;S.tourSave=null;S.reset=RESET_ID;save();
  if(was)setTimeout(()=>toast('🔄 Балансы всех игроков сброшены до '+START.toLocaleString('ru-RU')),1200)}

/* ======================= Звук (синтез WebAudio, без файлов) ======================= */
const SFX=(()=>{
  let ctx=null,master=null,nb=null;
  function ac(){
    if(!S.sound)return null;
    if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctx=new A();master=ctx.createGain();master.gain.value=.55;const comp=ctx.createDynamicsCompressor();master.connect(comp).connect(ctx.destination);
      nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    if(ctx.state==='suspended')ctx.resume();return ctx}
  function tone(f,dur=.12,type='sine',vol=.2,when=0,to=0){const c=ac();if(!c)return;const t=c.currentTime+when,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(master);o.start(t);o.stop(t+dur+.05)}
  function noise(dur=.1,vol=.2,freq=2000,q=1,when=0,type='bandpass'){const c=ac();if(!c)return;const t=c.currentTime+when,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=nb;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(master);s.start(t,Math.random()*1.5);s.stop(t+dur+.05)}
  const dummy={set(){},stop(){}};
  function loop(freq=500,vol=.1,type='lowpass'){const c=ac();if(!c)return dummy;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=nb;s.loop=true;f.type=type;f.frequency.value=freq;g.gain.setValueAtTime(.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(vol,c.currentTime+.15);s.connect(f).connect(g).connect(master);s.start();
    return{set(v,fr){g.gain.setTargetAtTime(Math.max(v,.0001),c.currentTime,.05);if(fr)f.frequency.setTargetAtTime(fr,c.currentTime,.05)},stop(){g.gain.setTargetAtTime(.0001,c.currentTime,.06);s.stop(c.currentTime+.5)}}}
  function osc(freq=200,vol=.04,type='sawtooth'){const c=ac();if(!c)return dummy;const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=1800;g.gain.setValueAtTime(.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(vol,c.currentTime+.2);o.connect(f).connect(g).connect(master);o.start();
    return{set(fr){o.frequency.setTargetAtTime(fr,c.currentTime,.05)},stop(){g.gain.setTargetAtTime(.0001,c.currentTime,.05);o.stop(c.currentTime+.4)}}}
  const notes=(arr,step=.09,type='triangle',vol=.14,dur=.22)=>arr.forEach((f,i)=>tone(f,dur,type,vol,i*step));
  return{
    click:()=>tone(1200,.03,'square',.03),
    chip:()=>{noise(.06,.35,3500,2);tone(2600,.04,'triangle',.05)},
    chips:()=>{for(let i=0;i<4;i++)noise(.05,.25,3000+i*300,2,i*.045)},
    card:()=>noise(.09,.3,2200,.8),
    flip:()=>noise(.05,.22,4500,1.5),
    tick:(v=.25)=>noise(.025,v,5000,3),
    clack:()=>{noise(.04,.45,1800,4);tone(900+Math.random()*300,.03,'square',.03)},
    drop:()=>{tone(700,.08,'sine',.12,0,400);noise(.06,.3,2500,3)},
    reel:()=>{tone(110,.12,'square',.07);noise(.08,.35,900,1)},
    win:()=>notes([523,659,784,1047]),
    big:()=>{notes([523,659,784,1047,1319,1568,2093],.1,'triangle',.16,.3);notes([262,330,392,523],.22,'sine',.12,.7)},
    lose:()=>{tone(330,.18,'triangle',.07,0,250);tone(247,.3,'triangle',.07,.15,180)},
    boom:()=>{noise(.9,.8,300,.6,0,'lowpass');tone(90,.7,'sine',.5,0,30)},
    gem:(k=0)=>{const f=660*2**(Math.min(k,24)/12);tone(f,.18,'sine',.14);tone(f*1.5,.25,'triangle',.07,.06)},
    coin:()=>{tone(1976,.08,'square',.05);tone(2637,.3,'square',.05,.07)},
    suspense:()=>notes([392,415,440,466,494,523],.14,'sawtooth',.035,.16),
    shuffle:()=>{for(let i=0;i<10;i++)noise(.04,.2,2500+Math.random()*1500,1,i*.05)},
    loop,osc
  }
})();

/* ======================= Частицы (конфетти и монеты) ======================= */
const FX=(()=>{
  const cv=document.createElement('canvas');cv.className='fx';document.body.append(cv);const c=cv.getContext('2d');let P=[],run=false,W=0,H=0;
  function size(){const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;c.setTransform(d,0,0,d,0,0)}
  size();addEventListener('resize',size);
  const COLS=['#f5c542','#ff5560','#3ddc84','#4aa8ff','#c77dff','#ffffff'];
  function start(){if(!run){run=true;requestAnimationFrame(loop)}}
  function burst(x,y,n=60,o={}){for(let i=0;i<n;i++){const a=Math.random()*TAU,s=(o.speed||8)*(.35+Math.random());P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(o.up??4),g:o.g??.25,life:1,decay:.01+Math.random()*.012,size:(o.size||6)*(.6+Math.random()*.8),rot:Math.random()*6,vr:(Math.random()-.5)*.4,col:o.col||COLS[i%COLS.length],shape:o.shape||(Math.random()<.5?'rect':'circ')})}start()}
  function rain(n=150){for(let i=0;i<n;i++)P.push({x:Math.random()*W,y:-20-Math.random()*H*.8,vx:(Math.random()-.5)*2,vy:2+Math.random()*3,g:.1,life:1.4,decay:.004,size:8+Math.random()*7,rot:Math.random()*6,vr:(Math.random()-.5)*.3,shape:Math.random()<.6?'coin':'rect',col:COLS[i%COLS.length]});start()}
  function loop(){c.clearRect(0,0,W,H);P=P.filter(p=>p.life>0&&p.y<H+40);
    for(const p of P){p.vy+=p.g;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;p.life-=p.decay;c.save();c.globalAlpha=clamp(p.life*2,0,1);c.translate(p.x,p.y);c.rotate(p.rot);
      if(p.shape==='coin'){c.scale(Math.max(.15,Math.abs(Math.cos(p.rot*2))),1);c.beginPath();c.arc(0,0,p.size,0,TAU);c.fillStyle='#f5c542';c.fill();c.lineWidth=2;c.strokeStyle='#a87a00';c.stroke();c.beginPath();c.arc(0,0,p.size*.55,0,TAU);c.stroke()}
      else if(p.shape==='rect'){c.fillStyle=p.col;c.fillRect(-p.size/2,-p.size/4,p.size,p.size/2)}
      else{c.fillStyle=p.col;c.beginPath();c.arc(0,0,p.size/2,0,TAU);c.fill()}
      c.restore()}
    if(P.length)requestAnimationFrame(loop);else{run=false;c.clearRect(0,0,W,H)}}
  return{burst,rain,at(el,n,o){if(!el)return;const r=el.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,n,o)}}
})();

function floatText(el,text,cls=''){if(!el)return;const r=el.getBoundingClientRect();const d=document.createElement('div');d.className='floatx '+cls;d.textContent=text;d.style.left=(r.left+r.width/2)+'px';d.style.top=(r.top+r.height/2)+'px';document.body.append(d);setTimeout(()=>d.remove(),1500)}
// фишка перелетает от одного элемента к другому
function flyChip(a,b,col='#c99a00',delay=0){if(!a||!b)return;const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();const d=document.createElement('div');d.className='flychip';d.style.setProperty('--c',col);
  d.style.left=(ra.left+ra.width/2-12)+'px';d.style.top=(ra.top+ra.height/2-12)+'px';document.body.append(d);
  setTimeout(()=>{d.style.transform=`translate(${rb.left+rb.width/2-ra.left-ra.width/2}px,${rb.top+rb.height/2-ra.top-ra.height/2}px)`},20+delay);setTimeout(()=>d.remove(),540+delay)}
function toast(t,cls=''){const d=document.createElement('div');d.className='toast '+cls;d.textContent=t;$('#toasts').append(d);setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),300)},3000)}

function bigWin(pay,m){const o=$('#bigwin');$('#bw-title').textContent=m>=100?'ЭПИЧЕСКИЙ ВЫИГРЫШ':m>=30?'МЕГА ВЫИГРЫШ':'БОЛЬШОЙ ВЫИГРЫШ';$('#bw-sub').textContent='×'+fmt(Math.round(m*100)/100);
  o.classList.remove('on');void o.offsetWidth;o.classList.add('on');SFX.big();FX.rain(m>=30?220:130);FX.burst(innerWidth/2,innerHeight/2,120,{speed:13});
  const amt=$('#bw-amt');tween(1800,e=>amt.textContent=fmt(Math.floor(pay*e)),ease.outCubic).then(()=>amt.textContent=fmt(pay));
  clearTimeout(bigWin.t);bigWin.t=setTimeout(()=>o.classList.remove('on'),4000)}
$('#bigwin').onclick=()=>$('#bigwin').classList.remove('on');

/* ======================= Кошелёк ======================= */
let shownBal=S.bal;
/* фишки, выложенные на поле (рулетка, баккара, колесо), сразу уходят с баланса; при отмене — возвращаются */
const pendingBets=()=>BetTable.all.reduce((s,t)=>s+(t.lock?0:t.total()),0);
function renderBal(){S.bal=Math.round(S.bal*100)/100;const from=shownBal,to=Math.round((S.bal-pendingBets())*100)/100;shownBal=to;const el=$('#bal');if(Math.abs(to-from)<.005||document.hidden){++balTw;el.textContent=fmt(to);return}
  restartAnim($('#balbox'),to>from?'up':'down');$('#balbox').classList.remove(to>from?'down':'up');
  const id=++balTw;tween(650,e=>{if(id===balTw)el.textContent=fmt(Math.round(lerp(from,to,e)*100)/100)}).then(()=>{if(id===balTw)el.textContent=fmt(to)})}
let balTw=0;
function canBet(a){if(!(a>0)){toast('Укажите ставку больше нуля');return false}if(a>S.bal+1e-9){toast(S.tour?'Недостаточно турнирных фишек':'Недостаточно фишек. Загляните в бонусы 🎁');shake($('#balbox'));return false}return true}
function take(a){S.bal-=a;if(!S.tour)S.st.wager+=a;renderBal();save()}
function give(a){if(a<=0)return;S.bal+=a;if(!S.tour)S.st.won+=a;renderBal();save()}
function logBet(game,bet,pay,info,{quiet=false}={}){
  pay=Math.round(pay*100)/100;
  S.hist.unshift({t:Date.now(),game:(S.tour?'🏆 ':'')+game,bet,pay,info});if(S.hist.length>50)S.hist.length=50;
  if(!S.tour){S.st.games++;if(pay-bet>S.st.best)S.st.best=pay-bet;
  const g=S.per[game]||(S.per[game]={w:0,p:0,n:0});g.w+=bet;g.p+=pay;g.n++;
  S.bh.push(Math.round(S.bal));if(S.bh.length>300)S.bh.splice(0,S.bh.length-300)}
  save();
  if(pay>bet&&!quiet){const m=pay/bet;if(m>=10&&pay-bet>=200)bigWin(pay,m);else{SFX.win();floatText($('#balbox'),'+'+fmt(pay-bet))}}
  if(typeof renderProfile==='function'&&curPage==='profile')renderProfile();
}

/* ======================= Ставки: поле ввода ======================= */
$$('[data-betbox]').forEach(el=>{const id=el.dataset.betbox;el.outerHTML=`<div class="betbox"><label>Ставка</label><input type="number" id="${id}-bet" min="1" value="100"><button class="btn sm" data-b="${id}" data-op="h">½</button><button class="btn sm" data-b="${id}" data-op="d">×2</button><button class="btn sm" data-b="${id}" data-op="m">Макс</button></div>`});
document.addEventListener('click',e=>{const b=e.target.closest('[data-op]');if(!b)return;const i=$('#'+b.dataset.b+'-bet');if(i.disabled)return;let v=+i.value||0;v=b.dataset.op==='h'?Math.floor(v/2):b.dataset.op==='d'?v*2:Math.floor(S.bal);i.value=Math.max(1,Math.min(v,Math.floor(S.bal))||1);SFX.chip();pop(i)});
const getBet=id=>Math.floor(+$('#'+id+'-bet').value||0);

/* ======================= Фишки и игровой стол ======================= */
const CHIPS=[[10,'#2b7de9'],[50,'#e94b2b'],[100,'#2a2a2a'],[500,'#8e2be9'],[1000,'#c99a00'],[5000,'#0a8a5a']];
const chipLabel=v=>v>=1000?(Math.round(v/100)/10)+'K':Math.round(v);
function chipBar(el,def=100){let val=def;el.classList.add('chips');el.innerHTML=CHIPS.map(([v,c])=>`<div class="chip${v===def?' on':''}" data-chip="${v}" style="--c:${c}"><span>${chipLabel(v)}</span></div>`).join('');
  el.onclick=e=>{const c=e.target.closest('[data-chip]');if(!c)return;val=+c.dataset.chip;$$('.chip',el).forEach(x=>x.classList.toggle('on',x===c));SFX.chip()};return()=>val}
function chipBadge(v){const c=[...CHIPS].reverse().find(([x])=>x<=v)||CHIPS[0];const s=document.createElement('span');s.className='chipb';s.style.setProperty('--c',c[1]);s.textContent=chipLabel(v);return s}
function setBadge(el,v){$$(':scope>.chipb:not(.gone):not(.paid)',el).forEach(b=>b.remove());if(v>0)el.append(chipBadge(v))}
/* ---------- Честная игра: запрещённые сочетания ставок ----------
   Нельзя ставить одновременно на противоположные исходы (красное и чёрное, чёт и нечет…),
   закрывать все три дюжины/колонки и обкладывать почти всё поле — так «страхуются» от проигрыша. */
const BET_RULES={
  roulette:{opp:[['red','black'],['even','odd'],['low','high']],groups:[['d1','d2','d3','дюжины'],['c1','c2','c3','колонки']],maxNums:18},
  baccarat:{opp:[['P','B']]},
  wheel:{maxKeys:3}};
const BET_NAMES={red:'Красное',black:'Чёрное',even:'Чёт',odd:'Нечет',low:'1–18',high:'19–36',P:'Игрок',B:'Банкир'};
function betBlock(rule,keys,k){const R=BET_RULES[rule];if(!R)return null;const has=new Set(keys);if(has.has(k))return null;
  for(const[a,b]of R.opp||[])if((k===a&&has.has(b))||(k===b&&has.has(a)))return `Нельзя ставить одновременно на «${BET_NAMES[a]}» и «${BET_NAMES[b]}»`;
  for(const g of R.groups||[])if(g.slice(0,3).includes(k)&&g.slice(0,3).filter(x=>x!==k).every(x=>has.has(x)))return `Нельзя закрыть все три ${g[3]} сразу`;
  if(R.maxNums&&k[0]==='n'&&[...has].filter(x=>x[0]==='n').length>=R.maxNums)return `Не больше ${R.maxNums} отдельных чисел за одно вращение`;
  if(R.maxKeys&&has.size>=R.maxKeys)return `Не больше ${R.maxKeys} разных секторов за одно вращение`;
  return null}
class BetTable{
  constructor(root,sel,getChip){BetTable.all.push(this);this.root=root;this.sel=sel;this.getChip=getChip;this.bets={};this.stack=[];this.last=null;this.lock=false;this.onChange=null;
    root.addEventListener('click',e=>{const z=e.target.closest(sel);if(!z||this.lock)return;this.add(z.dataset.k,this.getChip())});
    root.addEventListener('contextmenu',e=>{const z=e.target.closest(sel);if(!z)return;e.preventDefault();if(!this.lock)this.removeKey(z.dataset.k)})}
  total(){return Object.values(this.bets).reduce((a,b)=>a+b,0)}
  changed(){this.onChange&&this.onChange();renderBal()}
  add(k,v){const bb=betBlock(this.rule,Object.keys(this.bets),k);if(bb){toast('🚫 '+bb);shake(this.el(k)||this.root);return}if(v>S.bal-pendingBets()+1e-9){toast('Недостаточно фишек');shake($('#balbox'));return}this.bets[k]=(this.bets[k]||0)+v;this.stack.push([k,v]);this.badge(k);SFX.chip();this.changed()}
  removeKey(k){if(!this.bets[k])return;delete this.bets[k];this.stack=this.stack.filter(s=>s[0]!==k);this.badge(k);SFX.click();this.changed()}
  undo(){if(this.lock)return;const s=this.stack.pop();if(!s)return;this.bets[s[0]]-=s[1];if(this.bets[s[0]]<=0)delete this.bets[s[0]];this.badge(s[0]);SFX.click();this.changed()}
  clear(){if(this.lock)return;for(const k in this.bets){const b=this.el(k)?.querySelector('.chipb');if(b){b.classList.add('gone');setTimeout(()=>b.remove(),550)}}this.bets={};this.stack=[];this.changed()}
  repeat(){if(this.lock||!this.last)return;const t=Object.values(this.last).reduce((a,b)=>a+b,0);if(t>S.bal-pendingBets()+this.total()+1e-9)return toast('Недостаточно фишек');this.bets={};this.stack=[];$$('.chipb',this.root).forEach(b=>b.remove());for(const[k,v]of Object.entries(this.last)){this.bets[k]=v;this.stack.push([k,v]);this.badge(k)}SFX.chips();this.changed()}
  el(k){return this.root.querySelector(`${this.sel}[data-k="${k}"]`)}
  badge(k){const e=this.el(k);if(e)setBadge(e,this.bets[k]||0)}
  settle(winKeys){for(const k in this.bets){const b=this.el(k)?.querySelector('.chipb');if(b){b.classList.add(winKeys.has(k)?'paid':'gone');setTimeout(()=>b.remove(),1000)}}this.bets={};this.stack=[];this.changed()}
}

BetTable.all=[];

/* ======================= Карты ======================= */
const SUITS=['♠','♥','♦','♣'],RANKS=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const newDeck=(n=1)=>{const d=[];for(let k=0;k<n;k++)for(const s of SUITS)for(const r of RANKS)d.push({r,s});return shuffle(d)};
const isRed=s=>s==='♥'||s==='♦';
function faceHTML(c){const court='JQK'.includes(c.r);return `<div class="cr tl">${c.r}<i>${c.s}</i></div>${court?`<div class="court"><b>${c.r}</b><i>${c.s}</i></div>`:`<div class="pip">${c.s}</div>`}<div class="cr br">${c.r}<i>${c.s}</i></div>`}
function makeCard(c,down=false){const d=document.createElement('div');d.className='card3d'+(down?' down':'');d.innerHTML=`<div class="inner"><div class="face front${c&&isRed(c.s)?' red':''}">${c?faceHTML(c):''}</div><div class="face back"></div></div>`;return d}
function setCardFace(el,c){const f=el.querySelector('.front');f.className='face front'+(isRed(c.s)?' red':'');f.innerHTML=faceHTML(c)}
// Карта вылетает из «башмака» (from), ложится и переворачивается.
/* карта «прилетает» в своё место из точки rect (откуда её взяли) */
function flyFrom(el,rect,{delay=0,rot=-10,cls='fly'}={}){if(!el||!rect)return;const b=el.getBoundingClientRect();
  el.style.setProperty('--fx',(rect.left+rect.width/2-b.left-b.width/2)+'px');el.style.setProperty('--fy',(rect.top+rect.height/2-b.top-b.height/2)+'px');
  el.style.setProperty('--fr',rot+'deg');el.style.setProperty('--fs',clamp(rect.width/(b.width||1),.55,1.1).toFixed(2));if(delay)el.style.animationDelay=delay+'ms';el.classList.add(cls)}
/* копии карт скользят от своих мест к цели (в «бито», в руку) и исчезают */
function ghostTo(els,target,{fade=true,dur=520}={}){if(!els.length||!target)return;const t=target.getBoundingClientRect();
  els.forEach((el,i)=>{const r=el.getBoundingClientRect();if(!r.width)return;const g=el.cloneNode(true);g.classList.remove('dk-new','fly','dealing');g.classList.add('ghost');
    Object.assign(g.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:0,zIndex:60,pointerEvents:'none',transition:`transform ${dur}ms cubic-bezier(.5,0,.3,1) ${i*45}ms,opacity ${dur}ms ease-in ${i*45}ms`});
    document.body.append(g);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{g.style.transform=`translate(${t.left+t.width/2-r.left-r.width/2}px,${t.top+t.height/2-r.top-r.height/2}px) rotate(${(i%2?1:-1)*(12+i*3)}deg) scale(.7)`;if(fade)g.style.opacity='0'}));
    setTimeout(()=>g.remove(),dur+i*45+80)})}
async function dealTo(box,c,{down=false,from=null}={}){
  const el=makeCard(c,true);box.append(el);
  if(from){const a=from.getBoundingClientRect(),b=el.getBoundingClientRect();el.style.setProperty('--fx',(a.left+a.width/2-b.left-b.width/2)+'px');el.style.setProperty('--fy',(a.top+a.height/2-b.top-b.height/2)+'px')}
  el.classList.add('dealing');SFX.card();await sleep(320);
  if(!down){el.classList.add('lift');el.classList.remove('down');SFX.flip();setTimeout(()=>el.classList.remove('lift'),480);await sleep(240)}
  return el}
async function sweep(...boxes){const cs=boxes.flatMap(b=>$$('.card3d',b));if(!cs.length)return;cs.forEach((c,i)=>{c.style.animationDelay=i*35+'ms';c.classList.add('sweep')});SFX.card();await sleep(520+cs.length*35);boxes.forEach(b=>b.innerHTML='')}

/* ======================= Навигация ======================= */
const GAMES=[
  {id:'online',ic:'🌐',n:'Онлайн с друзьями',d:'Холдем, блэкджек, рулетка и дурак за одним столом. Вход по паролю',tag:'P2P',g:['#1a3a8a','#06102e']},
  {id:'roulette',ic:'🎡',n:'Рулетка',d:'Европейская, одно зеро. Шарик катится по-настоящему',tag:'RTP 97,3%',g:['#8a1d2e','#2a0a12']},
  {id:'blackjack',ic:'🃏',n:'Блэкджек',d:'6 колод, 3:2, страховка, сплит',tag:'RTP ≈ 99,5%',g:['#0e7a44','#06301b']},
  {id:'holdem',ic:'♠️',n:'Техасский холдем',d:'Против 4 ИИ-соперников, живой дилер',tag:'Рейк 5%',g:['#0d5a3a','#031a10']},
  {id:'durak',ic:'🎴',n:'Дурак',d:'Подкидной или переводной, 36 или 52 карты. Есть онлайн',tag:'2 варианта',g:['#6a2a8a','#1c0a2a']},
  {id:'baccarat',ic:'👑',n:'Баккара',d:'Пунто банко, 8 колод, дорожка',tag:'RTP 98,9%',g:['#7a560e','#2a1c04']},
  {id:'slots',ic:'🍒',n:'Слоты',d:'5 линий, 3 барабана',tag:'RTP 94,8%',g:['#8a0e7a','#2a0425']},
  {id:'poker',ic:'🂡',n:'Видеопокер',d:'Jacks or Better 9/6',tag:'RTP ≈ 99,5%',g:['#0e428a','#04142a']},
  {id:'wheel',ic:'🎯',n:'Колесо фортуны',d:'Big Six, 54 сектора',tag:'RTP 76–89%',g:['#8a640e','#2a1f04']},
  {id:'keno',ic:'🔢',n:'Кено',d:'20 шаров из 80',tag:'RTP ≈ 93–95%',g:['#0e7a7a','#042a2a']},
  {id:'lotto',ic:'🎱',n:'Лото 6/45',d:'Лототрон и джекпот',tag:'RTP ≈ 60%',g:['#4a0e8a','#14042a']},
  {id:'crash',ic:'🚀',n:'Краш',d:'Заберите до взрыва',tag:'RTP 99%',g:['#8a300e','#2a0e04']},
  {id:'mines',ic:'💣',n:'Мины',d:'Найди алмазы, обойди мины',tag:'RTP 99%',g:['#1f5a6a','#08181f']},
  {id:'dice',ic:'🎲',n:'Дайс',d:'Больше / меньше',tag:'RTP 99%',g:['#4a4a62','#15151c']},
  {id:'plinko',ic:'🔻',n:'Плинко',d:'Шарик, штырьки и множители до ×620',tag:'NEW',g:['#8a0e4a','#2a0416']},
  {id:'limbo',ic:'🚀',n:'Лимбо',d:'Задай множитель — выпадет ли больше?',tag:'RTP 99%',g:['#0e5a8a','#04182a']},
  {id:'hilo',ic:'🃏',n:'Хай-Лоу',d:'Старше или младше? Цепочка множителей',tag:'RTP 98%',g:['#7a1d3a','#26080f']},
  {id:'tower',ic:'🗼',n:'Башня',d:'9 этажей, ловушки, рост множителя',tag:'RTP 98%',g:['#1c2a6b','#5a2a8f']},
  {id:'coin',ic:'🪙',n:'Монетка',d:'Орёл или решка, серия до ×1003',tag:'RTP 98%',g:['#7a4a06','#2a3a7a']},
  {id:'sicbo',ic:'🎲',n:'Сик-бо',d:'Три кости под крышкой: Малое/Большое, тройки, суммы',tag:'RTP 67–97%',g:['#a8141f','#3a0a0e']},
  {id:'war',ic:'⚔️',n:'Война карт',d:'Старшая карта берёт всё, при ничьей — война',tag:'RTP ~97,1%',g:['#7a1420','#1a232e']},
  {id:'race',ic:'🏇',n:'Скачки',d:'6 лошадей: победа или топ-2, фотофиниш',tag:'RTP 96%',g:['#2f9a43','#0a2a12']},
  {id:'mini',ic:'🎪',n:'Мини-игры',d:'Напёрстки и скретч-карта',tag:'RTP 96%',g:['#6a1b4d','#1b2a6a']}];
$('#nav').innerHTML='<button data-go="lobby" class="on">🏠 Лобби</button>'+GAMES.map(g=>`<button data-go="${g.id}">${g.ic} ${g.n}</button>`).join('')+'<button data-go="profile">👤 Профиль</button>';
const PAGES={};let curPage='lobby';
function go(p){if(!$('#p-'+p))p='lobby';if(PAGES[curPage]&&PAGES[curPage].hide)PAGES[curPage].hide();curPage=p;
  $$('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===p));
  $('#nav button.on')?.scrollIntoView({block:'nearest',inline:'center'});
  if(PAGES[p]&&PAGES[p].show)PAGES[p].show();window.scrollTo(0,0);try{history.replaceState(null,'','#'+p)}catch(e){}}
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){SFX.click();go(g.dataset.go)}});

/* ======================= Звук вкл/выкл ======================= */
function updSnd(){$('#snd-btn').textContent=S.sound?'🔊':'🔇'}
$('#snd-btn').onclick=()=>{S.sound=!S.sound;save();updSnd();SFX.click()};
updSnd();$('#bal').textContent=fmt(S.bal);
