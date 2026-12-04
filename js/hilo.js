/* =========================================================
   ХАЙ-ЛОУ: бесконечная колода. Угадайте: следующая карта старше или равна («≥»)
   либо младше или равна («≤»). Шанс «≥» = (15−v)/13, «≤» = (v−1)/13 (A=14).
   Множитель шага = 0.98/шанс, итог — произведение шагов. RTP 98% на шаг.
   Пропуск карты: до 3 раз за раунд, множитель не меняется.
   ========================================================= */
(()=>{
const MAXSKIP=3;
const H={on:false,busy:false,bet:0,mult:1,steps:0,skips:0,cur:null};
S.hlLast=S.hlLast||[];
const stage=$('#hl-stage'),ribbon=$('#hl-ribbon');
const rv=c=>RANKS.indexOf(c.r)+2;
const roll=()=>({r:RANKS[rint(13)],s:SUITS[rint(4)]});
// режим владельца: следующая карта бросается заранее; draw() отдаёт её и сразу бросает новую
let nextC=roll();const showNext=()=>peek('hilo','Следующая карта: <b>'+nextC.r+nextC.s+'</b>');
const draw=()=>{const c=nextC;nextC=roll();showNext();return c};
showNext();
const chUp=v=>(15-v)/13, chDn=v=>(v-1)/13;
const fm=x=>x>=100?x.toFixed(1):x.toFixed(2);
function stepMult(ch){return ch>0?0.98/ch:0}
function renderLast(fresh){$('#hl-last').innerHTML=S.hlLast.slice(0,20).map((r,i)=>`<span class="hc${fresh&&!i?' in':''}" style="color:${r.w?'#3ddc84':'#ff7a80'}">${r.w?'×'+fm(r.m):'✕'}</span>`).join('')}
renderLast(false);
function showBtns(){
  const up=$('#hl-up'),dn=$('#hl-dn');
  if(!H.cur||!H.on){up.disabled=dn.disabled=true;$('#hl-up-i').textContent=$('#hl-dn-i').textContent='—';}
  else{const v=rv(H.cur),cu=chUp(v),cd=chDn(v);
    $('#hl-up-i').textContent=`${(cu*100).toFixed(1)}% · ×${fm(stepMult(cu))}`;
    $('#hl-dn-i').textContent=`${(cd*100).toFixed(1)}% · ×${fm(stepMult(cd))}`;
    up.disabled=H.busy||cu<=0||cu>=1;dn.disabled=H.busy||cd<=0||cd>=1}
  const sk=$('#hl-skip');sk.disabled=!H.on||H.busy||H.skips>=MAXSKIP;sk.textContent=`⏭ Пропустить карту (${MAXSKIP-H.skips})`;
  const co=$('#hl-cash');co.hidden=!(H.on&&H.steps>0);co.disabled=H.busy;
  co.textContent=`💰 Забрать ×${fm(H.mult)} (${fmt(Math.floor(H.bet*H.mult*100)/100)})`;
  $('#hl-go').hidden=H.on;$('#hl-go').disabled=H.busy;
  $('#hl-mult').textContent='×'+fm(H.mult);$('#hl-steps').textContent=H.steps;
  $('#hl-next').textContent=H.on?fmt(Math.floor(H.bet*H.mult*100)/100):'—'}
function mini(c){const m=makeCard(c,false);m.classList.add('hl-mini');ribbon.append(m);ribbon.scrollLeft=ribbon.scrollWidth;return m}
async function place(c,first){
  // новая карта въезжает и переворачивается
  stage.innerHTML='';const el=makeCard(c,true);el.classList.add('hl-big');stage.append(el);
  el.classList.add('dealing');SFX.card();await sleep(340);el.classList.remove('down');SFX.flip();await sleep(260);return el}
$('#hl-go').onclick=async()=>{if(H.on||H.busy)return;const bet=getBet('hl');if(!canBet(bet))return;
  H.busy=true;H.on=true;H.bet=bet;H.mult=1;H.steps=0;H.skips=0;take(bet);
  ribbon.innerHTML='';banner($('#hl-msg'),'');showBtns();
  H.cur=draw();await place(H.cur,true);mini(H.cur);H.busy=false;showBtns()};
async function end(win,info){
  const pay=win?Math.floor(H.bet*H.mult*100)/100:0;H.on=false;
  if(win){give(pay);FX.at($('#hl-stage'),30,{speed:7})}else{SFX.lose();shake(stage)}
  banner($('#hl-msg'),win?`Выигрыш ${fmt(pay)} (×${fm(H.mult)})`:`Не угадали — ставка сгорела`,win?'win':'lose');
  logBet('Хай-Лоу',H.bet,pay,info);
  S.hlLast.unshift({w:win,m:H.mult});if(S.hlLast.length>30)S.hlLast.length=30;save();renderLast(true);
  H.busy=false;showBtns()}
async function guess(dir){
  if(!H.on||H.busy)return;H.busy=true;showBtns();
  const old=H.cur,v=rv(old),ch=dir>0?chUp(v):chDn(v);if(ch<=0){H.busy=false;showBtns();return}
  const nc=draw(),nv=rv(nc),ok=dir>0?nv>=v:nv<=v;
  SFX.suspense&&SFX.suspense();
  await place(nc,false);
  const m=mini(nc);H.cur=nc;
  if(ok){H.mult*=stepMult(ch);H.steps++;SFX.win();m.classList.add('glow');pop($('#hl-mult'));
    H.busy=false;showBtns()}
  else{m.classList.add('hl-bad');await end(false,`${old.r}${old.s} → ${nc.r}${nc.s} (${dir>0?'≥':'≤'}), шагов: ${H.steps}`)}}
$('#hl-up').onclick=()=>guess(1);
$('#hl-dn').onclick=()=>guess(-1);
$('#hl-skip').onclick=async()=>{if(!H.on||H.busy||H.skips>=MAXSKIP)return;H.busy=true;H.skips++;showBtns();
  H.cur=draw();await place(H.cur,false);const m=mini(H.cur);m.classList.add('hl-skipped');H.busy=false;showBtns()};
$('#hl-cash').onclick=async()=>{if(!H.on||H.busy||H.steps<1)return;H.busy=true;await end(true,`Забрал ×${fm(H.mult)} за ${H.steps} шаг(ов)`)};
showBtns();
PAGES.hilo={show(){},hide(){}};
})();
