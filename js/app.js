/* =========================================================
   ЛОББИ, ПРОФИЛЬ, БОНУСЫ, ЗАПУСК
   ========================================================= */
$('#lobby-grid').innerHTML=GAMES.map((g,i)=>`<div class="gcard" data-go="${g.id}" style="--g1:${g.g[0]};--g2:${g.g[1]};animation-delay:${i*.05}s"><span class="tag">${g.tag}</span><div class="ic">${g.ic}</div><h3>${g.n}</h3><p>${g.d}</p></div>`).join('');

/* ---------- ежедневный бонус ---------- */
const DAILY=[1000,1250,1500,2000,2500,3000,5000];
const dayStr=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function dailyInfo(){const t=dayStr(Date.now()),y=dayStr(Date.now()-864e5),d=S.daily;const avail=d.last!==t;const streak=d.last===t||d.last===y?d.streak:0;return{avail,streak,next:avail?streak%7+1:streak}}
function renderBonus(){const I=dailyInfo();
  $('#bn-days').innerHTML=DAILY.map((a,i)=>{const day=i+1,done=I.avail?day<I.next:day<=I.streak,today=I.avail&&day===I.next;return `<div class="day${done?' done':''}${today?' today':''}">День ${day}<b>${a>=1000?a/1000+'K':a}</b></div>`}).join('');
  const b=$('#bn-claim');b.disabled=!I.avail;b.textContent=I.avail?`Забрать ${fmt(DAILY[I.next-1])} фишек`:'Бонус уже получен';
  if(!I.avail){const now=new Date(),mid=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1),s=Math.floor((mid-now)/1000);$('#bn-note').textContent=`Следующий бонус через ${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
  else $('#bn-note').textContent=I.next>1?`Серия: ${I.next-1} дн. подряд`:'Начните серию сегодня';
  $('#bn-refill').disabled=S.bal>=500;$('#bonus-dot').classList.toggle('hide',!I.avail)}
let bnTimer=null;
function openBonus(){if(S.tour){toast('Во время турнира бонусы недоступны');return}renderBonus();$('#bonus-modal').classList.add('on');SFX.click();clearInterval(bnTimer);bnTimer=setInterval(renderBonus,1000)}
function closeBonus(){$('#bonus-modal').classList.remove('on');clearInterval(bnTimer)}
$('#bonus-btn').onclick=openBonus;$('#hero-bonus').onclick=openBonus;
$('#bonus-modal').onclick=e=>{if(e.target.id==='bonus-modal'||e.target.closest('[data-close]'))closeBonus()};
$('#bn-claim').onclick=()=>{const I=dailyInfo();if(!I.avail)return;const amt=DAILY[I.next-1];S.daily={last:dayStr(Date.now()),streak:I.next};S.bal+=amt;S.st.bonus++;S.st.bonusSum+=amt;renderBal();save();
  SFX.big();FX.rain(90);FX.at($('#bn-claim'),60,{speed:10});floatText($('#balbox'),'+'+fmt(amt));renderBonus()};
$('#bn-refill').onclick=()=>{if(S.bal>=500)return;S.bal+=1000;S.st.bonus++;S.st.bonusSum+=1000;renderBal();save();SFX.coin();FX.at($('#bn-refill'),30,{shape:'coin'});floatText($('#balbox'),'+1 000');renderBonus()};
setInterval(()=>$('#bonus-dot').classList.toggle('hide',!dailyInfo().avail),60000);

/* ---------- профиль ---------- */
function renderProfile(){const st=S.st,net=st.won-st.wager;
  const items=[['Баланс',fmt(S.bal)],['Сыграно ставок',fmt(st.games)],['Всего поставлено',fmt(st.wager)],['Всего выплачено',fmt(st.won)],
    ['Итог игрока',`<span class="${net>=0?'pos':'neg'}">${net>=0?'+':''}${fmt(net)}</span>`],['Фактический возврат',st.wager?(st.won/st.wager*100).toFixed(1)+'%':'—'],['Крупнейший выигрыш',fmt(st.best)],['Получено бонусов',fmt(st.bonusSum||0)],['Внесено через кассу',fmt(st.dep||0)],['Выведено на карту',fmt(st.wd||0)],['Победы в турнирах',fmt(st.tourWins||0)]];
  $('#pf-stats').innerHTML=items.map(([a,b])=>`<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('');
  const rows=Object.entries(S.per).sort((a,b)=>b[1].w-a[1].w);
  $('#pf-games').innerHTML='<tr><th>Игра</th><th>Ставок</th><th>Поставлено</th><th>Итог</th><th>Возврат</th></tr>'+(rows.map(([g,v])=>{const n=v.p-v.w;return `<tr><td>${g}</td><td>${v.n}</td><td>${fmt(v.w)}</td><td class="${n>0?'pos':n<0?'neg':''}">${n>0?'+':''}${fmt(n)}</td><td>${(v.p/v.w*100).toFixed(1)}%</td></tr>`}).join('')||'<tr><td colspan="5" class="sub">Пока нет ставок</td></tr>');
  $('#pf-hist').innerHTML='<tr><th>Время</th><th>Игра</th><th>Ставка</th><th>Выплата</th><th>Итог</th><th>Детали</th></tr>'+(S.hist.map(h=>{const n=h.pay-h.bet;return `<tr><td>${new Date(h.t).toLocaleTimeString('ru-RU')}</td><td>${h.game}</td><td>${fmt(h.bet)}</td><td>${fmt(h.pay)}</td><td class="${n>0?'pos':n<0?'neg':''}">${n>0?'+':''}${fmt(n)}</td><td class="sub" style="margin:0">${h.info||''}</td></tr>`}).join('')||'<tr><td colspan="6" class="sub">Ставок пока нет</td></tr>');
  drawChart()}
