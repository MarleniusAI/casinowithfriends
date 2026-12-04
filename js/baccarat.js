/* =========================================================
   БАККАРА (пунто банко): 8 колод, правила третьей карты.
   ========================================================= */
(()=>{
const bv=c=>c.r==='A'?1:['10','J','Q','K'].includes(c.r)?0:+c.r;
const tot=cs=>cs.reduce((s,c)=>s+bv(c),0)%10;
const BC={shoe:[],P:[],B:[],busy:false};S.bcRoad=S.bcRoad||[];
const E={p:$('#bc-p'),b:$('#bc-b'),ps:$('#bc-ps'),bs:$('#bc-bs'),sp:$('#bc-side-p'),sb:$('#bc-side-b'),shoe:$('#bc-shoe'),meter:$('#bc-meter'),msg:$('#bc-msg'),deal:$('#bc-deal')};
const getChip=chipBar($('#bc-chips'),100);
const T=new BetTable($('#bc-zones'),'.zone',getChip);T.rule='baccarat';
T.onChange=()=>$('#bc-total').textContent=fmt(T.total());
$('#bc-undo').onclick=()=>T.undo();$('#bc-clear').onclick=()=>T.clear();$('#bc-repeat').onclick=()=>T.repeat();

function newShoe(quiet){BC.shoe=newDeck(8);if(quiet)BC.fresh=true;else{SFX.shuffle();toast('Новый башмак: 8 колод перетасованы')}const burn=bv(BC.shoe.pop())||10;BC.shoe.splice(-burn,burn)}
function draw(){if(BC.shoe.length<16)newShoe();const c=BC.shoe.pop();E.meter.style.width=(BC.shoe.length/416*100)+'%';return c}
/* Режим владельца: раздача просчитывается заранее на копии башмака (те же правила третьей карты) и показывается до ставок */
function bcPeek(){if(BC.shoe.length<22)newShoe(true);
  const a=BC.shoe.slice(),d=()=>a.pop(),P=[d()],B=[d()];P.push(d());B.push(d());let p3=null;
  if(!(tot(P)>=8||tot(B)>=8)){if(tot(P)<=5){const c=d();p3=bv(c);P.push(c)}const bt=tot(B);
    if(p3===null?bt<=5:bt<=2||(bt===3&&p3!==8)||(bt===4&&p3>=2&&p3<=7)||(bt===5&&p3>=4&&p3<=7)||(bt===6&&(p3===6||p3===7)))B.push(d())}
  const p=tot(P),b=tot(B),r=p>b?'<b>Игрок</b> 🔵':b>p?'<b>Банкир</b> 🔴':'<b>Ничья</b> 🟢';
  peek('baccarat',`Победит ${r}<br>Игрок ${p} : Банкир ${b} (карт: ${P.length}+${B.length})`)}
const dealer=new Dealer($('#bc-dealer-av'),DEALERS.baccarat);
async function to(side,c){dealer.act('deal');const P=side==='P';(P?BC.P:BC.B).push(c);await dealTo(P?E.p:E.b,c,{from:E.shoe});const sc=P?E.ps:E.bs;sc.textContent=tot(P?BC.P:BC.B);pop(sc)}

function renderRoad(fresh){const R=S.bcRoad.slice(-72),L={P:'И',B:'Б',T:'Н'};
  $('#bc-bead').innerHTML=R.map((r,i)=>`<div class="bd ${r}${fresh&&i===R.length-1?' new':''}">${L[r]}</div>`).join('');
  const c={P:0,B:0,T:0};S.bcRoad.forEach(r=>c[r]++);
  $('#bc-cnt').innerHTML=`<span style="color:#6fb6ff">Игрок: ${c.P}</span><span style="color:#ff7a84">Банкир: ${c.B}</span><span style="color:#5be39a">Ничья: ${c.T}</span>`;
  const bd=$('#bc-bead');bd.scrollLeft=bd.scrollWidth}
renderRoad(false);

E.deal.onclick=async()=>{if(BC.busy)return;const total=T.total();if(!total){toast('Поставьте фишки на Игрока, Банкира или Ничью');shake($('#bc-zones'));return}if(!canBet(total))return;
  BC.busy=true;T.lock=true;E.deal.disabled=true;take(total);T.last={...T.bets};SFX.chips();banner(E.msg,'');
  E.sp.classList.remove('won');E.sb.classList.remove('won');await sweep(E.p,E.b);E.ps.textContent='';E.bs.textContent='';BC.P=[];BC.B=[];
  if(!BC.shoe.length)newShoe();
  if(BC.fresh){BC.fresh=false;SFX.shuffle();toast('Новый башмак: 8 колод перетасованы')}
  await to('P',draw());await to('B',draw());await to('P',draw());await to('B',draw());
  let p=tot(BC.P),b=tot(BC.B),natural=p>=8||b>=8;
  if(!natural){let p3=null;
    if(p<=5){dealer.say('Игрок берёт карту.',{voice:false});await sleep(350);const c=draw();p3=bv(c);await to('P',c)}
    const bt=tot(BC.B);
    const bDraw=p3===null?bt<=5:bt<=2||(bt===3&&p3!==8)||(bt===4&&p3>=2&&p3<=7)||(bt===5&&p3>=4&&p3<=7)||(bt===6&&(p3===6||p3===7));
    if(bDraw){dealer.say('Банкир берёт карту.',{voice:false});await sleep(350);await to('B',draw())}}
  p=tot(BC.P);b=tot(BC.B);const r=p>b?'P':b>p?'B':'T';
  let pay=0;const wins=new Set(),bets=T.bets;
  if(r==='P'&&bets.P){pay+=bets.P*2;wins.add('P')}
  if(r==='B'&&bets.B){pay+=bets.B*1.95;wins.add('B')}
  if(r==='T'){if(bets.T){pay+=bets.T*9;wins.add('T')}if(bets.P){pay+=bets.P;wins.add('P')}if(bets.B){pay+=bets.B;wins.add('B')}}
  if(r!=='B')E.sp.classList.toggle('won',r==='P');if(r!=='P')E.sb.classList.toggle('won',r==='B');
  const zw=T.el(r);zw.classList.add('win');setTimeout(()=>zw.classList.remove('win'),2600);
  $$('.card3d',r==='P'?E.p:r==='B'?E.b:E.p.parentNode.parentNode).forEach(c=>c.classList.add('glow'));
  for(const k of wins){if(r==='T'&&k!=='T')continue;floatText(T.el(k),'+'+fmt(k==='P'?bets.P*2:k==='B'?bets.B*1.95:bets.T*9))}
  T.settle(wins);
  const txt={P:'Победа Игрока',B:'Победа Банкира',T:'Ничья'}[r]+` · ${p} : ${b}`+(natural?' · натуральная':'');
  dealer.say({P:`Игрок выигрывает, ${p} против ${b}.`,B:`Банкир выигрывает, ${b} против ${p}.`,T:`Ничья! У обоих по ${p}.`}[r]);
  const net=pay-total;banner(E.msg,txt,net>0?'win':net<0?'lose':'push');
  if(pay)give(pay);if(net<0)SFX.lose();
  logBet('Баккара',total,pay,`И ${p} : Б ${b}`);
  S.bcRoad.push(r);if(S.bcRoad.length>200)S.bcRoad.splice(0,S.bcRoad.length-200);save();renderRoad(true);
  BC.busy=false;T.lock=false;E.deal.disabled=false;bcPeek()};
bcPeek();
})();
