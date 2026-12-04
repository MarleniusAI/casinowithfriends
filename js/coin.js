/* =========================================================
   МОНЕТКА: угадайте сторону. Множитель после k угадок = 0.98 · 2^k (макс. 10 бросков).
   ========================================================= */
(()=>{
const MAX=10;
const C={side:'h',k:0,bet:0,state:'idle',busy:false,ang:0};
const coin=$('#cn-coin'),wrap=$('#cn-stage'),btn=$('#cn-btn'),more=$('#cn-more'),cash=$('#cn-cash'),msg=$('#cn-msg'),last=$('#cn-last');
const mult=k=>Math.floor(0.98*Math.pow(2,k)*100+1e-6)/100;   // ×1.96, ×3.92, ×7.84… — возврат 98% на любой длине серии
const payOf=k=>Math.floor(C.bet*mult(k)*100+1e-6)/100;
const lab=s=>s==='h'?'Орёл':'Решка';
function hist(){const a=S.cnLast||[];last.innerHTML=a.map(x=>`<span class="cn-dot ${x}">${x==='h'?'О':'Р'}</span>`).join('')}
function info(){const play=C.state==='play';
  $('#cn-mult').textContent=(C.k?mult(C.k):1).toFixed(2)+'×';
  $('#cn-next').textContent=play&&C.k<MAX?mult(C.k+1).toFixed(2)+'×':(C.state==='idle'||C.state==='over'?mult(1).toFixed(2)+'×':'—');
  $('#cn-win').textContent=play&&C.k?fmt(payOf(C.k)):'0';
  $('#cn-n').textContent=play?`${C.k} из ${MAX}`:'—';
  btn.style.display=play?'none':'';btn.disabled=C.busy;
  more.style.display=cash.style.display=play?'':'none';
  more.disabled=C.busy;cash.disabled=C.busy||!C.k;cash.textContent=C.k?`Забрать ${fmt(payOf(C.k))}`:'Забрать';
  $('#cn-bet').disabled=play;$('#cn-seg').classList.toggle('lock',C.busy)}
$$('#cn-seg button').forEach(b=>b.onclick=()=>{if(C.busy)return;SFX.click();$$('#cn-seg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');C.side=b.dataset.s});
function setAng(a,y){coin.style.transform=`translateY(${y}px) rotateY(${a}deg)`}
async function flip(res){C.busy=true;info();SFX.flip&&SFX.flip();
  const from=C.ang,turns=5,extra=((res==='h'?0:180)-(from%360)+360)%360,to=from+360*turns+extra,H=90;
  wrap.classList.add('fly');
  await tween(1200,e=>{const y=-Math.sin(Math.PI*e)*H;setAng(from+(to-from)*e,y)},t=>1-Math.pow(1-t,2));
  C.ang=to%360;setAng(C.ang,0);wrap.classList.remove('fly');wrap.classList.add('land');setTimeout(()=>wrap.classList.remove('land'),300);
  const a=S.cnLast||[];a.push(res);S.cnLast=a.slice(-20);save();hist();peekQ();C.busy=false}
async function toss(){if(C.state!=='play'||C.busy)return;
  const guess=C.side,res=C.q.shift();C.q.push(rint(2)===0?'h':'t');await flip(res);
  if(res===guess){C.k++;SFX.gem(C.k);FX.at(coin,14,{shape:'coin',speed:5,up:2});pop($('#cn-mult'));
    if(C.k>=MAX){payout();return}
    banner(msg,`${lab(res)}! Угадали: ×${mult(C.k).toFixed(2)}. Забрать или бросить ещё?`,'win');info()}
  else{C.state='over';SFX.lose();shake(wrap);banner(msg,`Выпала ${res==='h'?'Решка':'Орёл'}. Ставка проиграна`,'lose');
    logBet('Монетка',C.bet,0,`${C.k} угад., промах на ${C.k+1} броске`);info()}}
function payout(){const k=C.k,m=mult(k),pay=payOf(k);C.state='over';give(pay);SFX.coin();FX.at(cash.style.display==='none'?btn:cash,30,{shape:'coin',speed:7});
  banner(msg,k>=MAX?`Серия из ${MAX}! ×${m.toFixed(2)} = ${fmt(pay)}`:`Забрано ×${m.toFixed(2)} = ${fmt(pay)}`,'win');
  logBet('Монетка',C.bet,pay,`${k} угад., ×${m.toFixed(2)}`);info()}
btn.onclick=()=>{if(C.state==='play'||C.busy)return;const bet=getBet('cn');if(!canBet(bet))return;take(bet);SFX.chips();
  C.bet=bet;C.k=0;C.state='play';banner(msg,`Ставка принята. Ваш выбор: ${lab(C.side)}`,'');info();toss()};
more.onclick=toss;
cash.onclick=()=>{if(C.state==='play'&&C.k&&!C.busy)payout()};
// режим владельца: заранее бросаем очередь из MAX следующих монет (каждый бросок независим, 50/50)
C.q=Array.from({length:MAX},()=>rint(2)===0?'h':'t');
function peekQ(){peek('coin','Следующие броски:<br><b>'+C.q.map(x=>x==='h'?'О':'Р').join(' ')+'</b>')}
hist();info();setAng(0,0);peekQ();
})();