function drawChart(){const cv=$('#pf-chart'),c=cv.getContext('2d'),W=1100,H=220,P=40,d=S.bh;c.clearRect(0,0,W,H);
  if(d.length<2){c.fillStyle='#8a93ab';c.font='16px Segoe UI';c.fillText('График появится после первых ставок',P,H/2);return}
  const mn=Math.min(...d,START)*.95,mx=Math.max(...d,START)*1.05,X=i=>P+(W-P-10)*i/(d.length-1),Y=v=>H-25-(H-45)*(v-mn)/(mx-mn||1);
  c.strokeStyle='rgba(255,255,255,.08)';c.fillStyle='#5a6585';c.font='12px Segoe UI';for(let i=0;i<=3;i++){const v=mn+(mx-mn)*i/3,y=Y(v);c.beginPath();c.moveTo(P,y);c.lineTo(W,y);c.stroke();c.fillText(Math.round(v/100)/10+'K',4,y+4)}
  c.setLineDash([6,6]);c.strokeStyle='rgba(245,197,66,.5)';c.beginPath();c.moveTo(P,Y(START));c.lineTo(W,Y(START));c.stroke();c.setLineDash([]);
  const up=d[d.length-1]>=START,col=up?'#3ddc84':'#ff5d68';
  c.beginPath();d.forEach((v,i)=>i?c.lineTo(X(i),Y(v)):c.moveTo(X(i),Y(v)));c.lineTo(X(d.length-1),H-25);c.lineTo(P,H-25);c.closePath();
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,up?'rgba(61,220,132,.3)':'rgba(255,93,104,.3)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fill();
  c.beginPath();d.forEach((v,i)=>i?c.lineTo(X(i),Y(v)):c.moveTo(X(i),Y(v)));c.strokeStyle=col;c.lineWidth=3;c.stroke()}
PAGES.profile={show:renderProfile};
$('#pf-reset').onclick=()=>{if(!confirm('Сбросить баланс, статистику и историю?'))return;const snd=S.sound;const rid=S.reset;S=freshState();S.sound=snd;S.reset=rid;S.ach={};S.ast={streak:0,best:0,games:[],peak:S.bal};save();shownBal=S.bal;$('#bal').textContent=fmt(S.bal);renderProfile();toast('Прогресс сброшен')};

/* ---------- запуск ---------- */
if(S.pkStack>0){S.bal+=S.pkStack;S.pkStack=0;save();renderBal()}
renderBonus();
go((location.hash||'#lobby').slice(1));
