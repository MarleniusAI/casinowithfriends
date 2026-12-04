/* =========================================================
   СИК-БО: три кости под крышкой, таблица ставок.
   ========================================================= */
(()=>{
const SB={busy:false,next:null};S.sbHist=S.sbHist||[];
const E={tray:$('#sb-tray'),lid:$('#sb-lid'),dice:$$('#sb-tray .sbd'),msg:$('#sb-msg'),roll:$('#sb-roll'),sum:$('#sb-sum')};
const getChip=chipBar($('#sb-chips'),100);
const T=new BetTable($('#sb-zones'),'.zone',getChip);
T.onChange=()=>$('#sb-total').textContent=fmt(T.total());
$('#sb-undo').onclick=()=>T.undo();$('#sb-clear').onclick=()=>T.clear();$('#sb-repeat').onclick=()=>T.repeat();

/* выплаты по сумме (коэффициент «к одному») */
const SUMPAY={4:50,5:18,6:14,7:12,8:8,9:6,10:6,11:6,12:6,13:8,14:12,15:14,16:18,17:50};
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const faceHTML=v=>Array.from({length:9},(_,i)=>`<i${PIPS[v].includes(i)?' class="p"':''}></i>`).join('');
const setFace=(el,v)=>{el.dataset.v=v;el.innerHTML=faceHTML(v)};
const roll=()=>[(rint(6)+1),(rint(6)+1),(rint(6)+1)];

/* Подсчёт выплаты: возвращает {pay, wins:Set, lines} (pay включает возврат ставки) */
function settleBets(d,bets){
  const s=d[0]+d[1]+d[2],trip=d[0]===d[1]&&d[1]===d[2],wins=new Set();let pay=0;
  const win=(k,mult)=>{if(!bets[k])return;pay+=bets[k]*(mult+1);wins.add(k)};
  if(!trip){
    if(s>=4&&s<=10)win('sm',1);
    if(s>=11&&s<=17)win('bg',1);
    win(s%2?'od':'ev',1);
  }
  if(trip){win('t'+d[0],150);win('a3',24)}
  for(let v=1;v<=6;v++){
    const c=d.filter(x=>x===v).length;
    if(c>=2)win('d'+v,8);
    if(c>=1)win('n'+v,c);
  }
  if(s>=4&&s<=17)win('s'+s,SUMPAY[s]);
  return{s,trip,pay,wins};
}

/* Режим владельца: бросок рассчитывается заранее и показывается до ставок */
function prepare(){SB.next=roll();const d=SB.next,s=d[0]+d[1]+d[2],trip=d[0]===d[1]&&d[1]===d[2];
  peek('sicbo',`Кости: <b>${d.join(' · ')}</b><br>Сумма ${s} — ${trip?'<b>тройка</b> (Малое/Большое проигрывают)':(s<=10?'Малое':'Большое')+', '+(s%2?'нечёт':'чёт')}`)}

function renderHist(fresh){const H=S.sbHist.slice(-14);
  $('#sb-hist').innerHTML=H.map((r,i)=>{const s=r[0]+r[1]+r[2],t=r[0]===r[1]&&r[1]===r[2];
    return `<div class="sbh${t?' trip':''}${fresh&&i===H.length-1?' new':''}"><span>${r.map(v=>'⚀⚁⚂⚃⚄⚅'[v-1]).join('')}</span><b>${s}</b><small>${t?'тройка':s<=10?'Малое':'Большое'}</small></div>`}).join('')||'<p class="sub">Бросков пока нет</p>';
  const hs=$('#sb-hist');hs.scrollLeft=hs.scrollWidth}
renderHist(false);

async function reveal(d){
  E.dice.forEach(x=>{x.classList.remove('rolling','land','glow');setFace(x,1)});E.sum.textContent='';
  E.lid.classList.remove('open');E.lid.classList.add('shake');SFX.chips();
  await sleep(1100);E.lid.classList.remove('shake');
  E.lid.classList.add('open');SFX.flip();
  await sleep(350);
  E.dice.forEach((x,i)=>{x.classList.add('rolling');x.style.setProperty('--r',(i%2?-1:1)*(540+i*90)+'deg')});
  const t0=performance.now(),dur=1000;
  while(performance.now()-t0<dur){E.dice.forEach(x=>setFace(x,(rint(6)+1)));await sleep(70)}
  for(let i=0;i<3;i++){
    const x=E.dice[i];x.classList.remove('rolling');setFace(x,d[i]);x.classList.add('land');SFX.card();await sleep(200)}
}

E.roll.onclick=async()=>{if(SB.busy)return;const total=T.total();if(!total){toast('Поставьте фишки на поле');shake($('#sb-zones'));return}if(!canBet(total))return;
  SB.busy=true;T.lock=true;E.roll.disabled=true;take(total);T.last={...T.bets};SFX.chips();banner(E.msg,'');
  const d=SB.next||roll();SB.next=null;const bets=T.bets;
  $$('#sb-zones .zone.win').forEach(z=>z.classList.remove('win'));
  await reveal(d);
  const r=settleBets(d,bets);
  E.sum.innerHTML=`Сумма <b>${r.s}</b>`+(r.trip?' · тройка!':'');pop(E.sum);
  if(r.trip)E.dice.forEach(x=>x.classList.add('glow'));
  for(const k of r.wins){const z=T.el(k);if(z){z.classList.add('win');setTimeout(()=>z.classList.remove('win'),2600)}}
  T.settle(r.wins);
  const net=r.pay-total;
  banner(E.msg,`${d.join(' · ')} = ${r.s}`+(r.trip?' · тройка':'')+(net>0?` · +${fmt(net)}`:net<0?` · −${fmt(-net)}`:' · в ноль'),net>0?'win':net<0?'lose':'push');
  if(r.pay)give(r.pay);if(net<0)SFX.lose();
  logBet('Сик-бо',total,r.pay,`${d.join('-')} (${r.s})`);
  S.sbHist.push(d);if(S.sbHist.length>100)S.sbHist.splice(0,S.sbHist.length-100);save();renderHist(true);
  SB.busy=false;T.lock=false;E.roll.disabled=false;prepare()};
E.dice.forEach(x=>setFace(x,(rint(6)+1)));
prepare();
})();
