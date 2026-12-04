/* =========================================================
   БАШНЯ: 9 этажей. Множитель после k этажей = 0.98 / p^k, p = безопасные/все плиты.
   ========================================================= */
(()=>{
const FL=9,DIFF={easy:{n:4,t:1},mid:{n:3,t:1},hard:{n:2,t:1},ext:{n:3,t:2}};
const T={d:'easy',traps:[],picks:[],cur:0,bet:0,state:'idle'};
const root=$('#tw-tower'),btn=$('#tw-btn'),cash=$('#tw-cash'),msg=$('#tw-msg');
const mult=(k,d=T.d)=>{const c=DIFF[d],p=(c.n-c.t)/c.n;return Math.floor(0.98/Math.pow(p,k)*100+1e-9)/100};
const payOf=k=>Math.floor(T.bet*mult(k)*100+1e-9)/100;
// режим владельца: заранее раскладываем ловушки по этажам и показываем безопасные плиты (нумерация слева направо)
function preRoll(){const c=DIFF[T.d],traps=range(0,FL-1).map(()=>new Set(shuffle(range(0,c.n-1)).slice(0,c.t)));T.pre={d:T.d,traps};
  peek('tower','Безопасные плиты:<br>'+range(0,FL-1).reverse().map(f=>'Эт.'+(f+1)+': <b>'+range(0,c.n-1).filter(i=>!traps[f].has(i)).map(i=>i+1).join(', ')+'</b>').join('<br>'))}
function build(){const c=DIFF[T.d];let h='';
  for(let f=FL-1;f>=0;f--){h+=`<div class="tw-row" data-f="${f}"><div class="tw-lvl">${f+1}</div><div class="tw-plates" style="--n:${c.n}">`+
    range(0,c.n-1).map(i=>`<button class="tw-plate" data-i="${i}"><span></span></button>`).join('')+
    `</div><div class="tw-m">×${mult(f+1).toFixed(2)}</div></div>`}
  root.innerHTML=h;mark()}
function mark(){$$('.tw-row',root).forEach(r=>{const f=+r.dataset.f;
  r.classList.toggle('cur',T.state==='play'&&f===T.cur);r.classList.toggle('done',f<T.cur&&T.state!=='idle')})}
function info(){const play=T.state==='play',k=T.cur;
  $('#tw-mult').textContent=(k?mult(k):1).toFixed(2)+'×';
  $('#tw-next').textContent=play&&k<FL?mult(k+1).toFixed(2)+'×':'—';
  $('#tw-win').textContent=play&&k?fmt(payOf(k)):'0';
  btn.disabled=play;btn.style.display=play?'none':'';
  cash.style.display=play?'':'none';cash.disabled=!play||!k;cash.textContent=k?`Забрать ${fmt(payOf(k))}`:'Пройдите первый этаж';
  $('#tw-seg').classList.toggle('lock',play);$('#tw-bet').disabled=play;
  root.classList.toggle('play',play);mark()}
$$('#tw-seg button').forEach(b=>b.onclick=()=>{if(T.state==='play')return;SFX.click();$$('#tw-seg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');T.d=b.dataset.d;T.state='idle';T.cur=0;preRoll();build();info();banner(msg,'','')});
function reveal(){$$('.tw-row',root).forEach(r=>{const f=+r.dataset.f;$$('.tw-plate',r).forEach((p,i)=>{if(p.classList.contains('open'))return;
  const tr=T.traps[f].has(i);setTimeout(()=>{p.classList.add('open','dim',tr?'trap':'gem');$('span',p).textContent=tr?'💣':'💎'},(FL-f)*40+i*15)})})}
btn.onclick=()=>{if(T.state==='play')return;const bet=getBet('tw');if(!canBet(bet))return;take(bet);SFX.chips();
  const c=DIFF[T.d];T.bet=bet;T.cur=0;T.picks=[];if(!T.pre||T.pre.d!==T.d)preRoll();T.traps=T.pre.traps;T.pre=null;
  T.state='play';build();banner(msg,'Выберите плиту на первом этаже','');info()};
root.onclick=e=>{const p=e.target.closest('.tw-plate');if(!p||T.state!=='play')return;
  const row=p.closest('.tw-row');if(+row.dataset.f!==T.cur)return;step(p,+p.dataset.i)};
function step(p,i){const f=T.cur;T.picks[f]=i;
  if(T.traps[f].has(i)){T.state='over';p.classList.add('open','trap','boom');$('span',p).textContent='💥';SFX.boom();shake(root);
    FX.at(p,45,{col:'#ff8a2b',speed:9,shape:'circ'});banner(msg,`Взрыв на ${f+1} этаже! Ставка проиграна`,'lose');
    logBet('Башня',T.bet,0,`взрыв на ${f+1} эт.`);reveal();preRoll();info();return}
  p.classList.add('open','gem');$('span',p).textContent='💎';SFX.gem(f+1);FX.at(p,14,{col:'#4ad0ff',speed:5,up:2,size:5});
  T.cur=f+1;pop($('#tw-mult'));
  if(T.cur>=FL){finish();return}
  banner(msg,`Этаж ${T.cur} пройден: ×${mult(T.cur).toFixed(2)}`,'');info()}
function finish(){const k=T.cur,m=mult(k),pay=payOf(k);T.state='over';give(pay);SFX.coin();FX.at(cash,30,{shape:'coin',speed:7});
  banner(msg,k>=FL?`Вершина! ×${m.toFixed(2)} = ${fmt(pay)}`:`Забрано ×${m.toFixed(2)} = ${fmt(pay)}`,'win');
  logBet('Башня',T.bet,pay,`${k} эт., ×${m.toFixed(2)}`);reveal();preRoll();info()}
cash.onclick=()=>{if(T.state==='play'&&T.cur)finish()};
preRoll();build();info();
})();
