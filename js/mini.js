/* =========================================================
   МИНИ-ИГРЫ: «Напёрстки» (×2.9, RTP 96.7%) и «Скретч-карта» (RTP ≈95.5%).
   ========================================================= */
(()=>{
/* ---------- вкладки ---------- */
$$('[data-mt]').forEach(b=>b.onclick=()=>{$$('[data-mt]').forEach(x=>x.classList.toggle('on',x===b));
  $('#mini-mn').hidden=b.dataset.mt!=='mn';$('#mini-sc').hidden=b.dataset.mt!=='sc';SFX.click()});

/* режим владельца: обе мини-игры делят одну плашку, поэтому собираем текст из двух частей */
const PK={mn:'',sc:''};
function peekMini(){peek('mini',(PK.mn?'Напёрстки: '+PK.mn:'')+(PK.mn&&PK.sc?'<br>':'')+(PK.sc?'Скретч: '+PK.sc:''))}
/* ---------- НАПЁРСТКИ ---------- */
const LV=[{n:10,ms:270},{n:14,ms:200},{n:18,ms:150},{n:24,ms:115}];
const MN={lvl:0,busy:false,pick:false,bet:0,cups:[],ballSlot:0};
const stage=$('#mini-stage'),goBtn=$('#mini-mn-go'),msg=$('#mini-mn-msg');
for(let i=0;i<3;i++){const c=document.createElement('div');c.className='mini-cup';c.innerHTML='<div class="mini-ball"></div><div class="mini-body"></div>';
  c.ps=i;c.hasBall=false;stage.appendChild(c);MN.cups.push(c);c.onclick=()=>choose(c)}
// режим владельца: заранее бросаем слот шарика и показываем его (слоты слева направо)
MN.next=null;
function preRollMn(){MN.next={target:rint(3),start:rint(3)};PK.mn='шарик в конце под стаканчиком <b>№'+(MN.next.target+1)+'</b> (слева направо)';peekMini()}
preRollMn();
const slotX=s=>{const W=stage.clientWidth,cw=MN.cups[0].offsetWidth;return s*W/3+(W/3-cw)/2};
function place(){MN.cups.forEach(c=>{c.style.transform=`translate(${slotX(c.ps)}px,0)`})}
function resetBall(){MN.cups.forEach(c=>{c.hasBall=false;c.classList.remove('win','chosen','pick')});const b=$$('.mini-ball',stage);b.forEach(x=>x.style.display='none')}
$$('[data-ml]').forEach(b=>b.onclick=()=>{if(MN.busy)return;MN.lvl=+b.dataset.ml;$$('[data-ml]').forEach(x=>x.classList.toggle('on',x===b));SFX.click()});
const cupAt=s=>MN.cups.find(c=>c.ps===s);
async function swap(pa,pb,ms){
  const A=cupAt(pa),B=cupAt(pb),xa=slotX(pa),xb=slotX(pb),arc=Math.min(46,34+Math.abs(pa-pb)*8);
  A.style.zIndex=3;B.style.zIndex=2;SFX.shuffle&&SFX.tick(.1);
  await tween(ms,e=>{const s=Math.sin(Math.PI*e);
    A.style.transform=`translate(${xa+(xb-xa)*e}px,${-arc*s}px)`;
    B.style.transform=`translate(${xb+(xa-xb)*e}px,${arc*.45*s}px)`},ease.inOut);
  A.ps=pb;B.ps=pa;A.style.zIndex=B.style.zIndex='';place();
}
function planSwaps(n,start,target){ // n перестановок; шарик в конце окажется в слоте target
  const sw=[];let p=start;
  for(let i=0;i<n-1;i++){const a=rint(3);let b=(a+1+rint(2))%3;sw.push([a,b]);if(p===a)p=b;else if(p===b)p=a}
  let last;
  if(p===target){const o=[0,1,2].filter(x=>x!==p);last=o}else last=[p,target];
  if(last[0]===p&&p!==target){}
  sw.push(last);return sw;
}
goBtn.onclick=async()=>{
  if(MN.busy)return;const bet=getBet('mn');if(!canBet(bet))return;
  MN.busy=true;MN.pick=false;goBtn.disabled=true;take(bet);MN.bet=bet;banner(msg,'');
  $('#mini-mn-bet').innerHTML=`На кону: <b>${fmt(bet)}</b> · угадаете — получите <b>${fmt(Math.round(bet*290)/100)}</b>`;$('#mini-mn-bet').classList.add('on');
  resetBall();MN.cups.forEach(c=>c.classList.remove('up'));place();await sleep(250);
  const target=MN.next.target;                // исход определён заранее: слот шарика в конце
  const start=MN.next.start;                  // начальный слот
  const holder=cupAt(start);holder.hasBall=true;holder.querySelector('.mini-ball').style.display='';
  holder.classList.add('up');SFX.card();await sleep(600);holder.classList.remove('up');SFX.card();await sleep(300);
  const lv=LV[MN.lvl],sw=planSwaps(lv.n,start,target);
  for(const [a,b] of sw){await swap(a,b,lv.ms)}
  if(cupAt(target).hasBall!==true){console.warn('mini: рассинхрон шарика')}
  banner(msg,'Где шарик? Выберите стаканчик','');MN.cups.forEach(c=>c.classList.add('pick'));MN.pick=true;
};
async function choose(c){
  if(!MN.pick)return;MN.pick=false;
  MN.cups.forEach(x=>x.classList.remove('pick'));c.classList.add('chosen');
  const win=c.hasBall;
  MN.cups.forEach(x=>x.classList.add('up'));SFX.flip();await sleep(450);
  const pay=win?Math.round(MN.bet*290)/100:0;
  if(win){c.classList.add('win');give(pay);FX.at(c,30,{speed:7})}else{SFX.lose();shake(stage)}
  banner(msg,win?`Угадали! Выигрыш ${fmt(pay)}`:'Не угадали — шарик под другим стаканчиком',win?'win':'lose');
  logBet('Напёрстки',MN.bet,pay,`${LV[MN.lvl].n} перестановок`);
  $('#mini-mn-bet').innerHTML=win?`Ставка <b>${fmt(MN.bet)}</b> → выигрыш <b class="pos">+${fmt(pay-MN.bet)}</b>`:`Ставка <b>${fmt(MN.bet)}</b> проиграна`;$('#mini-mn-bet').classList.remove('on');
  preRollMn();MN.busy=false;goBtn.disabled=false;goBtn.textContent='Ещё раз';
}

/* ---------- СКРЕТЧ-КАРТА ---------- */
const SYM=[['💎',50,.003],['7️⃣',20,.008],['🔔',10,.016],['🍀',5,.032],['🍒',2,.08],['🍋',1,.165]];
const SC={state:'idle',bet:0,win:null,cells:[],steps:0};
const cv=$('#mini-cv'),ctx=cv.getContext('2d'),cellsEl=$('#mini-cells'),buyBtn=$('#mini-sc-buy'),allBtn=$('#mini-sc-all'),smsg=$('#mini-sc-msg');
$('#mini-pay').innerHTML=SYM.map(s=>`<div class="pr" data-s="${s[0]}"><span>${s[0]} ${s[0]} ${s[0]}</span><b>×${s[1]}${s[1]===1?' (возврат)':''}</b></div>`).join('');
function drawCover(){
  ctx.globalCompositeOperation='source-over';
  const g=ctx.createLinearGradient(0,0,330,330);g.addColorStop(0,'#c9ced6');g.addColorStop(.5,'#8d95a1');g.addColorStop(1,'#bfc5ce');
  ctx.fillStyle=g;ctx.fillRect(0,0,330,330);
  for(let i=0;i<900;i++){ctx.fillStyle=`rgba(${rint(2)?255:60},${rint(2)?255:60},${rint(2)?255:60},.07)`;ctx.fillRect(rint(330),rint(330),2,2)}
  ctx.fillStyle='rgba(40,45,55,.55)';ctx.font='bold 26px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('СТИРАЙ',165,150);ctx.font='38px sans-serif';ctx.fillText('🪙',165,200);
}
function genCard(){
  const r=rfloat();let acc=0,win=null;                 // исход определён заранее
  for(const s of SYM){acc+=s[2];if(r<acc){win=s;break}}
  let cells;
  if(win){
    const others=shuffle(SYM.filter(s=>s!==win).flatMap(s=>[s[0],s[0]])).slice(0,6);
    cells=shuffle([win[0],win[0],win[0],...others]);
  }else cells=shuffle(SYM.flatMap(s=>[s[0],s[0]])).slice(0,9);
  return {win,cells};
}
// режим владельца: заранее генерируем следующую карту и показываем, что на ней
function preRollSc(){SC.next=genCard();const w=SC.next.win;
  PK.sc=(w?w[0]+w[0]+w[0]+' ×'+w[1]:'ничего не совпадёт')+'<br>'+[0,3,6].map(i=>SC.next.cells.slice(i,i+3).join('')).join('<br>');peekMini()}
preRollSc();
function newCard(){
  const bet=getBet('sc');if(!canBet(bet))return;
  take(bet);SC.bet=bet;SC.state='play';SC.steps=0;
  const c=SC.next;SC.next=null;SC.win=c.win;SC.cells=c.cells;
  cellsEl.innerHTML=c.cells.map(s=>`<div class="mini-cell" data-s="${s}">${s}</div>`).join('');
  $$('.pr',$('#mini-pay')).forEach(x=>x.classList.remove('hit'));
  cv.classList.remove('gone');drawCover();banner(smsg,'');
  buyBtn.disabled=true;allBtn.disabled=false;SFX.chip();
}
buyBtn.onclick=()=>{if(SC.state==='play')return;newCard()};
function scratch(e){
  if(SC.state!=='play')return;
  const r=cv.getBoundingClientRect(),k=330/r.width;
  ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc((e.clientX-r.left)*k,(e.clientY-r.top)*k,22,0,7);ctx.fill();
  if(++SC.steps%6===0)checkClear();
}
let last=null,down=false;
cv.addEventListener('pointerdown',e=>{down=true;cv.setPointerCapture(e.pointerId);last=null;scratch(e)});
cv.addEventListener('pointermove',e=>{if(!down)return;
  if(last){const n=Math.ceil(Math.hypot(e.clientX-last.x,e.clientY-last.y)/10);for(let i=1;i<n;i++)scratch({clientX:last.x+(e.clientX-last.x)*i/n,clientY:last.y+(e.clientY-last.y)*i/n})}
  scratch(e);last={x:e.clientX,y:e.clientY}});
const up=()=>{down=false;last=null;if(SC.state==='play')checkClear()};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function checkClear(){
  const d=ctx.getImageData(0,0,330,330).data;let tot=0,clr=0;
  for(let y=0;y<330;y+=5)for(let x=0;x<330;x+=5){tot++;if(d[(y*330+x)*4+3]<40)clr++}
  if(clr/tot>=.55)finish();
}
allBtn.onclick=()=>{if(SC.state==='play')finish()};
function finish(){
  if(SC.state!=='play')return;SC.state='done';allBtn.disabled=true;cv.classList.add('gone');
  const w=SC.win,pay=w?SC.bet*w[1]:0;
  $$('.mini-cell',cellsEl).forEach(c=>{if(w&&c.dataset.s===w[0])c.classList.add('hit');else c.classList.add('dim')});
  if(w){$$('.pr',$('#mini-pay')).find(x=>x.dataset.s===w[0]).classList.add('hit')}
  if(pay>0){give(pay);if(pay>SC.bet)FX.at(cellsEl,30,{speed:7})}else{SFX.lose()}
  banner(smsg,!w?'Ничего не совпало':pay>SC.bet?`Выигрыш ${fmt(pay)} (×${w[1]})`:`${w[0]}×3 — возврат ставки`,pay>SC.bet?'win':'lose');
  logBet('Скретч-карта',SC.bet,pay,w?`${w[0]}×3`:'нет совпадений');
  preRollSc();buyBtn.disabled=false;buyBtn.textContent='Новая карта';
}
drawCover();cellsEl.innerHTML=Array(9).fill('<div class="mini-cell">❔</div>').join('');
window.addEventListener('resize',place);
PAGES.mini={show(){place()},hide(){}};
place();
})();
