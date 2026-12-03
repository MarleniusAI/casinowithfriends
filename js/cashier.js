/* =========================================================
   КАССА: пополнение и вывод через вымышленный «ЛакиБанк».
   Карта выдаётся в игре, реальные данные нигде не вводятся.
   ========================================================= */
(()=>{
const BANK='ЛакиБанк';
const day=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function genNum(){let s='0420';for(let i=0;i<12;i++)s+=rint(10);return s.replace(/(\d{4})(?=\d)/g,'$1 ')}
if(!S.bank){S.bank={bal:50000,num:genNum(),tx:[{t:Date.now(),ic:'🎁',n:'Приветственный бонус банка',a:50000}],salary:null};save()}
const mask=()=>'•••• '+S.bank.num.slice(-4);
function tx(ic,n,a){S.bank.tx.unshift({t:Date.now(),ic,n,a});if(S.bank.tx.length>50)S.bank.tx.length=50}
const METHODS=[
  {id:'card',ic:'💳',n:`Карта ${BANK}`,d:()=>mask()+' · без комиссии',fee:0,min:100},
  {id:'pay',ic:'📱',n:'Кошелёк ЛакиPay',d:()=>'привязан к карте · комиссия 1%',fee:.01,min:100},
  {id:'crypto',ic:'🪙',n:'Криптовалюта USDV',d:()=>'от 5 000 · 1 USDV = 100 сом',fee:0,min:5000}];
let method='card',busy=false;
const modal=$('#cash-modal'),P=$('#ct-pay');

function tab(t){$$('#cash-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));['dep','wd','bank','pay'].forEach(x=>$('#ct-'+x).classList.toggle('hide',x!==t));$('#cash-tabs').classList.toggle('hide',t==='pay');render()}
function open(t='dep'){modal.classList.add('on');tab(t);SFX.click()}
function close(){if(busy)return;modal.classList.remove('on')}
window.openCashier=open;
$('#cash-btn').onclick=()=>{if(S.tour){toast('Во время турнира касса закрыта');shake($('#cash-btn'));return}open()};
modal.onclick=e=>{if(e.target===modal||e.target.closest('[data-close]'))close()};
$('#cash-tabs').onclick=e=>{const b=e.target.closest('button');if(b){SFX.click();tab(b.dataset.t)}};
$$('.amts').forEach(el=>{el.innerHTML=[1000,5000,10000,25000,50000].map(v=>`<button class="btn sm" data-v="${v}">${fmt(v)}</button>`).join('');
  el.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;$('#'+el.dataset.for).value=b.dataset.v;SFX.chip();render()}});
$('#dep-sum').oninput=render;$('#wd-sum').oninput=render;
$('#dep-methods').onclick=e=>{const m=e.target.closest('[data-m]');if(m){method=m.dataset.m;SFX.click();render()}};

function render(){
  const m=METHODS.find(x=>x.id===method),sum=Math.floor(+$('#dep-sum').value||0),fee=Math.ceil(sum*m.fee);
  $('#dep-methods').innerHTML=METHODS.map(x=>`<div class="meth${x.id===method?' on':''}" data-m="${x.id}"><span class="mic">${x.ic}</span><div><b>${x.n}</b><small>${x.d()}</small></div></div>`).join('');
  $('#dep-line').innerHTML=`Спишется: <b>${fmt(sum+fee)} сом</b>${fee?` (комиссия ${fmt(fee)} сом)`:''} · Зачислится: <b>${fmt(sum)}</b> сом<br><span class="sub">На карте ${BANK}: ${fmt(S.bank.bal)} сом</span>`;
  $('#wd-methods').innerHTML=`<div class="meth on"><span class="mic">💳</span><div><b>Карта ${BANK}</b><small>${mask()}</small></div></div>`;
  $('#wd-avail').textContent=fmt(S.bal);
  $('#bank-card').innerHTML=`<div class="bc-top"><b>${BANK}</b><span>VIRTUAL</span></div><div class="bc-chip"></div><div class="bc-num">${S.bank.num}</div><div class="bc-bot"><div><small>ДЕРЖАТЕЛЬ</small>LUCKY PLAYER</div><div><small>СРОК</small>12/30</div><div class="bc-logo">🍀</div></div>`;
  $('#bank-bal').textContent=fmt(S.bank.bal)+' сом';
  const got=S.bank.salary===day(Date.now()),sb=$('#bank-salary');sb.disabled=got;sb.textContent=got?'Зарплата уже получена':'Получить зарплату +25 000 сом';
  $('#bank-tx').innerHTML=S.bank.tx.slice(0,20).map(t=>`<div class="tx"><span class="txi">${t.ic}</span><div><b>${t.n}</b><small>${new Date(t.t).toLocaleString('ru-RU')}</small></div><span class="${t.a>0?'pos':'neg'}">${t.a>0?'+':''}${fmt(t.a)} сом</span></div>`).join('')||'<div class="sub">Операций пока нет</div>'}
$('#bank-salary').onclick=()=>{if(S.bank.salary===day(Date.now()))return;S.bank.salary=day(Date.now());S.bank.bal+=25000;tx('💼','Зарплата',25000);save();SFX.coin();render();pop($('#bank-bal'));FX.at($('#bank-bal'),30,{shape:'coin'})};

/* ---------- экраны процесса ---------- */
const spin=t=>`<div class="pstep"><div class="spinner"></div><b>${t}</b></div>`;
function success(t){P.innerHTML=`<div class="pstep"><svg class="okmark" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M14 27 l8 8 l16 -17"/></svg><b>${t}</b><div class="row center"><button class="btn primary" id="p-done">Готово</button><button class="btn" id="p-more">Ещё операция</button></div></div>`;
  $('#p-done').onclick=()=>{busy=false;close()};$('#p-more').onclick=()=>{busy=false;tab('dep')}}
function fail(t){P.innerHTML=`<div class="pstep"><svg class="failmark" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M17 17 L35 35 M35 17 L17 35"/></svg><b>${t}</b><div class="row center"><button class="btn" id="p-back">Назад</button></div></div>`;SFX.lose();$('#p-back').onclick=()=>{busy=false;tab('dep')}}
function push(text,onClick){const p=$('#push');p.innerHTML=`<div class="push-app">🏦 ${BANK} · сейчас</div><div>${text}</div>`;p.onclick=()=>{onClick&&onClick();p.classList.remove('on')};restartAnim(p,'on');SFX.tick(.5);setTimeout(()=>SFX.tick(.5),120);clearTimeout(push.t);push.t=setTimeout(()=>p.classList.remove('on'),9000)}
const bankHead=(t,amt)=>`<div class="bp-head"><b>🏦 ${BANK}</b><span>${t}</span></div><div class="bp-row"><span>Получатель</span><b>Lucky Virtual Casino</b></div><div class="bp-row"><span>Сумма</span><b>${fmt(amt)} сом</b></div>`;
function stepSMS(amt){return new Promise(res=>{const code=String(1000+rint(9000));
  P.innerHTML=`<div class="bankpage">${bankHead('Подтверждение платежа',amt)}<div class="bp-row"><span>Карта</span><b>${mask()}</b></div>
    <p class="sub">Код подтверждения отправлен в SMS. Нажмите на уведомление, чтобы подставить код.</p>
    <input class="inp code" id="sms-in" maxlength="4" inputmode="numeric" placeholder="• • • •" autocomplete="off"><div class="bp-err" id="sms-err"></div>
    <div class="row"><button class="btn primary lg" id="sms-ok">Подтвердить</button><button class="btn" id="sms-re">Отправить ещё раз</button><button class="btn" id="sms-no">Отмена</button></div></div>`;
  const inp=$('#sms-in'),send=()=>push(`Код <b>${code}</b> для оплаты ${fmt(amt)} сом в Lucky Virtual. Никому не сообщайте код!`,()=>{inp.value=code;pop(inp)});
  setTimeout(send,800);let tries=0;
  $('#sms-ok').onclick=()=>{if(inp.value.trim()===code){$('#push').classList.remove('on');res(true)}else{tries++;$('#sms-err').textContent=tries>=3?'Слишком много попыток. Операция отменена':'Неверный код';shake(inp);SFX.lose();if(tries>=3)setTimeout(()=>res(false),900)}};
  inp.onkeydown=e=>{if(e.key==='Enter')$('#sms-ok').click()};$('#sms-re').onclick=send;$('#sms-no').onclick=()=>res(false);setTimeout(()=>inp.focus(),100)})}
function stepApp(amt){return new Promise(res=>{
  P.innerHTML=`<div class="bankpage">${bankHead('Оплата через ЛакиPay',amt)}<p class="sub">Подтвердите платёж в приложении на телефоне.</p>
    <div class="phone"><div class="ph-notch"></div><div class="ph-scr"><div class="ph-app">ЛакиPay</div><div class="ph-q">Оплатить ${fmt(amt)} сом<br><small>Lucky Virtual Casino</small></div><button class="btn primary" id="app-ok">Подтвердить</button><button class="btn sm" id="app-no">Отклонить</button></div></div></div>`;
  setTimeout(()=>push(`ЛакиPay: запрос на оплату ${fmt(amt)} сом. Откройте приложение, чтобы подтвердить.`),600);
  $('#app-ok').onclick=()=>{$('#push').classList.remove('on');res(true)};$('#app-no').onclick=()=>res(false)})}
function stepCrypto(amt){return new Promise(res=>{const usdv=(amt/100).toFixed(2),addr='usdv1q'+Array.from({length:30},()=>'0123456789abcdef'[rint(16)]).join('');
  P.innerHTML=`<div class="bankpage"><div class="bp-head"><b>🪙 USDV</b><span>Перевод в сети USDV</span></div><div class="qrbox"><canvas id="qr" width="168" height="168"></canvas><div><div class="sub">Отправьте ровно</div><div class="bbal">${usdv} USDV</div><div class="sub" style="margin-top:8px">на адрес</div><code class="addr">${addr}</code></div></div>
    <div class="row"><button class="btn primary lg" id="cr-paid">Я отправил</button><button class="btn" id="cr-no">Отмена</button></div><div id="cr-conf"></div></div>`;
  const c=$('#qr').getContext('2d'),n=25,s=168/n;c.fillStyle='#fff';c.fillRect(0,0,168,168);c.fillStyle='#111';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(rint(2))c.fillRect(x*s,y*s,s,s);
  [[0,0],[n-7,0],[0,n-7]].forEach(([x,y])=>{c.fillStyle='#111';c.fillRect(x*s,y*s,7*s,7*s);c.fillStyle='#fff';c.fillRect((x+1)*s,(y+1)*s,5*s,5*s);c.fillStyle='#111';c.fillRect((x+2)*s,(y+2)*s,3*s,3*s)});
  $('#cr-no').onclick=()=>res(false);
  $('#cr-paid').onclick=async()=>{$('#cr-paid').disabled=true;$('#cr-no').disabled=true;const cf=$('#cr-conf');
    for(let i=0;i<=3;i++){cf.innerHTML=`<div class="pbar"><i style="width:${i/3*100}%"></i></div><div class="sub center">Подтверждения сети: ${i}/3</div>`;if(i<3){SFX.tick(.3);await sleep(1100)}}res(true)}})}

$('#dep-go').onclick=async()=>{if(busy)return;const m=METHODS.find(x=>x.id===method),sum=Math.floor(+$('#dep-sum').value||0),fee=Math.ceil(sum*m.fee);
  if(sum<m.min)return toast(`Минимальная сумма: ${fmt(m.min)} сом`);if(sum>1000000)return toast('Максимум 1 000 000 сом за операцию');
  busy=true;tab('pay');P.innerHTML=spin(m.id==='crypto'?'Создаём адрес для оплаты…':`Перенаправляем в ${BANK}…`);await sleep(1200);
  const ok=m.id==='card'?await stepSMS(sum+fee):m.id==='pay'?await stepApp(sum+fee):await stepCrypto(sum);
  if(!ok)return fail('Платёж отменён');
  P.innerHTML=spin('Обработка платежа…');await sleep(1500);
  if(S.bank.bal<sum+fee)return fail(`Недостаточно средств на карте (${fmt(S.bank.bal)} сом). Получите зарплату во вкладке «Мой банк».`);
  if(rint(100)<3)return fail('Банк отклонил операцию: технический сбой. Попробуйте ещё раз.');
  S.bank.bal-=sum+fee;tx(m.ic,'Пополнение Lucky Virtual',-(sum+fee));S.bal+=sum;S.st.dep+=sum;renderBal();save();
  success(`Зачислено ${fmt(sum)} сом`);SFX.big();FX.rain(70);floatText($('#balbox'),'+'+fmt(sum))};

$('#wd-go').onclick=async()=>{if(busy)return;const sum=Math.floor(+$('#wd-sum').value||0);if(sum<100)return toast('Минимум 100 сом');if(sum>S.bal)return toast('Недостаточно сомов на балансе');
  busy=true;tab('pay');S.bal-=sum;renderBal();save();
  const steps=['Заявка на вывод создана','Проверка службой безопасности','Отправка в банк','Зачисление на карту'];
  for(let i=0;i<steps.length;i++){P.innerHTML=`<div class="pstep"><div class="spinner"></div><b>${steps[i]}…</b><div class="wsteps">${steps.map((s,j)=>`<div class="${j<i?'done':j===i?'cur':''}">${j<i?'✓':j===i?'●':'○'} ${s}</div>`).join('')}</div></div>`;await sleep(1100)}
  S.bank.bal+=sum;tx('🎰','Вывод из Lucky Virtual',sum);S.st.wd+=sum;save();SFX.coin();
  success(`${fmt(sum)} сом зачислено на карту ${mask()}`);setTimeout(()=>push(`Зачисление <b>+${fmt(sum)} сом</b> на карту ${mask()}. Баланс: ${fmt(S.bank.bal)} сом`),400)};
})();
