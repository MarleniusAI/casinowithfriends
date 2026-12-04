/* =========================================================
   ТЕХАССКИЙ ХОЛДЕМ (No Limit) против 4 ИИ-соперников.
   ИИ: эквити по Монте-Карло + шансы банка + характер
   (осторожность, агрессия, склонность к блефу).
   Побочные банки, рейк 5% (макс. 3 ББ, только с флопа).
   ========================================================= */
(()=>{
const N=5,CEN=[50,46],POS_W=[[50,82],[9,49],[27,15],[73,15],[91,49]],POS_M=[[50,86],[14,64],[20,30],[80,30],[86,64]],POS=POS_W.map(p=>p.slice());
const STAKES=[[10,20],[50,100],[250,500]];
const BOTS=[{n:'Борис',av:'🧔',tight:.06,agg:.6,bluff:.05},{n:'Алиса',av:'👩‍🦰',tight:-.05,agg:.3,bluff:.04},{n:'Виктор',av:'🕵️',tight:0,agg:.55,bluff:.18},{n:'Мила',av:'👱‍♀️',tight:.03,agg:.45,bluff:.08},
  {n:'Гриша',av:'🧑‍🎤',tight:-.08,agg:.75,bluff:.14},{n:'Олег',av:'👴',tight:.1,agg:.25,bluff:.02},{n:'Зоя',av:'👩‍💼',tight:.04,agg:.5,bluff:.1},{n:'Тимур',av:'🤠',tight:-.03,agg:.65,bluff:.12}];
const HN=['Старшая карта','Пара','Две пары','Сет','Стрит','Флеш','Фулл-хаус','Каре','Стрит-флеш'];

/* ---------- оценка руки (лучшие 5 из 5–7 карт) ---------- */
const V=c=>RANKS.indexOf(c.r)+2;
function eval7(cs){const cnt=new Array(15).fill(0),sm={};let mask=0;
  for(const c of cs){const v=V(c);cnt[v]++;mask|=1<<v;(sm[c.s]||(sm[c.s]=[])).push(v)}
  const sh=m=>{if(m&(1<<14))m|=2;for(let h=14;h>=5;h--){let ok=true;for(let k=0;k<5;k++)if(!(m&(1<<(h-k)))){ok=false;break}if(ok)return h}return 0};
  const E=(cat,ks)=>{let x=cat;for(let i=0;i<5;i++)x=x*15+(ks[i]||0);return x};
  let fs=null;for(const s in sm)if(sm[s].length>=5)fs=s;
  if(fs){let fm=0;sm[fs].forEach(v=>fm|=1<<v);const h=sh(fm);if(h)return E(8,[h])}
  const g=[];for(let v=14;v>=2;v--)if(cnt[v])g.push([cnt[v],v]);g.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const kick=(ex,n)=>{const r=[];for(let v=14;v>=2&&r.length<n;v--)if(cnt[v]&&!ex.includes(v))r.push(v);return r};
  if(g[0][0]===4)return E(7,[g[0][1],...kick([g[0][1]],1)]);
  if(g[0][0]===3&&g[1]&&g[1][0]>=2)return E(6,[g[0][1],g[1][1]]);
  if(fs)return E(5,sm[fs].slice().sort((a,b)=>b-a).slice(0,5));
  const h=sh(mask);if(h)return E(4,[h]);
  if(g[0][0]===3)return E(3,[g[0][1],...kick([g[0][1]],2)]);
  if(g[0][0]===2&&g[1]&&g[1][0]===2)return E(2,[g[0][1],g[1][1],...kick([g[0][1],g[1][1]],1)]);
  if(g[0][0]===2)return E(1,[g[0][1],...kick([g[0][1]],3)]);
  return E(0,kick([],5))}
function handName(x){const c=Math.floor(x/15**5);if(c===8&&Math.floor(x/15**4)%15===14)return'Роял-флеш';return HN[c]}
function best5(cs){let best=-1,res=cs.slice(0,5);const n=cs.length;
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++)for(let d=c+1;d<n;d++)for(let e=d+1;e<n;e++){const h=[cs[a],cs[b],cs[c],cs[d],cs[e]],v=eval7(h);if(v>best){best=v;res=h}}return res}
const FULL=[];for(const s of SUITS)for(const r of RANKS)FULL.push({r,s});
// эквити методом Монте-Карло (для решений ИИ и подсказки игроку)
function equity(hole,board,opp,it){if(opp<=0)return 1;const known=new Set(hole.concat(board).map(c=>c.r+c.s));const rest=FULL.filter(c=>!known.has(c.r+c.s));
  const need=opp*2+5-board.length;let score=0;
  for(let i=0;i<it;i++){for(let j=0;j<need;j++){const k=j+Math.floor(Math.random()*(rest.length-j));const t=rest[j];rest[j]=rest[k];rest[k]=t}
    const b=board.concat(rest.slice(opp*2,need)),me=eval7(hole.concat(b));let win=true,ties=0;
    for(let o=0;o<opp;o++){const v=eval7([rest[o*2],rest[o*2+1]].concat(b));if(v>me){win=false;break}if(v===me)ties++}
    if(win)score+=1/(ties+1)}
  return score/it}

/* ---------- стол ---------- */
const G={seats:[],btn:rint(N),deck:[],board:[],boardEls:[],pot:0,cur:0,minRaise:0,sb:10,bb:20,street:0,running:false,seated:false,away:true,resolveHuman:null,revealed:false};
const table=$('#pk-table'),boardEl=$('#pk-board'),potEl=$('#pk-pot'),potV=$('#pk-potv'),infoEl=$('#pk-info'),btnEl=$('#pk-btn');
const dealer=new Dealer($('#pk-dealer'),DEALERS.holdem);const dealerAv=()=>$('#pk-dealer .dav');
for(let i=0;i<N;i++){const [x,y]=POS[i];const root=document.createElement('div');root.className='seat'+(i===0?' me':'');root.style.left=x+'%';root.style.top=y+'%';
  root.innerHTML='<div class="cards"></div><div class="pbox"><div class="pav"></div><div class="pinfo"><b></b><span></span></div><div class="dots"><i></i><i></i><i></i></div><div class="pact"></div></div><div class="hname"></div>';table.append(root);
  const be=document.createElement('div');be.className='pbet';be.style.left=lerp(x,CEN[0],.36)+'%';be.style.top=lerp(y,CEN[1],.36)+'%';be.innerHTML='<i class="mchip"></i><b></b>';table.append(be);
  G.seats.push({i,human:i===0,name:i===0?'Вы':'',root,cards:$('.cards',root),box:$('.pbox',root),av:$('.pav',root),nm:$('.pinfo b',root),st:$('.pinfo span',root),act:$('.pact',root),hn:$('.hname',root),betEl:be,betV:$('b',be),stack:0,b:0,total:0,won:0,folded:false,allIn:false,acted:false,hole:[],els:[],ai:null})}
const me=G.seats[0];me.av.textContent='😎';me.nm.textContent='Вы';
const used=new Set();
function newBot(s){const free=BOTS.filter(b=>!used.has(b.n));const b=free[rint(free.length)];if(s.ai)used.delete(s.ai.n);used.add(b.n);s.ai=b;s.name=b.n;s.av.textContent=b.av;s.nm.textContent=b.n;s.stack=G.bb*(60+rint(90));updSeat(s);pop(s.box)}
/* Режим владельца: показываем карты соперников и будущие карты стола (из колоды: сжигание, флоп, тёрн, ривер) */
const ct=c=>`<b${isRed(c.s)?' style="color:#ff6670"':''}>${c.r}${c.s}</b>`;
function ownerPeek(){const d=G.deck.slice(),out=[];for(let st=G.street+1;st<=3;st++){d.pop();const n=st===1?3:1;out.push(d.splice(-n).reverse().map(ct).join(' '))}
  const names=['Флоп','Тёрн','Ривер'].slice(G.street);const bots=G.seats.filter(s=>!s.human&&s.hole.length&&!s.folded).map(s=>`${s.name}: ${s.hole.map(ct).join(' ')}`);
  peek('holdem',(bots.length?'Соперники: '+bots.join(' · ')+'<br>':'')+(out.length?out.map((t,i)=>names[i]+': '+t).join(' · '):'Карты стола открыты'))}
function updSeat(s){s.st.textContent=s.allIn&&s.stack===0?'Олл-ин':fmt(s.stack)}
function bubble(s,t){s.act.textContent=t;restartAnim(s.act,'on')}
function clearActs(){G.seats.forEach(s=>s.act.classList.remove('on'))}
function setTurn(s){G.seats.forEach(x=>x.root.classList.toggle('turn',x===s))}
/* на телефоне стол вертикальный: места пересаживаются по кругу */
let pkMob=null;function pkPlace(){const w=table.clientWidth;if(!w)return;const m=w<560;if(m===pkMob)return;pkMob=m;(m?POS_M:POS_W).forEach((p,i)=>{POS[i][0]=p[0];POS[i][1]=p[1]});
  G.seats.forEach(s=>{const [x,y]=POS[s.i];s.root.style.left=x+'%';s.root.style.top=y+'%';s.betEl.style.left=lerp(x,CEN[0],.36)+'%';s.betEl.style.top=lerp(y,CEN[1],.36)+'%'});if(G.btn!=null)moveBtn()}
new ResizeObserver(pkPlace).observe(table);
function moveBtn(){const [x,y]=POS[G.btn];btnEl.style.left=(lerp(x,CEN[0],.2)+(x<=50?6:-6))+'%';btnEl.style.top=lerp(y,CEN[1],.2)+'%'}
function log(t){const l=$('#pk-log');l.insertAdjacentHTML('afterbegin',`<div>${t}</div>`);while(l.children.length>40)l.lastChild.remove()}
const alive=()=>G.seats.filter(s=>!s.folded).length;
const potTotal=()=>G.pot+G.seats.reduce((a,s)=>a+s.b,0);
function commit(s,amt){amt=Math.min(amt,s.stack);if(amt<=0)return;s.stack-=amt;s.b+=amt;s.total+=amt;if(s.stack===0)s.allIn=true;
  flyChip(s.box,s.betEl);SFX.chip();updSeat(s);setTimeout(()=>{s.betEl.classList.add('on');s.betV.textContent=fmt(s.b);pop(s.betEl)},420)}
async function collect(){const bs=G.seats.filter(s=>s.b>0);if(!bs.length)return;
  bs.forEach((s,k)=>{flyChip(s.betEl,potEl,'#c99a00',k*70);G.pot+=s.b;s.b=0;s.betEl.classList.remove('on')});SFX.chips();await sleep(600);potV.textContent=fmt(G.pot);pop(potEl)}

/* ---------- действия ---------- */
function apply(s,a){const toCall=G.cur-s.b;let t;
  if(a.a==='fold'){s.folded=true;s.root.classList.add('fold');t='Пас';SFX.flip();s.els.forEach(e=>e.classList.add('sweep'))}
  else if(a.a==='check'){t='Чек';SFX.tick(.4)}
  else if(a.a==='call'){const amt=Math.min(toCall,s.stack);commit(s,amt);t=s.allIn?'Олл-ин':'Колл '+fmt(amt)}
  else{const maxTo=s.b+s.stack,to=Math.min(Math.max(a.to,G.cur+G.minRaise),maxTo),prev=G.cur;commit(s,to-s.b);
    if(to>prev){if(to-prev>=G.minRaise)G.minRaise=to-prev;G.cur=to;G.seats.forEach(x=>{if(x!==s)x.acted=false})}
    t=s.allIn?'Олл-ин '+fmt(to):(prev===0?'Бет ':'Рейз до ')+fmt(to)}
  s.acted=true;bubble(s,t);log(`<b>${s.name}</b>: ${t.toLowerCase()}`)}
async function aiAct(s){
  s.root.classList.add('think');await sleep(me.folded?250+rint(350):650+rint(1000));s.root.classList.remove('think');
  const toCall=G.cur-s.b,opp=alive()-1,n=opp+1,pt=potTotal(),maxTo=s.b+s.stack;
  const e=clamp(equity(s.hole,G.board,opp,G.board.length?260:180)-s.ai.tight+(Math.random()-.5)*.08,0,1);
  const strong=clamp(1.6/n,.3,.72),value=clamp(1.2/n,.24,.6),r=Math.random(),canRaise=s.stack>toCall;
  const raiseTo=f=>{let to=G.cur+Math.max(G.minRaise,Math.round(pt*f/G.bb)*G.bb);if(G.street===0&&G.cur===G.bb)to=Math.max(to,G.bb*(2+rint(3)));to=Math.min(to,maxTo);if(to>=maxTo*.75)to=maxTo;return to};
  if(toCall===0){
    if(canRaise&&e>strong&&r<.85)return{a:'raise',to:raiseTo(e>strong+.15?.9:.6)};
    if(canRaise&&e>value&&r<s.ai.agg)return{a:'raise',to:raiseTo(.5)};
    if(canRaise&&r<s.ai.bluff)return{a:'raise',to:raiseTo(.6)};
    return{a:'check'}}
  const odds=toCall/(pt+toCall);
  if(canRaise&&e>strong&&r<s.ai.agg+.25)return{a:'raise',to:raiseTo(e>strong+.15?1:.75)};
  if(e>=odds-.02||(toCall<=G.bb&&e>value*.6))return{a:'call'};
  if(canRaise&&G.street>0&&r<s.ai.bluff*.4)return{a:'raise',to:raiseTo(.8)};
  return{a:'fold'}}
function humanAct(s){if(G.away)return Promise.resolve({a:G.cur-s.b>0?'fold':'check'});
  return new Promise(res=>{G.resolveHuman=a=>{G.resolveHuman=null;$('#pk-acts').classList.add('hide');res(a)};showActs(s)})}
function showActs(s){const toCall=G.cur-s.b,maxTo=s.b+s.stack,canRaise=s.stack>toCall;$('#pk-acts').classList.remove('hide');
  $('#pk-call').textContent=toCall>0?(toCall>=s.stack?`Олл-ин ${fmt(s.stack)}`:`Колл ${fmt(toCall)}`):'Чек';
  const rg=$('#pk-raise');rg.min=Math.min(G.cur+G.minRaise,maxTo);rg.max=maxTo;rg.step=1;rg.value=Math.min(maxTo,G.street===0&&G.cur===G.bb?G.bb*3:G.cur+G.minRaise);
  [rg,$('#pk-raise-btn'),...$$('[data-pr]')].forEach(x=>x.disabled=!canRaise);updRaise();hint();SFX.tick(.2)}
function updRaise(){const v=+$('#pk-raise').value;$('#pk-raise-btn').textContent=v>=me.b+me.stack?`Олл-ин ${fmt(v)}`:(G.cur===0?`Бет ${fmt(v)}`:`Рейз до ${fmt(v)}`)}
$('#pk-raise').oninput=updRaise;
$$('[data-pr]').forEach(b=>b.onclick=()=>{const rg=$('#pk-raise');const v=b.dataset.pr==='all'?me.b+me.stack:G.cur+Math.round(potTotal()*+b.dataset.pr);rg.value=clamp(v,+rg.min,+rg.max);updRaise();SFX.chip()});
$('#pk-fold').onclick=()=>G.resolveHuman&&G.resolveHuman({a:'fold'});
$('#pk-call').onclick=()=>G.resolveHuman&&G.resolveHuman({a:G.cur-me.b>0?'call':'check'});
$('#pk-raise-btn').onclick=()=>G.resolveHuman&&G.resolveHuman({a:'raise',to:+$('#pk-raise').value});
function hint(){markCombos($('#pk-combos'),me.folded?[]:me.hole,G.board);if(me.folded||!me.hole.length){infoEl.textContent='';return}
  let t;if(G.board.length)t='Ваша рука: '+handName(eval7(me.hole.concat(G.board)));else t=me.hole[0].r===me.hole[1].r?'Карманная пара':me.hole[0].s===me.hole[1].s?'Одномастные':'Разномастные';
  if($('#pk-hint').checked){const eq=equity(me.hole,G.board,alive()-1,500);t+=` · шанс выиграть ≈ ${Math.round(eq*100)}%`;const toCall=G.cur-me.b;if(toCall>0&&G.resolveHuman)t+=` · для колла нужно ${Math.round(toCall/(potTotal()+toCall)*100)}%`}
  infoEl.textContent=t}

async function bettingRound(start){
  G.seats.forEach(s=>s.acted=false);let i=start,guard=0;
  while(guard++<300){
    if(alive()<=1)return;
    const act=G.seats.filter(s=>!s.folded&&!s.allIn);if(!act.length)return;
    if(act.every(s=>s.acted&&s.b===G.cur))return;
    if(act.length===1){const mo=Math.max(0,...G.seats.filter(s=>!s.folded&&s!==act[0]).map(s=>s.b));if(act[0].b>=mo)return}
    const s=G.seats[i];
    if(!s.folded&&!s.allIn&&!(s.acted&&s.b===G.cur)){setTurn(s);const a=s.human?await humanAct(s):await aiAct(s);apply(s,a);setTurn(null);await sleep(280);if(!s.human)hint()}
    i=(i+1)%N}}
async function revealAll(){G.revealed=true;for(const s of G.seats)if(!s.folded&&!s.human){s.els.forEach(e=>e.classList.remove('down'));SFX.flip();await sleep(260)}}
function buildPots(){const c=G.seats.filter(s=>s.total>0),lv=[...new Set(c.map(s=>s.total))].sort((a,b)=>a-b);let prev=0;const pots=[];
  for(const L of lv){let amt=0;for(const s of c)amt+=Math.min(s.total,L)-Math.min(s.total,prev);const el=G.seats.filter(s=>!s.folded&&s.total>=L);const last=pots[pots.length-1];
    if(!el.length){if(last)last.amount+=amt}else if(last&&last.el.length===el.length&&last.el.every(x=>el.includes(x)))last.amount+=amt;else pots.push({amount:amt,el});prev=L}
  return pots}
async function award(list){for(const [w,a] of list){for(let k=0;k<6;k++)flyChip(potEl,w.box,'#c99a00',k*70);}SFX.chips();await sleep(650);
  for(const [w,a] of list){const from=w.stack;w.stack+=a;tween(600,e=>w.st.textContent=fmt(Math.round(lerp(from,w.stack,e))));w.root.classList.add('win');bubble(w,'+'+fmt(a));if(w.human)FX.at(w.box,50,{speed:8})}
  G.pot=0;potV.textContent='0';await sleep(700)}
async function showdown(){
  const al=G.seats.filter(s=>!s.folded),total=G.pot,rake=G.board.length>=3?Math.min(Math.floor(total*.05),G.bb*3):0;
  G.seats.forEach(s=>s.won=0);
  if(al.length===1){const w=al[0];w.won=total-rake;await award([[w,w.won]]);dealer.say(`${w.human?'Вы забираете':w.name+' забирает'} банк ${fmt(w.won)}.`,{voice:!me.folded||w.human,parts:[w.human?'Вы забираете банк.':`${w.name} забирает банк.`]})}
  else{if(!G.revealed)await revealAll();dealer.say('Вскрываемся!',{voice:false});
    al.forEach(s=>{s.score=eval7(s.hole.concat(G.board));s.hn.textContent=handName(s.score);pop(s.hn)});await sleep(1000);
    const pots=buildPots();pots[0].amount-=rake;const res=new Map();
    for(const p of pots){const best=Math.max(...p.el.map(s=>s.score)),ws=p.el.filter(s=>s.score===best),sh=Math.floor(p.amount/ws.length);let rem=p.amount-sh*ws.length;ws.forEach(w=>{res.set(w,(res.get(w)||0)+sh+(rem>0?1:0));if(rem>0)rem--})}
    const list=[...res.entries()].sort((a,b)=>b[1]-a[1]);list.forEach(([w,a])=>w.won=a);
    const top=list[0][0],b5=best5(top.hole.concat(G.board));
    top.els.forEach((e,i)=>e.classList.add(b5.includes(top.hole[i])?'glow':'dim'));G.boardEls.forEach((e,i)=>e.classList.add(b5.includes(G.board[i])?'glow':'dim'));
    await award(list);
    dealer.say(`${list.map(([w])=>w.human?'Вы':w.name).join(' и ')}: ${handName(top.score).toLowerCase()}. Банк ${fmt(list.reduce((a,x)=>a+x[1],0))}.`,{parts:[`Победная комбинация: ${handName(top.score).toLowerCase()}.`]})}
  if(rake)log(`Рейк казино: ${fmt(rake)}`);
  const lw=G.seats.filter(s=>s.won>0).map(s=>`${s.name} +${fmt(s.won)}`).join(', ');log(`<b class="pos">Банк: ${lw}</b>`);
  if(me.total>0||me.won>0){S.st.wager+=me.total;S.st.won+=me.won;logBet('Холдем',me.total,me.won,me.folded?'пас':G.board.length===5&&!me.folded?handName(eval7(me.hole.concat(G.board))):'без вскрытия')}
  S.pkStack=me.stack;save()}

/* ---------- раздача ---------- */
async function playHand(){
  if(G.running||!G.seated)return;G.running=true;ui();
  for(const s of G.seats.slice(1))if(s.stack<G.bb){const old=s.name;newBot(s);log(`${old} покидает стол, садится <b>${s.name}</b>`)}
  G.seats.forEach(s=>{s.b=0;s.total=0;s.won=0;s.folded=false;s.allIn=false;s.acted=false;s.hole=[];s.els=[];s.root.classList.remove('fold','win','turn');s.hn.textContent='';s.betEl.classList.remove('on');updSeat(s)});clearActs();
  await sweep(...G.seats.map(s=>s.cards),boardEl);G.board=[];G.boardEls=[];G.pot=0;potV.textContent='0';G.revealed=false;infoEl.textContent='';
  G.btn=(G.btn+1)%N;moveBtn();G.deck=newDeck();SFX.shuffle();dealer.act('shuffle');dealer.say('Новая раздача!',{voice:false});log('— Новая раздача —');await sleep(800);
  const sbI=(G.btn+1)%N,bbI=(G.btn+2)%N;
  commit(G.seats[sbI],G.sb);bubble(G.seats[sbI],'МБ '+fmt(G.sb));commit(G.seats[bbI],G.bb);bubble(G.seats[bbI],'ББ '+fmt(G.bb));
  G.cur=G.bb;G.minRaise=G.bb;G.street=0;await sleep(550);
  for(let r=0;r<2;r++)for(let k=0;k<N;k++){const s=G.seats[(sbI+k)%N],c=G.deck.pop();s.hole.push(c);dealer.act('deal');dealTo(s.cards,c,{from:dealerAv(),down:!s.human});s.els.push(s.cards.lastElementChild);await sleep(170)}
  await sleep(700);clearActs();hint();ownerPeek();
  await bettingRound((bbI+1)%N);
  for(let st=1;st<=3;st++){
    if(alive()<=1)break;
    await collect();clearActs();
    const actors=G.seats.filter(s=>!s.folded&&!s.allIn).length;
    if(actors<2&&!G.revealed){dealer.say('Олл-ин! Открываем карты.');await revealAll()}
    G.street=st;G.cur=0;G.minRaise=G.bb;G.deck.pop();   // сжигаем карту
    dealer.act('deal');dealer.say(['','Флоп','Тёрн','Ривер'][st],{voice:false});
    const n=st===1?3:1;for(let k=0;k<n;k++){const c=G.deck.pop();G.board.push(c);const p=dealTo(boardEl,c,{from:dealerAv()});G.boardEls.push(boardEl.lastElementChild);if(k===n-1)await p;else await sleep(150)}
    hint();ownerPeek();
    if(actors>=2)await bettingRound((G.btn+1)%N);else await sleep(1000)}
  await collect();clearActs();setTurn(null);
  await showdown();peekClear('holdem');
  G.running=false;ui();
  if(G.away){leave();return}
  if(me.stack<G.bb){dealer.say('У вас закончились фишки. Докупитесь?');showBuyin(true);return}
  if($('#pk-auto').checked)setTimeout(()=>{if(!G.running&&G.seated&&!G.away)playHand()},1800)}
function ui(){$('#pk-next').disabled=G.running||!G.seated;$('#pk-rebuy').disabled=G.running||!G.seated;$('#pk-leave').disabled=G.running||!G.seated}
$('#pk-next').onclick=()=>playHand();

/* ---------- бай-ин ---------- */
let stakeI=0;
$('#pk-stakes').innerHTML=STAKES.map((s,i)=>`<button data-st="${i}" class="${i?'':'on'}">${s[0]} / ${s[1]}</button>`).join('');
$('#pk-stakes').onclick=e=>{const b=e.target.closest('[data-st]');if(!b||G.seated)return;stakeI=+b.dataset.st;$$('#pk-stakes button').forEach(x=>x.classList.toggle('on',x===b));setupBuy();SFX.click()};
function setupBuy(){const bb=G.seated?G.bb:STAKES[stakeI][1],lo=G.seated?bb:bb*20,hi=Math.min(G.seated?bb*100-me.stack:bb*100,Math.floor(S.bal));const r=$('#pk-buy');
  r.min=lo;r.max=Math.max(lo,hi);r.step=bb;r.value=clamp(bb*50,lo,Math.max(lo,hi));$('#pk-buyv').textContent=fmt(+r.value);
  $('#pk-sit').disabled=hi<lo;$('#pk-sit').textContent=hi<lo?'Недостаточно фишек: пополните в кассе':(G.seated?'Докупить':'Сесть за стол');$('#pk-cancel').classList.toggle('hide',!G.seated)}
$('#pk-buy').oninput=()=>$('#pk-buyv').textContent=fmt(+$('#pk-buy').value);
function showBuyin(re){$('#pk-buyin').classList.add('on');$('#pk-stakes').classList.toggle('hide',re);$('#pk-buyin h3').textContent=re?'Докупить фишки':'Сесть за стол';setupBuy()}
$('#pk-sit').onclick=()=>{const v=+$('#pk-buy').value;if(v>S.bal)return toast('Недостаточно фишек');S.bal-=v;renderBal();
  if(!G.seated){[G.sb,G.bb]=STAKES[stakeI];me.stack=v;G.seated=true;G.seats.slice(1).forEach(newBot);log(`Вы сели за стол ${G.sb}/${G.bb} с ${fmt(v)}`);dealer.say(`Добро пожаловать! Блайнды ${G.sb} и ${G.bb}.`)}
  else{me.stack+=v;log(`Докупка ${fmt(v)}`)}
  S.pkStack=me.stack;save();updSeat(me);$('#pk-buyin').classList.remove('on');SFX.chips();ui();if(!G.running)setTimeout(playHand,700)};
$('#pk-cancel').onclick=()=>{$('#pk-buyin').classList.remove('on');if(me.stack<G.bb)leave()};
$('#pk-rebuy').onclick=()=>{if(!G.running)showBuyin(true)};
function leave(){if(!G.seated)return;S.bal+=me.stack;renderBal();log(`Вы встали из-за стола с ${fmt(me.stack)}`);if(me.stack)floatText($('#balbox'),'+'+fmt(me.stack));me.stack=0;S.pkStack=0;save();G.seated=false;
  G.seats.slice(1).forEach(s=>{if(s.ai)used.delete(s.ai.n);s.ai=null;s.name='';s.nm.textContent='';s.av.textContent='';s.st.textContent=''});updSeat(me);
  sweep(...G.seats.map(s=>s.cards),boardEl);G.seats.forEach(s=>{s.betEl.classList.remove('on');s.root.classList.remove('fold','win');s.hn.textContent=''});infoEl.textContent='';showBuyin(false);ui()}
$('#pk-leave').onclick=()=>{if(!G.running)leave()};
PAGES.holdem={show(){G.away=false;if(!G.seated){showBuyin(false);setTimeout(()=>dealer.say('Добрый вечер! Присаживайтесь за стол.'),400)}ui()},
  hide(){G.away=true;if(G.resolveHuman)G.resolveHuman({a:G.cur-me.b>0?'fold':'check'});if(!G.running&&G.seated)leave()}};
moveBtn();ui();updSeat(me);
/* ---------- таблица комбинаций сбоку стола ---------- */
const COMBOS=[['Роял-флеш','A♠ K♠ Q♠ J♠ 10♠','Стрит от десятки до туза одной масти'],['Стрит-флеш','9♥ 8♥ 7♥ 6♥ 5♥','Пять карт подряд одной масти'],
  ['Каре','Q♠ Q♥ Q♦ Q♣ 5♠','Четыре карты одного достоинства'],['Фулл-хаус','K♠ K♥ K♦ 7♣ 7♠','Сет и пара'],['Флеш','A♦ J♦ 8♦ 6♦ 2♦','Пять карт одной масти'],
  ['Стрит','10♣ 9♦ 8♠ 7♥ 6♣','Пять карт подряд'],['Сет','8♠ 8♥ 8♦ K♣ 3♠','Три карты одного достоинства'],['Две пары','J♠ J♥ 4♦ 4♣ A♠','Две разные пары'],
  ['Пара','10♠ 10♥ K♦ 6♣ 3♠','Две карты одного достоинства'],['Старшая карта','A♠ Q♦ 9♣ 6♥ 3♠','Ничего не собрано — решает старшая карта']];
const catOf=x=>{const c=Math.floor(x/15**5);return c===8&&Math.floor(x/15**4)%15===14?9:c};
function combos(el){el.innerHTML=COMBOS.map(([n,ex,d],i)=>`<div class="pkc" data-c="${9-i}" title="${d}"><b>${n}</b><span>${ex.split(' ').map(c=>`<i class="${/[♥♦]/.test(c)?'r':''}">${c}</i>`).join('')}</span><em></em></div>`).join('')}
/* подсвечивает комбинацию игрока (золотом) и комбинацию, которая лежит на самом столе (рамкой) */
function markCombos(el,hole,board){if(!el)return;hole=(hole||[]).filter(Boolean);board=(board||[]).filter(Boolean);
  const my=hole.length?catOf(eval7(hole.concat(board))):-1,tb=board.length>=3?catOf(eval7(board)):-1;
  $$('.pkc',el).forEach(r=>{const c=+r.dataset.c,on=c===my,t=c===tb;
    if(on&&!r.classList.contains('me'))restartAnim(r,'flash');
    r.classList.toggle('me',on);r.classList.toggle('tbl',t);$('em',r).textContent=on&&t?'у вас и на столе':on?'у вас':t?'на столе':''})}
window.soloTable=()=>G.seated?me.stack:0;
window.soloLeave=()=>{if(!G.seated)return;G.away=true;me.folded=true;if(G.resolveHuman)G.resolveHuman({a:'fold'});S.bal+=me.stack;me.stack=0;S.pkStack=0;G.seated=false;renderBal();save();updSeat(me);ui()};
window.PKX={eval7,handName,best5,equity,BOTS,STAKES,combos,markCombos};
})();

PKX.combos($('#pk-combos'));
