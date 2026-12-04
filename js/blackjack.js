/* =========================================================
   БЛЭКДЖЕК: 6 колод, S17, BJ 3:2, страховка, удвоение, сплит.
   ========================================================= */
(()=>{
const BJ={shoe:[],cut:0,hands:[],dealer:[],idx:0,phase:'bet',total:0,ins:0,hole:null,busy:false};
const dealer=new Dealer($('#bj-dealer-av'),DEALERS.blackjack);let bjGreet=false;
const E={dealer:$('#bj-dealer'),dtot:$('#bj-dtot'),hands:$('#bj-hands'),shoe:$('#bj-shoe'),meter:$('#bj-meter'),msg:$('#bj-msg'),
  deal:$('#bj-deal'),hit:$('#bj-hit'),stand:$('#bj-stand'),dbl:$('#bj-double'),split:$('#bj-split'),act:$('#bj-act'),ins:$('#bj-ins'),bet:$('#bj-bet')};
/* Режим владельца: закрытая карта дилера и следующие карты башмака */
const ct=c=>`<b${isRed(c.s)?' style="color:#ff6670"':''}>${c.r}${c.s}</b>`;
function bjPeek(){const h=BJ.holeCard;
  peek('blackjack',(h?'Закрытая карта дилера: '+ct(h)+'<br>':'')+'Далее из башмака: '+BJ.shoe.slice(-3).reverse().map(ct).join(' '))}
const cv=c=>c.r==='A'?11:'JQK'.includes(c.r)?10:+c.r;
function hv(cs){let t=0,a=0;for(const c of cs){t+=cv(c);if(c.r==='A')a++}while(t>21&&a){t-=10;a--}return{t,soft:a>0}}
const isBJ=cs=>cs.length===2&&hv(cs).t===21;
const label=cs=>{const v=hv(cs);return v.soft&&v.t<21?`${v.t-10}/${v.t}`:v.t};
function newShoe(quiet){BJ.shoe=newDeck(6);BJ.cut=70+rint(20);bjPeek();if(quiet)return;SFX.shuffle();toast('Новый башмак: 6 колод перетасованы')}
function draw(){if(!BJ.shoe.length)newShoe();const c=BJ.shoe.pop();E.meter.style.width=(BJ.shoe.length/312*100)+'%';return c}
const cur=()=>BJ.hands[BJ.idx];

function dScore(){const hidden=BJ.hole&&BJ.hole.classList.contains('down');E.dtot.textContent=BJ.dealer.length?(hidden?cv(BJ.dealer[0]):label(BJ.dealer)):'';E.dtot.classList.toggle('bust',!hidden&&hv(BJ.dealer).t>21);pop(E.dtot)}
function upd(h){h.sc.textContent=h.cards.length?label(h.cards):'';h.sc.classList.toggle('bust',hv(h.cards).t>21);h.sc.classList.toggle('bj',isBJ(h.cards)&&!h.split);h.bt.textContent='Ставка '+fmt(h.bet)}
function buildHands(){E.hands.innerHTML='';for(const h of BJ.hands){const b=document.createElement('div');b.className='bj-hand';b.innerHTML='<div class="cards fan"></div><div class="hinfo"><span class="score"></span><span class="hbet"></span></div><div class="hres"></div>';
  h.box=b;h.el=$('.cards',b);h.sc=$('.score',b);h.bt=$('.hbet',b);h.rs=$('.hres',b);h.cards.forEach(c=>h.el.append(makeCard(c)));E.hands.append(b);upd(h)}}
function ui(){const p=BJ.phase;E.deal.classList.toggle('hide',p!=='bet');E.bet.disabled=p!=='bet';E.act.classList.toggle('hide',p!=='play');E.ins.classList.toggle('hide',p!=='ins');
  if(p==='play'){const h=cur();E.dbl.disabled=!(h.cards.length===2&&S.bal>=h.bet);E.split.disabled=!(h.cards.length===2&&cv(h.cards[0])===cv(h.cards[1])&&BJ.hands.length<4&&S.bal>=h.bet)}
  BJ.hands.forEach((h,i)=>h.box&&h.box.classList.toggle('act',p==='play'&&i===BJ.idx))}
async function hitTo(h){dealer.act('deal');const c=draw();h.cards.push(c);bjPeek();await dealTo(h.el,c,{from:E.shoe});upd(h);pop(h.sc);return c}
async function hitDealer(down=false){dealer.act('deal');const c=draw();BJ.dealer.push(c);if(down)BJ.holeCard=c;bjPeek();const el=await dealTo(E.dealer,c,{from:E.shoe,down});if(down)BJ.hole=el;dScore();return c}
const lock=async fn=>{if(BJ.busy)return;BJ.busy=true;try{await fn()}finally{BJ.busy=false}};

E.deal.onclick=()=>lock(async()=>{if(BJ.phase!=='bet')return;const bet=getBet('bj');if(!canBet(bet))return;
  banner(E.msg,'');await sweep(E.dealer,...BJ.hands.map(h=>h.el));
  if(BJ.shoe.length<BJ.cut)newShoe();
  take(bet);SFX.chips();BJ.total=bet;BJ.ins=0;BJ.hands=[{cards:[],bet}];BJ.dealer=[];BJ.idx=0;BJ.hole=null;BJ.holeCard=null;BJ.phase='deal';buildHands();ui();E.dtot.textContent='';
  const h=BJ.hands[0];await hitTo(h);await hitDealer();await hitTo(h);await hitDealer(true);
  if(BJ.dealer[0].r==='A'&&!isBJ(h.cards)&&S.bal>=bet/2){BJ.phase='ins';ui();banner(E.msg,'Страховка?','push');dealer.say('У меня туз. Страховку?');return}
  await afterPeek()});
async function afterPeek(){const h=BJ.hands[0];
  if(cv(BJ.dealer[0])>=10){restartAnim(BJ.hole,'peek');await sleep(650);   // дилер подглядывает под карту
    if(isBJ(BJ.dealer)){dealer.say('У меня блэкджек.');return finish()}
    if(BJ.ins)toast('У дилера нет блэкджека: страховка проиграна')}
  if(isBJ(h.cards))return finish();
  BJ.phase='play';banner(E.msg,'');ui();dealer.say('Ещё карту?',{voice:false})}
E.ins.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||BJ.phase!=='ins')return;lock(async()=>{
  if(b.id==='bj-ins-yes'){const v=BJ.hands[0].bet/2;take(v);BJ.ins=v;BJ.total+=v;SFX.chip()}BJ.phase='peek';ui();banner(E.msg,'');await afterPeek()})});

