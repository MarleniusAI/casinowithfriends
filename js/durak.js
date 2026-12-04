/* =========================================================
   ДУРАК против ИИ: 1–3 соперника, ставка по желанию.
   Дурак теряет ставку, остальные делят её между собой.
   ========================================================= */
(()=>{
const STK=[0,100,500,1000,5000];let opp=1,stake=100,vr=S.dkVar||'podk',dn=S.dkDeck||36,g=null,gen=0,bt=null;
const view=new DURAK.View($('#dk-box'),{act:m=>{if(!g||g.over)return;if(g.apply('me',m))after()}});
$('#dk-opp').innerHTML=[1,2,3].map(n=>`<button data-o="${n}"${n===opp?' class="on"':''}>${n}</button>`).join('');
$('#dk-stake').innerHTML=STK.map(s=>`<button data-s="${s}"${s===stake?' class="on"':''}>${s?fmt(s):'На интерес'}</button>`).join('');
const info=()=>{$('#dk-payinfo').innerHTML=stake?`Не останетесь дураком — получите <b>${fmt(stake+Math.floor(stake/opp))}</b> (ставка ${fmt(stake)}). Останетесь — ставка сгорит.`:'Игра без фишек, просто на интерес.'};
$('#dk-opp').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;opp=+b.dataset.o;$$('#dk-opp button').forEach(x=>x.classList.toggle('on',x===b));info();SFX.click()};
$('#dk-stake').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;stake=+b.dataset.s;$$('#dk-stake button').forEach(x=>x.classList.toggle('on',x===b));info();SFX.click()};
const segSet=(id,attr,val)=>$$('#'+id+' button').forEach(x=>x.classList.toggle('on',x.dataset[attr]===String(val)));segSet('dk-var','v',vr);segSet('dk-deckn','n',dn);
$('#dk-var').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;vr=S.dkVar=b.dataset.v;save();segSet('dk-var','v',vr);SFX.click()};
$('#dk-deckn').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;dn=S.dkDeck=+b.dataset.n;save();segSet('dk-deckn','n',dn);SFX.click()};
info();
function start(){if(stake&&!canBet(stake))return;if(stake)take(stake);gen++;clearTimeout(bt);
  const bots=shuffle(PKX.BOTS.slice()).slice(0,opp);
  g=new DURAK.Game([{id:'me',name:'Вы'},...bots.map((b,i)=>({id:'b'+i,name:b.n,av:b.av,bot:true}))],{deck:dn,tr:vr==='perev'});
  $('#dk-setup').classList.add('hide');$('#dk-box').classList.remove('hide');SFX.shuffle&&SFX.shuffle();
  render(true);const f=g.ps[g.att];
  toast(g.firstTrump?`${f.id==='me'?'Вы ходите':'Первым ходит '+f.name} — младший козырь ${g.firstTrump.r}${g.firstTrump.s}`:`Первым ходит ${f.name}`);loop()}
$('#dk-start').onclick=start;
/* Режим владельца (только игра с ботами): карты соперников и следующие карты колоды */
const ct=c=>`<b${isRed(c.s)?' style="color:#ff6670"':''}>${c.r}${c.s}</b>`;
function ownerPeek(){if(g.over)return peekClear('durak');const bots=g.ps.filter(p=>p.bot&&!p.out).map(p=>`${p.name}: ${p.hand.map(ct).join(' ')||'—'}`);
  peek('durak',bots.join('<br>')+'<br>Колода (след. карты): '+(g.deck.length?g.deck.slice(-3).reverse().map(ct).join(' '):'пуста'))}
function render(reset){ownerPeek();view.render(g.view('me'),{reset,overText:g.over?overText():'',overBtns:'<button class="btn primary lg" data-dka="again">Ещё партию</button><button class="btn" data-dka="menu">Настройки</button>'})}
$('#dk-box').addEventListener('click',e=>{const b=e.target.closest('[data-dka]');if(!b)return;SFX.click();if(b.dataset.dka==='again')start();else{$('#dk-setup').classList.remove('hide');$('#dk-box').classList.add('hide')}});
let payTxt='';
function overText(){return payTxt}
function after(){render();loop()}
function loop(){clearTimeout(bt);const my=gen;if(!g)return;if(g.over)return end();
  const st=g.status();
  if(st){bt=setTimeout(()=>{if(my!==gen)return;const r=g.finish();const D=g.ps.find(p=>p.id===r.by);
      if(r.took){SFX.card();toast(D.id==='me'?'Вы забрали карты':`${D.name} забирает карты`)}else{SFX.flip();toast(D.id==='me'?'Бито! Вы отбились':`Бито! ${D.name} отбился`)}
      r.out.forEach(id=>{if(id!=='me'&&!g.over)toast(`${g.ps.find(p=>p.id===id).name} вышел из игры`)});
      render();loop()},1200);return}
  const n=g.ps.length,order=[g.def];for(let k=0;k<n;k++)order.push((g.att+k)%n);
  for(const i of order){const p=g.ps[i];if(!p.bot||p.out)continue;const m=DURAK.bot(g,i);if(!m)continue;
    bt=setTimeout(()=>{if(my!==gen)return;if(g.apply(p.id,m)){if(m.a!=='pass')SFX.card()}else g.passed.add(i);after()},m.a==='pass'?350:700+rint(400));return}}
function end(){const me=g.ps[0];let pay=0;
  if(g.durak===null){pay=stake;payTxt=stake?`Все вышли одновременно — ставка ${fmt(stake)} возвращается`:'Все вышли одновременно'}
  else if(g.durak==='me'){payTxt=stake?`Ставка ${fmt(stake)} сгорела. Отыграйтесь!`:'Не повезло — попробуйте ещё раз';SFX.lose&&SFX.lose()}
  else{pay=stake?stake+Math.floor(stake/opp):0;payTxt=stake?`Выигрыш: <b>+${fmt(pay-stake)}</b> (на счёт ${fmt(pay)})`:'Отличная игра!';if(stake)FX.at($('#dk-box'),40,{speed:6});SFX.win&&SFX.win()}
  if(stake){give(pay);logBet('Дурак',stake,pay,g.durak==='me'?'дурак':g.durak===null?'ничья':'не дурак')}
  render()}
PAGES.durak={show(){}};
})();
