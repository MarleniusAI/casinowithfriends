/* =========================================================
   ВОЙНА КАРТ: 6 колод, туз старший. Выше карта — 1:1.
   Ничья: «Сдаться» (возврат половины) или «Война» (доп. ставка = ставке,
   дилер сжигает 3 карты, затем по одной карте; игрок ≥ дилера — рейз выигрывает 1:1, исходная ставка возвращается; иначе обе проиграны).
   Побочная ставка «Ничья» платит 10:1 (возврат 11 за 1).
   ========================================================= */
(()=>{
const RK=c=>RANKS.indexOf(c.r)+2;
const W={shoe:[],busy:false,decide:null};S.wrHist=S.wrHist||[];
const E={p:$('#wr-p'),d:$('#wr-d'),ps:$('#wr-ps'),ds:$('#wr-ds'),shoe:$('#wr-shoe'),cnt:$('#wr-cnt'),burn:$('#wr-burn'),msg:$('#wr-msg'),go:$('#wr-go'),act:$('#wr-act'),side:$('#wr-side-bet')};
const sideBet=()=>Math.max(0,Math.floor(+E.side.value||0));
function newShoe(quiet){W.shoe=newDeck(6);if(!quiet){SFX.shuffle();toast('Новый башмак: 6 колод перетасованы')}}
function left(){E.cnt.textContent=W.shoe.length}
function draw(){if(W.shoe.length<12)newShoe();const c=W.shoe.pop();left();return c}
const sym=c=>c.r+c.s;
/* режим владельца: порядок башмака известен заранее */
function wrPeek(){if(W.shoe.length<20)newShoe(true);left();const a=W.shoe,n=a.length,p=a[n-1],d=a[n-2],rp=RK(p),rd=RK(d);
  let t=`Игроку <b>${sym(p)}</b>, дилеру <b>${sym(d)}</b><br>`;
  if(rp>rd)t+='Выиграет <b>игрок</b>';else if(rp<rd)t+='Выиграет <b>дилер</b>';
  else{const p2=a[n-6],d2=a[n-7];t+=`<b>Ничья!</b> Война: сгорят ${[a[n-3],a[n-4],a[n-5]].map(sym).join(' ')}, затем игроку ${sym(p2)}, дилеру ${sym(d2)} — `+(RK(p2)>=RK(d2)?'<b>война выиграна</b>':'<b>война проиграна</b>')}
  peek('war',t)}
function renderHist(fresh){const R=S.wrHist.slice(-30),L={W:'И',L:'Д',S:'С',X:'В'};
  $('#wr-hist').innerHTML=R.map((r,i)=>`<span class="wh ${r}${fresh&&i===R.length-1?' new':''}">${L[r]}</span>`).join('')}
renderHist(false);
function ask(){E.act.hidden=false;return new Promise(r=>W.decide=r)}
function pick(v){if(W.decide){const f=W.decide;W.decide=null;f(v)}}
$('#wr-sur').onclick=()=>pick('S');
$('#wr-war').onclick=()=>{if(!canBet(W.bet))return;pick('W')};
const sc=(el,c)=>{el.textContent=c.r;pop(el)};
const lockUI=b=>$$('#p-war input,#p-war .betbox button').forEach(x=>x.disabled=b);

E.go.onclick=async()=>{if(W.busy)return;const bet=getBet('wr'),side=sideBet(),total=bet+side;if(!canBet(total))return;
  W.busy=true;W.bet=bet;E.go.disabled=true;E.act.hidden=true;take(total);SFX.chips();banner(E.msg,'');lockUI(true);
  E.p.parentNode.classList.remove('won');E.d.parentNode.classList.remove('won');
  await sweep(E.p,E.d,E.burn);E.ps.textContent='';E.ds.textContent='';
  if(W.shoe.length<20)newShoe();
  const p=draw(),d=draw();
  await dealTo(E.p,p,{from:E.shoe});sc(E.ps,p);await dealTo(E.d,d,{from:E.shoe});sc(E.ds,d);
  const rp=RK(p),rd=RK(d);let pay=0,res,txt,info=`${sym(p)} : ${sym(d)}`,wagered=total;
  if(side&&rp===rd)pay+=side*11;
  if(rp>rd){pay+=bet*2;res='W';txt='Победа игрока'}
  else if(rp<rd){res='L';txt='Победа дилера'}
  else{
    banner(E.msg,'Ничья! Сдаться или объявить войну?','push');
    const ch=await ask();E.act.hidden=true;
    if(ch==='W'){
      take(bet);wagered+=bet;banner(E.msg,'Война! Дилер сжигает 3 карты…','push');
      for(let i=0;i<3;i++){await dealTo(E.burn,null,{down:true,from:E.shoe});draw()}
      const p2=draw(),d2=draw();
      await dealTo(E.p,p2,{from:E.shoe});sc(E.ps,p2);await dealTo(E.d,d2,{from:E.shoe});sc(E.ds,d2);
      info+=` / война ${sym(p2)} : ${sym(d2)}`;
      if(RK(p2)>=RK(d2)){pay+=bet*3;res='X';txt='Война выиграна: рейз 1:1, ставка возвращена'}
      else{res='L';txt='Война проиграна: обе ставки потеряны'}
    }else{pay+=bet/2;res='S';txt='Сдача: возвращена половина ставки';info+=' / сдача'}}
  if(res==='W'||res==='X')E.p.parentNode.classList.add('won');else if(res==='L')E.d.parentNode.classList.add('won');
  const net=pay-wagered;banner(E.msg,txt+(side&&rp===rd?` · «Ничья» +${fmt(side*10)}`:''),net>0?'win':net<0?'lose':'push');
  if(side&&rp===rd)floatText(E.p,'Ничья +'+fmt(side*10));
  if(pay)give(pay);if(net<0)SFX.lose();
  logBet('Война карт',wagered,pay,info);
  S.wrHist.push(res);if(S.wrHist.length>100)S.wrHist.splice(0,S.wrHist.length-100);
  save();renderHist(true);
  W.busy=false;E.go.disabled=false;lockUI(false);wrPeek()};
newShoe(true);left();wrPeek();
PAGES.war={show(){},hide(){}};
})();