E.hit.onclick=()=>lock(async()=>{if(BJ.phase!=='play')return;const h=cur();await hitTo(h);const t=hv(h.cards).t;if(t>21){SFX.lose();shake(h.box)}if(t>=21)await next();else ui()});
E.stand.onclick=()=>lock(async()=>{if(BJ.phase!=='play')return;SFX.click();await next()});
E.dbl.onclick=()=>lock(async()=>{if(BJ.phase!=='play')return;const h=cur();if(S.bal<h.bet)return;take(h.bet);SFX.chips();BJ.total+=h.bet;h.bet*=2;upd(h);await hitTo(h);if(hv(h.cards).t>21){SFX.lose();shake(h.box)}await next()});
E.split.onclick=()=>lock(async()=>{if(BJ.phase!=='play')return;const h=cur();if(S.bal<h.bet)return;take(h.bet);SFX.chips();BJ.total+=h.bet;
  const c2=h.cards.pop();h.split=true;const nh={cards:[c2],bet:h.bet,split:true};BJ.hands.splice(BJ.idx+1,0,nh);buildHands();ui();await hitTo(h);
  if(c2.r==='A'){await hitTo(nh);BJ.idx++;return next()}       // тузы — по одной карте
  if(hv(h.cards).t===21)return next();ui()});
async function next(){BJ.idx++;if(BJ.idx>=BJ.hands.length)return finish();const h=cur();ui();if(h.cards.length===1)await hitTo(h);if(hv(h.cards).t>=21)return next();ui()}

async function finish(){BJ.phase='dealer';ui();await sleep(250);
  if(BJ.hole&&BJ.hole.classList.contains('down')){BJ.hole.classList.remove('down');SFX.flip();await sleep(450)}BJ.holeCard=null;bjPeek();dScore();
  const dBJ=isBJ(BJ.dealer),natural=BJ.hands.length===1&&!BJ.hands[0].split&&isBJ(BJ.hands[0].cards),live=BJ.hands.some(h=>hv(h.cards).t<=21);
  if(live&&!dBJ&&!natural)while(hv(BJ.dealer).t<17){await sleep(380);await hitDealer()}
  const d=hv(BJ.dealer).t;if(d>21){shake(E.dealer);SFX.clack()}
  let pay=0;if(BJ.ins&&dBJ)pay+=BJ.ins*3;
  for(const h of BJ.hands){const p=hv(h.cards).t,nat=!h.split&&isBJ(h.cards);let w=0,r,cls;
    if(p>21){r='Перебор';cls='lose'}
    else if(dBJ){if(nat){w=h.bet;r='Пуш';cls='push'}else{r='Блэкджек дилера';cls='lose'}}
    else if(nat){w=h.bet*2.5;r='Блэкджек! 3:2';cls='win'}
    else if(d>21||p>d){w=h.bet*2;r='Победа';cls='win'}
    else if(p===d){w=h.bet;r='Пуш';cls='push'}
    else{r='Проигрыш';cls='lose'}
    h.rs.textContent=r;h.rs.className='hres show '+cls;h.box.classList.add(cls);
    if(cls==='win'){$$('.card3d',h.el).forEach(c=>c.classList.add('glow'));FX.at(h.box,40,{speed:7})}
    pay+=w;await sleep(150)}
  if(pay)give(pay);
  const net=Math.round((pay-BJ.total)*100)/100;
  banner(E.msg,(d>21?'Дилер перебрал! ':dBJ?'У дилера блэкджек. ':'')+(net>0?`Выигрыш +${fmt(net)}`:net<0?`Проигрыш ${fmt(-net)}`:'При своих'),net>0?'win':net<0?'lose':'push');
  if(net<0)SFX.lose();
  dealer.say(BJ.hands.some(h=>isBJ(h.cards))&&!isBJ(BJ.dealer)&&net>0?'Блэкджек! Платим три к двум.':d>21?'Перебор у дилера. Поздравляю!':net>0?'Поздравляю, вы выиграли!':net<0?'Дилер выигрывает. Удачи в следующей раздаче.':'При своих.');
  logBet('Блэкджек',BJ.total,pay,BJ.hands.map(h=>hv(h.cards).t).join('/')+' vs '+d);
  BJ.phase='bet';ui()}

newShoe(true);E.meter.style.width='100%';
})();
