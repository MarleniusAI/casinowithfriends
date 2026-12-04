/* =========================================================
   ДОСТИЖЕНИЯ: открываются за ставки, крупные множители, серии и т.п.
   За каждое — награда фишками (в турнире не начисляются и не открываются).
   ========================================================= */
(()=>{
S.ach=S.ach||{};if(!S.ast){S.ast={streak:0,best:0,games:[...new Set(Object.keys(S.per).map(g=>g.replace(/ онлайн$/,"")))],peak:Math.max(0,...S.bh)}}
const A=[
  {id:'first',ic:'🎉',n:'Первый шаг',d:'Сделайте первую ставку',r:100,p:()=>[S.st.games,1]},
  {id:'g100',ic:'🎰',n:'Завсегдатай',d:'Сделайте 100 ставок',r:1000,p:()=>[S.st.games,100]},
  {id:'g1000',ic:'🏛️',n:'Легенда зала',d:'Сделайте 1000 ставок',r:5000,p:()=>[S.st.games,1000]},
  {id:'all',ic:'🧭',n:'Исследователь',d:'Сыграйте в 10 разных игр',r:2000,p:()=>[S.ast.games.length,10]},
  {id:'x10',ic:'⚡',n:'Десятикратно',d:'Выиграйте ×10 или больше за одну ставку',r:500,p:()=>[S.ast.best,10]},
  {id:'x100',ic:'🔥',n:'Сотня',d:'Выиграйте ×100 или больше за одну ставку',r:2000,p:()=>[S.ast.best,100]},
  {id:'x1000',ic:'🌋',n:'Тысячекратно',d:'Выиграйте ×1000 или больше за одну ставку',r:10000,p:()=>[S.ast.best,1000]},
  {id:'big',ic:'💰',n:'Крупный куш',d:'Выиграйте больше 10 000 за одну ставку',r:1000,p:()=>[S.st.best,10000]},
  {id:'streak5',ic:'🍀',n:'Везунчик',d:'Выиграйте 5 ставок подряд',r:1000,p:()=>[S.ast.streakMax||0,5]},
  {id:'streak10',ic:'🌈',n:'Неудержимый',d:'Выиграйте 10 ставок подряд',r:5000,p:()=>[S.ast.streakMax||0,10]},
  {id:'b50k',ic:'📈',n:'Капитал',d:'Наберите на балансе 50 000',r:2000,p:()=>[S.ast.peak||0,50000]},
  {id:'b1m',ic:'👑',n:'Миллионер',d:'Наберите на балансе 1 000 000',r:20000,p:()=>[S.ast.peak||0,1000000]},
  {id:'tour',ic:'🏆',n:'Чемпион',d:'Выиграйте турнир с друзьями',r:3000,p:()=>[S.st.tourWins||0,1]},
];
function unlock(a){S.ach[a.id]=Date.now();S.bal+=a.r;S.st.bonusSum=(S.st.bonusSum||0)+a.r;renderBal();save();
  const t=document.createElement('div');t.className='ach-pop';t.innerHTML=`<span class="ach-ic">${a.ic}</span><div><small>Достижение открыто</small><b>${a.n}</b><i>+${fmt(a.r)} фишек</i></div>`;
  document.body.append(t);requestAnimationFrame(()=>t.classList.add('on'));SFX.coin();setTimeout(()=>{t.classList.remove('on');setTimeout(()=>t.remove(),500)},3800)}
let q=Promise.resolve();
function check(){if(S.tour)return;for(const a of A){if(S.ach[a.id])continue;const[v,need]=a.p();if(v>=need)q=q.then(()=>{unlock(a);return sleep(900)})}}
const lb=logBet;
logBet=function(game,bet,pay,info,o){lb(game,bet,pay,info,o);if(S.tour)return;const s=S.ast;
  if(bet>0){const m=pay/bet;if(m>s.best)s.best=m;if(pay>bet){s.streak++;s.streakMax=Math.max(s.streakMax||0,s.streak)}else if(pay<bet)s.streak=0}
  const g=String(game).replace(/ онлайн$/,'');if(!s.games.includes(g))s.games.push(g);
  check()};
{const rb=renderBal;renderBal=function(){rb();if(!S.tour&&S.bal>(S.ast.peak||0)){S.ast.peak=Math.floor(S.bal);if(S.ast.peak>=50000)check()}}}
/* в профиле */
window.renderAch=function(){const box=$('#pf-ach');if(!box)return;const got=A.filter(a=>S.ach[a.id]).length;
  $('#pf-ach-n').textContent=`${got} из ${A.length}`;
  box.innerHTML=A.map(a=>{const ok=!!S.ach[a.id],[v,need]=a.p(),pr=Math.min(1,v/need);
    return`<div class="ach${ok?' ok':''}" data-tip="${a.d}. Награда: ${fmt(a.r)} фишек${ok?'. Получено '+new Date(S.ach[a.id]).toLocaleDateString('ru-RU'):''}"><span class="ach-ic">${a.ic}</span><b>${a.n}</b><small>${a.d}</small>${ok?'<i class="ach-done">✔ +'+fmt(a.r)+'</i>':`<div class="ach-bar"><i style="width:${pr*100}%"></i></div>`}</div>`}).join('')};
const rp=renderProfile;renderProfile=function(){rp();renderAch()};PAGES.profile.show=renderProfile;
/* кнопка в профиле: статистика и достижения с нуля, баланс не трогаем */
$('#pf-stats-reset').onclick=()=>{if(!confirm('Сбросить всю статистику, историю ставок и достижения? Баланс останется. Отменить будет нельзя.'))return;
  const f=freshState();S.st=f.st;S.per={};S.hist=[];S.bh=[Math.floor(S.bal)];S.ach={};S.ast={streak:0,best:0,games:[],peak:Math.floor(S.bal)};save();renderProfile();toast('🗑 Статистика и достижения сброшены')};
setTimeout(check,1500);
})();
