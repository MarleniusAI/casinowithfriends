/* =========================================================
   ДУРАК (подкидной или переводной) — общий движок для игры с ИИ и онлайн.
   36 карт (6–туз) или 52 (2–туз). В переводном отбивающийся может положить карту
   того же достоинства и перевести атаку на следующего игрока.
   козырь — нижняя карта колоды. Подкидывать
   могут все, кроме отбивающегося, не больше 6 карт за ход и не
   больше, чем карт было у отбивающегося. Кто остался с картами — дурак.
   ========================================================= */
const DURAK=(()=>{
const DR=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const dv=c=>DR.indexOf(c.r)-4;   // шестёрка = 0, двойка = −4
const same=(a,b)=>!!a&&!!b&&a.r===b.r&&a.s===b.s;
const SUIT_NAME={'♠':'пики','♥':'черви','♦':'бубны','♣':'трефы'};
function deckN(n){const d=[];for(const s of SUITS)for(const r of (n===52?DR:DR.slice(4)))d.push({r,s});return shuffle(d)}
const VAR_NAME={podk:'подкидной',perev:'переводной'};
const rulesText=o=>`${o.tr?'Переводной':'Подкидной'} · ${o.deck===52?"52 карты":"36 карт"}`;
const beats=(d,a,tr)=>d.s===a.s?dv(d)>dv(a):d.s===tr&&a.s!==tr;
const cost=(c,tr)=>(c.s===tr?100:0)+dv(c);

class Game{
  constructor(players,opt={}){this.opt={deck:opt.deck===52?52:36,tr:!!opt.tr};
    this.ps=players.map(p=>Object.assign({},p,{hand:[],out:false}));
    this.deck=deckN(this.opt.deck);this.trumpCard=this.deck[0];this.trump=this.trumpCard.s;
    for(let k=0;k<6;k++)for(const p of this.ps)p.hand.push(this.deck.pop());
    let best=-1,bv=99;this.ps.forEach((p,i)=>p.hand.forEach(c=>{if(c.s===this.trump&&dv(c)<bv){bv=dv(c);best=i}}));
    this.firstTrump=best>=0?this.ps[best].hand.find(c=>c.s===this.trump&&dv(c)===bv):null;
    if(best<0)best=rint(this.ps.length);
    this.discard=0;this.over=false;this.durak=null;this.outOrder=[];this.seq=0;this.lastRes=null;this.newRound(best)}
  next(i){const n=this.ps.length;for(let k=1;k<=n;k++){const j=(i+k)%n;if(!this.ps[j].out)return j}return i}
  newRound(att){this.att=att;this.def=this.next(att);this.table=[];this.taking=false;this.passed=new Set();this.limit=Math.min(6,this.ps[this.def].hand.length);this.seq++}
  idx(pid){return this.ps.findIndex(p=>p.id===pid)}
  ranks(){const s=new Set();this.table.forEach(t=>{s.add(t.a.r);if(t.d)s.add(t.d.r)});return s}
  undef(){return this.table.filter(t=>!t.d).length}
  canAttack(i,c){const p=this.ps[i];if(this.over||!p||p.out||i===this.def||!p.hand.some(h=>same(h,c)))return false;
    if(!this.table.length)return i===this.att;
    if(this.table.length>=this.limit)return false;
    if(!this.taking&&this.undef()+1>this.ps[this.def].hand.length)return false;
    return this.ranks().has(c.r)}
  canAny(i){return this.ps[i].hand.some(c=>this.canAttack(i,c))}
  /* перевод: пока ни одна карта не отбита, отбивающийся кладёт карту того же достоинства — атака уходит дальше */
  canTransfer(i,c){if(!this.opt.tr||this.over||i!==this.def||this.taking||!this.table.length)return false;const p=this.ps[i];
    if(!p.hand.some(h=>same(h,c))||this.table.some(t=>t.d||t.a.r!==c.r))return false;
    const nd=this.next(i);return nd!==i&&this.ps[nd].hand.length>=this.table.length+1}
  /* ход: {a:'attack',c} | {a:'defend',ti,c} | {a:'take'} | {a:'pass'} */
  apply(pid,m){const i=this.idx(pid);if(i<0||this.over||!m)return false;const p=this.ps[i];
    if(m.a==='attack'){if(!this.canAttack(i,m.c))return false;p.hand=p.hand.filter(h=>!same(h,m.c));this.table.push({a:m.c,d:null,by:i});this.passed.clear()}
    else if(m.a==='defend'){const t=this.table[m.ti];if(i!==this.def||this.taking||!t||t.d||!p.hand.some(h=>same(h,m.c))||!beats(m.c,t.a,this.trump))return false;
      p.hand=p.hand.filter(h=>!same(h,m.c));t.d=m.c;this.passed.clear()}
    else if(m.a==='transfer'){if(!this.canTransfer(i,m.c))return false;p.hand=p.hand.filter(h=>!same(h,m.c));this.table.push({a:m.c,d:null,by:i});
      this.att=i;this.def=this.next(i);this.limit=Math.min(6,this.table.length+this.ps[this.def].hand.length);this.passed.clear();this.lastTr={by:p.id,to:this.ps[this.def].id}}
    else if(m.a==='take'){if(i!==this.def||this.taking||!this.undef())return false;this.taking=true;this.passed.clear()}
    else if(m.a==='pass'){if(i===this.def||p.out||!this.table.length||this.passed.has(i))return false;this.passed.add(i)}
    else return false;
    this.seq++;return true}
  /* 'beat' — отбился, 'take' — забирает, null — раунд продолжается */
  status(){if(this.over||!this.table.length)return null;
    const done=this.ps.every((p,i)=>i===this.def||p.out||this.passed.has(i)||!this.canAny(i));
    if(this.taking)return done?'take':null;
    if(this.undef())return null;
    return done?'beat':null}
  finish(){const st=this.status();if(!st)return null;const D=this.ps[this.def],took=st==='take',cards=this.table.flatMap(t=>t.d?[t.a,t.d]:[t.a]);
    if(took)D.hand.push(...cards);else this.discard+=cards.length;
    const n=this.ps.length,order=[];for(let k=0;k<n;k++){const j=(this.att+k)%n;if(j!==this.def)order.push(j)}order.push(this.def);
    for(const j of order){const p=this.ps[j];if(p.out)continue;while(p.hand.length<6&&this.deck.length)p.hand.push(this.deck.pop())}
    const fresh=[];this.ps.forEach((p,j)=>{if(!p.out&&!p.hand.length&&!this.deck.length){p.out=true;this.outOrder.push(p.id);fresh.push(p.id)}});
    this.lastRes={took,by:D.id,n:cards.length,out:fresh};
    const left=this.ps.filter(p=>!p.out);
    if(left.length<=1){this.over=true;this.durak=left.length?left[0].id:null;this.table=[];this.seq++;return this.lastRes}
    let nx;if(took)nx=this.next(this.def);else nx=D.out?this.next(this.def):this.def;
    this.newRound(nx);return this.lastRes}
  view(pid){const me=this.idx(pid);
    return{seq:this.seq,me,tr:this.opt.tr,dn:this.opt.deck,ctr:me>=0&&this.opt.tr?this.ps[me].hand.filter(c=>this.canTransfer(me,c)):[],trump:this.trump,trumpCard:this.trumpCard,deck:this.deck.length,discard:this.discard,att:this.att,def:this.def,taking:this.taking,limit:this.limit,
      over:this.over,durak:this.durak,last:this.lastRes,table:this.table.map(t=>({a:t.a,d:t.d,by:t.by})),hand:me>=0?this.ps[me].hand.slice():[],
      can:me>=0?this.ps[me].hand.filter(c=>this.canAttack(me,c)):[],
      players:this.ps.map((p,i)=>({id:p.id,name:p.name,av:p.av||'',col:p.col||'',bot:!!p.bot,n:p.hand.length,out:p.out,passed:this.passed.has(i)}))}}
}

/* ---------- ИИ ---------- */
function bot(g,i){if(g.over)return null;const p=g.ps[i],tr=g.trump;if(!p||p.out)return null;
  if(i===g.def){if(g.taking)return null;const ti=g.table.findIndex(t=>!t.d);if(ti<0)return null;const a=g.table[ti].a;
    const trs=p.hand.filter(c=>g.canTransfer(i,c)).sort((x,y)=>cost(x,tr)-cost(y,tr));
    if(trs.length&&(trs[0].s!==tr||!g.deck.length))return{a:'transfer',c:trs[0]};
    const opts=p.hand.filter(c=>beats(c,a,tr)).sort((x,y)=>cost(x,tr)-cost(y,tr));
    if(!opts.length)return trs.length?{a:'transfer',c:trs[0]}:{a:'take'};const c=opts[0];
    // не тратить старшие козыри в начале партии на мелочь
    if(c.s===tr&&dv(c)>=6&&g.deck.length>8&&a.s!==tr&&dv(a)<5&&g.table.length<3)return{a:'take'};
    return{a:'defend',ti,c}}
  if(g.passed.has(i))return null;
  if(!g.table.length){if(i!==g.att)return null;const cnt={};p.hand.forEach(c=>cnt[c.r]=(cnt[c.r]||0)+1);
    const c=p.hand.slice().sort((x,y)=>(cost(x,tr)-(cnt[x.r]>1?.5:0))-(cost(y,tr)-(cnt[y.r]>1?.5:0)))[0];return c?{a:'attack',c}:null}
  const opts=p.hand.filter(c=>g.canAttack(i,c)).filter(c=>c.s!==tr?(dv(c)<=4||!g.deck.length||g.taking&&dv(c)<=6):(!g.deck.length&&g.taking))
    .sort((x,y)=>cost(x,tr)-cost(y,tr));
  if(opts.length)return{a:'attack',c:opts[0]};
  return g.canAny(i)?{a:'pass'}:null}
/* автоход при тайм-ауте */
function auto(g,i){if(i===g.def)return g.taking?null:g.undef()?{a:'take'}:null;if(!g.table.length)return bot(g,i);return g.canAny(i)&&!g.passed.has(i)?{a:'pass'}:null}

/* ---------- отрисовка стола ---------- */
class View{
  constructor(box,h){this.box=box;this.h={act:m=>{this.noteFly(m);h.act(m)}};this.sel=null;this.seen=new Set();
    box.innerHTML=`<div class="dk-table felt"><div class="dk-opps"></div>
      <div class="dk-mid"><div class="dk-deck"><div class="dk-trump"></div><div class="dk-pile"></div><b class="dk-dn"></b></div>
        <div class="dk-field"></div><div class="dk-bito"><div class="dk-pile"></div><span></span></div></div>
      <div class="dk-status"></div><div class="dk-over hide"><div class="mbox"><h3></h3><p></p><div class="dk-overbtns"></div></div></div></div>
      <div class="dk-me"><div class="dk-myname"></div><div class="dk-hand"></div><div class="dk-btns"><button class="btn lg primary hide" data-dk="pass"></button><button class="btn lg hide dk-trbtn" data-dkt="1">➡ Перевести</button><button class="btn lg hide" data-dk="take">Беру</button></div></div>`;
    $$('.dk-pile',box).forEach(x=>x.append(makeCard(null,true)));
    box.addEventListener('click',e=>{const b=e.target.closest('[data-dk]');if(b&&!b.disabled){SFX.click();this.h.act({a:b.dataset.dk})}
      if(e.target.closest('[data-dkt]')&&this.sel){const c=this.sel;this.sel=null;SFX.card();this.h.act({a:'transfer',c});return}
      const hc=e.target.closest('.dk-hand .card3d');if(hc)this.clickHand(+hc.dataset.i);
      const tc=e.target.closest('.dk-pair');if(tc&&this.sel)this.clickTarget(+tc.dataset.i)})}
  key(c){return c.r+c.s}
  /* запоминаем, откуда полетела моя карта, чтобы на столе она «приехала» из руки */
  noteFly(m){if(!m||!m.c||!this.hand)return;const i=this.hand.findIndex(x=>same(x,m.c));const el=i>=0&&$(`.dk-hand .card3d[data-i="${i}"]`,this.box);
    if(el){this.flyKey=this.key(m.c);this.flyRect=el.getBoundingClientRect()}}
  oppEl(id){return id!=null&&[...$$('.dk-opp',this.box)].find(d=>d.dataset.id===String(id))}
  card(c,cls=''){const el=makeCard(c);if(cls)el.className+=' '+cls;const k=c?this.key(c):'';if(c&&!this.seen.has(k)){el.classList.add('dk-new');this.seen.add(k)}return el}
  role(v){return v.me<0?'watch':v.me===v.def?'def':'att'}
  targets(c){const v=this.v;return v.table.map((t,i)=>!t.d&&beats(c,t.a,v.trump)?i:-1).filter(i=>i>=0)}
  clickHand(i){const v=this.v,c=this.hand[i];if(!v||!c||v.over)return;const r=this.role(v);
    if(r==='att'){if(v.can.some(x=>same(x,c))){SFX.card();this.h.act({a:'attack',c})}else{toast(v.table.length?'Подкинуть можно только карту того же достоинства, что на столе':v.me===v.att?'Сейчас нельзя':'Сейчас ходит другой игрок');}return}
    if(r==='def'){if(v.taking)return;const ts=this.targets(c),ct=(v.ctr||[]).some(x=>same(x,c));
      if(ct&&!ts.length){SFX.card();this.sel=null;this.h.act({a:'transfer',c});return}
      if(ct){this.sel=c;this.render(v);toast('Выберите карту на столе, чтобы побить, или нажмите «Перевести»');return}
      if(!ts.length){toast('Этой картой нечего побить');return}
      if(ts.length===1){SFX.card();this.sel=null;this.h.act({a:'defend',ti:ts[0],c});return}
      this.sel=c;this.render(v);toast('Выберите, какую карту бить')}}
  clickTarget(ti){const c=this.sel;this.sel=null;if(this.targets(c).includes(ti)){SFX.card();this.h.act({a:'defend',ti,c})}else this.render(this.v)}
  render(v,extra={}){this.v=v;const B=this.box,me=v.me,r=this.role(v),tr=v.trump;
    if(v.seq<this.lastSeq||extra.reset){this.seen.clear()}this.lastSeq=v.seq;
    const J=JSON.stringify,sk=this.sel?this.key(this.sel):'';this._s=this._s||{};const chg=(k,val)=>{const s=J(val);if(this._s[k]===s&&!extra.reset)return false;this._s[k]=s;return true};
    // соперники
    if(chg('o',[v.players,v.att,v.def,v.taking,v.over,v.durak,v.table.length,me])){const opp=$('.dk-opps',B);opp.innerHTML='';const n=v.players.length;
    for(let k=1;k<=n;k++){const i=me<0?k-1:(me+k)%n;if(i===me)continue;const p=v.players[i];if(!p)continue;
      const d=document.createElement('div');d.dataset.id=p.id;d.className='dk-opp'+(i===v.att&&v.table.length===0&&!v.over?' turn':'')+(i===v.def&&!v.over?' def':'')+(p.out?' out':'');
      if(p.col)d.style.setProperty('--c',p.col);
      const tag=p.out?(v.durak===p.id?'🤡 Дурак':'Вышел'):i===v.def?(v.taking?'Берёт':'Отбивается'):i===v.att?'Ходит':p.passed?'Бито':'';
      d.innerHTML=`<div class="dk-backs"></div><div class="dk-oname"><span class="dk-av">${p.av||OL_ESC(p.name[0]||'?')}</span><b>${OL_ESC(p.name)}</b><i>${p.n}</i></div>${tag?`<div class="dk-tag">${tag}</div>`:''}`;
      const bk=$('.dk-backs',d);for(let j=0;j<Math.min(p.n,8);j++)bk.append(makeCard(null,true));opp.append(d)}}
    // колода и козырь
    if(chg('k',[v.trumpCard,v.deck,v.discard])){const tc=$('.dk-trump',B);tc.innerHTML='';tc.append(makeCard(v.trumpCard));tc.classList.toggle('gone',v.deck===0);
    $('.dk-deck .dk-pile',B).classList.toggle('hide',v.deck<=1);$('.dk-dn',B).textContent=v.deck?v.deck:SUIT_NAME[tr];
    $('.dk-deck',B).title='Козырь: '+SUIT_NAME[tr];
    $('.dk-bito',B).classList.toggle('hide',!v.discard);$('.dk-bito span',B).textContent='Бито: '+v.discard}
    // стол
    if(chg('f',[v.table,sk,v.over])){const f=$('.dk-field',B);
    // раунд закончился: карты со стола уезжают в «бито» или к тому, кто забрал
    const old=$$('.card3d',f);if(old.length&&!v.table.length&&!extra.reset&&v.last&&v.last!==this.ghostLast){this.ghostLast=v.last;const L=v.last,mp0=me>=0?v.players[me]:null;
      const tgt=L.took?(mp0&&L.by===mp0.id?$('.dk-hand',B):this.oppEl(L.by)):$('.dk-bito',B).classList.contains('hide')?$('.dk-bito',B).parentElement:$('.dk-bito',B);
      ghostTo(old,tgt,{fade:true})}
    f.innerHTML='';
    v.table.forEach((t,i)=>{const pr=document.createElement('div');pr.className='dk-pair';pr.dataset.i=i;
      if(this.sel&&!t.d&&beats(this.sel,t.a,tr))pr.classList.add('target');
      pr.append(this.card(t.a,'dk-a'));if(t.d)pr.append(this.card(t.d,'dk-d'));f.append(pr)});
    // новые карты на столе прилетают: мои — из руки, чужие — от соперника
    const was=this.tKeys||new Set();this.tKeys=new Set(v.table.flatMap(t=>t.d?[this.key(t.a),this.key(t.d)]:[this.key(t.a)]));
    if(!extra.reset)$$('.dk-pair .card3d',f).filter(el=>{const t=v.table[+el.parentElement.dataset.i];return !was.has(this.key(el.classList.contains('dk-d')?t.d:t.a))}).forEach(el=>{const pi=+el.parentElement.dataset.i,t=v.table[pi],isD=el.classList.contains('dk-d');let rect=null;
      const k=this.key(isD?t.d:t.a);if(k===this.flyKey&&this.flyRect){rect=this.flyRect;this.flyRect=null}
      else{const who=isD?v.def:t.by;const o=who!=null&&who!==me&&v.players[who]?this.oppEl(v.players[who].id):null;if(o)rect=o.getBoundingClientRect()}
      if(rect){el.classList.remove('dk-new');flyFrom(el,rect,{rot:isD?-20:-8,cls:isD?'flyd':'fly'})}});
    if(!v.table.length&&!v.over)f.innerHTML=`<div class="dk-empty">Козырь — ${SUIT_NAME[tr]} ${tr}<small>${rulesText({tr:v.tr,deck:v.dn||36})}</small></div>`}
    // моя рука
    if(chg('h',[v.hand,v.can,r,v.taking,sk,v.table,v.over])){const H=$('.dk-hand',B);H.innerHTML='';
    const hand=v.hand.slice().sort((a,b)=>(a.s===tr)-(b.s===tr)||SUITS.indexOf(a.s)-SUITS.indexOf(b.s)||dv(a)-dv(b));this.hand=hand;
    hand.forEach((c,i)=>{let ok=false;if(r==='att')ok=v.can.some(x=>same(x,c));else if(r==='def'&&!v.taking)ok=this.targets(c).length>0||(v.ctr||[]).some(x=>same(x,c));
      const el=this.card(c,(ok?'ok':'')+(this.sel&&same(this.sel,c)?' sel':'')+(c.s===tr?' tr':''));el.dataset.i=i;H.append(el)});
    H.style.setProperty('--n',hand.length);
    // добор: новые карты едут в руку из колоды
    if(this.handInit&&!extra.reset){const dk=$('.dk-deck',B).getBoundingClientRect();let n=0;$$('.dk-new',H).forEach(el=>{el.classList.remove('dk-new');flyFrom(el,dk,{delay:n++*70,rot:-25})})}
    this.handInit=true}
    const mp=me>=0?v.players[me]:null;
    $('.dk-myname',B).innerHTML=mp?`<b>${OL_ESC(mp.name)}</b>${me===v.def&&!v.over?`<span class="dk-tag">${v.taking?'Вы берёте':'Вы отбиваетесь'}</span>`:me===v.att&&!v.over?'<span class="dk-tag">Ваш ход</span>':''}`:'';
    // кнопки
    const pb=$('[data-dk=pass]',B),tb=$('[data-dk=take]',B);
    const canPass=r==='att'&&mp&&!mp.out&&v.table.length>0&&!mp.passed&&v.can.length>0&&!v.over;
    pb.classList.toggle('hide',!canPass);pb.textContent=v.taking?'Хватит, забирай':'Бито';
    tb.classList.toggle('hide',!(r==='def'&&!v.taking&&v.table.some(t=>!t.d)&&!v.over));
    $('[data-dkt]',B).classList.toggle('hide',!(r==='def'&&this.sel&&(v.ctr||[]).some(x=>same(x,this.sel))));
    // статус
    const P=i=>v.players[i]?v.players[i].name:'';let st='';
    if(v.over)st='Партия окончена';
    else if(r==='watch')st=`${P(v.att)} ходит под ${P(v.def)}`;
    else if(!v.table.length)st=me===v.att?'Ваш ход: положите любую карту':`Ходит ${P(v.att)}`;
    else if(r==='def')st=v.taking?'Вы забираете карты — соперники могут подкинуть ещё':v.table.some(t=>!t.d)?(v.ctr&&v.ctr.length?'Отбейтесь или переведите картой того же достоинства — или «Беру»':'Отбейтесь: нажмите на свою карту (старше той же масти или козырь) — или «Беру»'):'Вы отбились — ждём, подкинут ли ещё';
    else st=v.taking?`${P(v.def)} забирает — можно подкинуть ещё`:canPass?'Можно подкинуть карту того же достоинства или нажать «Бито»':`${P(v.def)} отбивается`;
    if(extra.timer)st+=' · '+extra.timer;
    $('.dk-status',B).textContent=st;
    if(v.last&&v.last!==this.lastShown){this.lastShown=v.last;}
    // конец партии
    const ov=$('.dk-over',B);ov.classList.toggle('hide',!v.over||!!extra.noOver);
    if(v.over&&!extra.noOver){const md=v.durak===(mp&&mp.id);$('h3',ov).textContent=v.durak===null?'Ничья!':md?'Вы — дурак 🤡':mp?'Вы не дурак! 🎉':(P(v.players.findIndex(p=>p.id===v.durak))+' — дурак');
      $('p',ov).innerHTML=extra.overText||'';$('.dk-overbtns',ov).innerHTML=extra.overBtns||''}}
}
const OL_ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
return{Game,bot,auto,View,beats,same,dv,SUIT_NAME,VAR_NAME,rulesText}})();
