/* ОНЛАЙН-ХОЛДЕМ: No-Limit, 5 мест для друзей (+ боты по желанию хоста). Рейк 5% (≤3 ББ) при открытом флопе. */
(()=>{
const N=5,TURN_MS=30000,POS_W=[[50,82],[9,49],[27,15],[73,15],[91,49]],POS_M=[[50,86],[14,64],[20,30],[80,30],[86,64]],CEN=[50,48];
const BOTC=['#9aa3b8','#b89a9a','#9ab8a0','#b0a0c8'];

class Server{
  constructor(api){this.api=api;this.seats=Array(N).fill(null);this.stI=0;this.btn=0;this.hand=0;this.board=[];this.pot=0;this.cur=0;this.minR=0;
    this.phase='wait';this.log=[];this.turnI=-1;this.wait=null;this.dead=false;this.show=false;this.loop()}
  get sb(){return PKX.STAKES[this.stI][0]}get bb(){return PKX.STAKES[this.stI][1]}
  L(t){this.log.unshift(t);this.log.length=Math.min(this.log.length,30)}
  async w(ms){await sleep(ms);if(this.dead)throw 'dead'}
  seatOf(pid){return this.seats.findIndex(s=>s&&s.pid===pid)}
  async loop(){try{while(!this.dead){this.cleanup();
      const ready=this.seats.filter(s=>s&&!s.leaving&&s.stack>=this.bb);
      if(ready.length>=2&&this.seats.some(s=>s&&s.pid)){await this.playHand();await this.w(4200)}
      else{if(this.phase!=='wait'){this.phase='wait';this.api.sync()}await this.w(800)}}}
    catch(e){if(e!=='dead')console.error(e)}}
  cleanup(){let ch=false;this.seats.forEach((s,i)=>{if(!s)return;
      if(s.leaving){if(!s.gone&&s.stack>0)this.api.wallet(s.pid,s.stack);this.L(`${s.name} встал из-за стола`);this.seats[i]=null;ch=true}
      else if(s.bot&&s.stack<this.bb){s.stack=this.bb*(60+rint(80));ch=true}});if(ch)this.api.sync()}
  newBot(i){const used=new Set(this.seats.filter(Boolean).map(s=>s.name)),free=PKX.BOTS.filter(b=>!used.has(b.n));if(!free.length)return;const b=free[rint(free.length)];
    this.seats[i]={pid:null,bot:b,name:b.n,av:b.av,col:BOTC[i%BOTC.length],stack:this.bb*(60+rint(80)),b:0,total:0,hole:[],act:'',actN:0};this.L(`🤖 ${b.n} садится за стол`)}
  act(pid,m){const a=this.api,i=this.seatOf(pid),p=a.player(pid);
    if(m.a==='sit'&&i<0){const j=Number.isInteger(m.seat)&&!this.seats[m.seat]?m.seat:this.seats.findIndex(s=>!s);const buy=Math.floor(+m.buy);
      if(j<0||!(buy>=this.bb*20&&buy<=this.bb*200)||a.bal(pid)<buy)return;a.wallet(pid,-buy);
      this.seats[j]={pid,name:p.name,col:p.col,av:'',stack:buy,b:0,total:0,hole:[],act:'',actN:0};this.L(`${p.name} садится с ${fmt(buy)}`);a.ev({k:'chips'});a.sync();return}
    if(i<0)return;const s=this.seats[i];
    if(m.a==='stand'){if(s.inHand&&this.phase==='hand'){s.leaving=true;if(this.wait&&this.wait.i===i)this.wait.res({a:'fold'});else if(!s.folded){s.folded=true;s.act='Пас';s.actN++}a.sync()}
      else{s.leaving=true;this.cleanup()}return}
    if(m.a==='rebuy'){const buy=Math.floor(+m.buy);if(s.inHand&&this.phase==='hand')return;if(!(buy>0)||s.stack+buy>this.bb*200||a.bal(pid)<buy)return;a.wallet(pid,-buy);s.stack+=buy;this.L(`${s.name} докупил ${fmt(buy)}`);a.ev({k:'chips'});a.sync();return}
    if(this.wait&&this.wait.i===i&&['fold','check','call','raise'].includes(m.a))this.wait.res({a:m.a,to:+m.to});
    if(p&&p.host){if(m.a==='bot'){const j=this.seats.findIndex(x=>!x);if(j>=0){this.newBot(j);a.sync()}}
      if(m.a==='unbot'){const j=this.seats.findIndex(x=>x&&x.bot&&!(x.inHand&&this.phase==='hand'));if(j>=0){this.L(`🤖 ${this.seats[j].name} уходит`);this.seats[j]=null;a.sync()}}
      if(m.a==='stakes'&&this.phase!=='hand'&&PKX.STAKES[m.i]){this.stI=m.i;this.L(`Блайнды теперь ${this.sb}/${this.bb}`);a.sync()}}}
  next(i,f){for(let k=1;k<=N;k++){const j=(i+k)%N;if(this.seats[j]&&(!f||f(this.seats[j])))return j}return -1}
  alive(){return this.seats.filter(s=>s&&s.inHand&&!s.folded)}
  potTotal(){return this.pot+this.seats.reduce((a,s)=>a+(s?s.b:0),0)}
  commit(s,x){x=Math.min(x,s.stack);s.stack-=x;s.b+=x;s.total+=x;if(s.stack===0)s.allIn=true}
  say(s,t){s.act=t;s.actN++;this.L(`<b>${s.name}</b>: ${t.toLowerCase()}`)}
  async playHand(){const a=this.api;this.hand++;this.phase='hand';this.board=[];this.pot=0;this.show=false;this.cur=0;
    this.seats.forEach(s=>{if(!s)return;Object.assign(s,{b:0,total:0,won:0,folded:false,allIn:false,acted:false,hole:[],act:'',hn:'',win:0});s.inHand=!s.leaving&&s.stack>=this.bb;if(!s.inHand)s.folded=true});
    this.btn=this.next(this.btn,s=>s.inHand);const n=this.alive().length;
    const sbI=n===2?this.btn:this.next(this.btn,s=>s.inHand),bbI=this.next(sbI,s=>s.inHand);
    this.deck=newDeck();this.L('— Раздача #'+this.hand+' —');a.ev({k:'say',t:'Новая раздача!',voice:false,g:'shuffle'});a.sync();await this.w(900);
    this.commit(this.seats[sbI],this.sb);this.say(this.seats[sbI],'МБ '+fmt(this.sb));this.commit(this.seats[bbI],this.bb);this.say(this.seats[bbI],'ББ '+fmt(this.bb));
    this.cur=this.bb;this.minR=this.bb;a.sync();await this.w(600);
    for(let r=0;r<2;r++){let i=sbI;for(let k=0;k<n;k++){this.seats[i].hole.push(this.deck.pop());a.ev({k:'deal'});a.sync();await this.w(190);i=this.next(i,s=>s.inHand)}}
    await this.w(500);await this.round(this.next(bbI,s=>s.inHand));
    for(let st=1;st<=3;st++){if(this.alive().length<=1)break;await this.collect();
      const actors=this.alive().filter(s=>!s.allIn).length;if(actors<2&&!this.show){this.show=true;a.ev({k:'say',t:'Олл-ин! Открываем карты.'});a.sync();await this.w(900)}
      this.cur=0;this.minR=this.bb;this.deck.pop();const k=st===1?3:1;
      a.ev({k:'say',t:['','Флоп','Тёрн','Ривер'][st],voice:false});
      for(let j=0;j<k;j++){this.board.push(this.deck.pop());a.ev({k:'deal'});a.sync();await this.w(260)}await this.w(500);
      if(actors>=2)await this.round(this.next(this.btn,s=>s.inHand&&!s.folded));else await this.w(1000)}
    await this.collect();this.turnI=-1;await this.showdown();this.phase='done';a.sync()}
  async collect(){const bs=this.seats.filter(s=>s&&s.b>0);if(!bs.length)return;bs.forEach(s=>{this.pot+=s.b;s.b=0});this.cur=0;this.api.ev({k:'collect'});this.api.sync();await this.w(600)}
  async round(start){const a=this.api;this.seats.forEach(s=>{if(s)s.acted=false});let i=start,g=0;
    while(g++<400&&i>=0){if(this.alive().length<=1)return;const act=this.alive().filter(s=>!s.allIn);if(!act.length)return;
      if(act.every(s=>s.acted&&s.b===this.cur))return;
      if(act.length===1){const mo=Math.max(0,...this.alive().filter(s=>s!==act[0]).map(s=>s.b));if(act[0].b>=mo)return}
      const s=this.seats[i];
      if(s&&s.inHand&&!s.folded&&!s.allIn&&!(s.acted&&s.b===this.cur)){this.turnI=i;let d;
        if(s.bot){a.sync();await this.w(700+rint(1100));d=this.ai(s)}
        else if(s.leaving)d={a:'fold'};
        else{d=await new Promise(res=>{this.turnEnd=Date.now()+TURN_MS;const tm=setTimeout(()=>res({a:this.cur>s.b?'fold':'check',auto:true}),TURN_MS);
          this.wait={i,res:x=>{clearTimeout(tm);this.wait=null;res(x)}};a.ev({k:'turn',pid:s.pid});a.sync()});if(this.dead)throw 'dead'}
        this.apply(s,d);this.turnI=-1;a.sync();await this.w(300)}
      i=this.next(i,x=>x.inHand)}}
  apply(s,d){const toCall=this.cur-s.b,a=this.api;
    if(d.a==='raise'&&s.stack>toCall){const max=s.b+s.stack,to=clamp(Math.floor(d.to)||0,Math.min(this.cur+this.minR,max),max),inc=to-this.cur;
      if(inc>=this.minR){this.minR=inc;this.seats.forEach(x=>{if(x&&x!==s)x.acted=false})}else if(to>this.cur)this.seats.forEach(x=>{if(x&&x!==s&&x.b<to)x.acted=false});
      const was=this.cur;this.commit(s,to-s.b);this.cur=Math.max(this.cur,s.b);this.say(s,s.allIn?'Олл-ин '+fmt(s.b):(was?'Рейз до ':'Бет ')+fmt(s.b));a.ev({k:'chip'})}
    else if(d.a==='fold'){s.folded=true;this.say(s,d.auto?'Пас (время вышло)':'Пас');a.ev({k:'fold'})}
    else if(toCall>0){this.commit(s,toCall);this.say(s,s.allIn?'Олл-ин':'Колл '+fmt(toCall));a.ev({k:'chip'})}
    else{this.say(s,'Чек');a.ev({k:'check'})}
    s.acted=true}
  ai(s){const toCall=this.cur-s.b,b=s.bot,pt=this.potTotal(),opp=this.alive().length-1;
    let eq=PKX.equity(s.hole,this.board,opp,220)-(b.tight||0);const r=rfloat();
    if(toCall<=0){if(eq>.62||r<(b.bluff||.05)*1.5){const to=this.cur+Math.max(this.bb,Math.round(pt*(.45+r*.5*(b.agg||.4))));return{a:'raise',to}}return{a:'check'}}
    const odds=toCall/(pt+toCall);
    if(eq>.72&&r<(b.agg||.4)+.2)return{a:'raise',to:this.cur*2+Math.round(pt*.3)};
    if(eq>odds+.03||r<(b.bluff||.05)*.6||(toCall<=this.bb&&eq>.25))return{a:'call'};return{a:'fold'}}
  async showdown(){const a=this.api,al=this.alive(),all=this.seats.filter(s=>s&&s.inHand);let total=this.pot;
    let rake=this.board.length>=3?Math.min(Math.floor(total*.05),this.bb*3):0;
    if(al.length===1){const w=al[0],win=total-rake;w.stack+=win;w.won=win;w.win=win;this.L(`<b class="pos">${w.name} забирает ${fmt(win)}</b>`+(rake?` · рейк ${fmt(rake)}`:''));a.ev({k:'win'});}
    else{this.show=true;al.forEach(s=>{s.val=PKX.eval7(s.hole.concat(this.board));s.hn=PKX.handName(s.val)});a.ev({k:'flip'});a.sync();await this.w(900);
      const lv=[...new Set(al.map(s=>s.total))].sort((x,y)=>x-y);let prev=0;const pots=[];
      for(const L of lv){let amt=0;for(const s of all)amt+=Math.max(0,Math.min(s.total,L)-prev);pots.push({amt,el:al.filter(s=>s.total>=L)});prev=L}
      const sum=pots.reduce((x,p)=>x+p.amt,0);if(pots.length)pots[pots.length-1].amt+=total-sum;if(pots.length)pots[0].amt-=rake;
      for(const p of pots){if(p.amt<=0)continue;const best=Math.max(...p.el.map(s=>s.val)),ws=p.el.filter(s=>s.val===best),part=Math.floor(p.amt/ws.length);
        ws.forEach((w,k)=>{const x=part+(k===0?p.amt-part*ws.length:0);w.stack+=x;w.won=(w.won||0)+x;w.win=w.won})}
      al.filter(s=>s.won>0).forEach(s=>this.L(`<b class="pos">${s.name}: ${s.hn} · +${fmt(s.won)}</b>`));if(rake)this.L(`Рейк казино: ${fmt(rake)}`);
      const top=al.filter(s=>s.won>0).sort((x,y)=>y.val-x.val)[0];if(top){top.best=PKX.best5(top.hole.concat(this.board));a.ev({k:'say',t:`${top.name} выигрывает: ${top.hn.toLowerCase()}.`,p:[`Победная комбинация: ${top.hn.toLowerCase()}.`]})}}
    this.pot=0;a.ev({k:'win'});
    this.seats.forEach(s=>{if(s&&s.pid&&s.inHand&&!s.gone&&(s.total>0||s.won>0))a.wallet(s.pid,0,{game:'Холдем онлайн',bet:s.total,pay:s.won||0,info:s.folded?'пас':s.hn||'без вскрытия'})});
    a.sync()}
  view(pid){const me=this.seatOf(pid),s=me>=0?this.seats[me]:null,my=this.wait&&this.wait.i===me&&s;
    return{phase:this.phase,hand:this.hand,stI:this.stI,sb:this.sb,bb:this.bb,btn:this.btn,board:this.board,pot:this.pot,turn:this.turnI,
      left:this.wait?Math.max(0,this.turnEnd-Date.now()):0,me,log:this.log.slice(0,16),
      opts:my?{toCall:this.cur-s.b,cur:this.cur,minTo:Math.min(this.cur+this.minR,s.b+s.stack),maxTo:s.b+s.stack,canRaise:s.stack>this.cur-s.b,pot:this.potTotal(),b:s.b}:null,
      seats:this.seats.map(x=>x&&{name:x.name,col:x.col,av:x.av,bot:!!x.bot,pid:x.pid,stack:x.stack,b:x.b,folded:!!x.folded,inHand:!!x.inHand,allIn:!!x.allIn,act:x.act,actN:x.actN,win:x.win||0,hn:this.show&&!x.folded?x.hn||'':'',leaving:!!x.leaving,
        best:x.best||null,cards:(x.hole||[]).map(c=>x.pid===pid||(this.show&&!x.folded&&x.inHand)?c:null)})}}
  leave(pid){const i=this.seatOf(pid);if(i<0)return;const s=this.seats[i];s.gone=true;s.leaving=true;
    if(s.inHand&&this.phase==='hand'){if(this.wait&&this.wait.i===i)this.wait.res({a:'fold'});else if(!s.folded){s.folded=true;s.act='Отключился';s.actN++}}else this.seats[i]=null;this.api.sync()}
  busy(){return this.seats.some(s=>s&&s.pid)}
  stop(refund){this.dead=true;if(this.wait)this.wait.res({a:'fold'});
    if(refund)this.seats.forEach(s=>{if(s&&s.pid&&!s.gone){const back=s.stack+(this.phase==='hand'&&s.inHand?s.total:0);if(back>0)this.api.wallet(s.pid,back)}})}
}

class Client{
  constructor(box,api){this.api=api;this.box=box;this.hand=null;this.rc=[];this.bArr=[];this.prev=[];this.stakeSel=0;
    box.innerHTML=`<div class="olpk-wrap"><div class="olpk-main"><div class="pk-table olpk" id="opk-table"><div class="pk-felt"></div><div class="pk-dealer" id="opk-dealer"></div>
      <div class="pk-center"><div class="pk-info" id="opk-info"></div><div class="pk-pot" id="opk-pot"><i class="coin"></i>Банк: <span id="opk-potv">0</span></div><div class="cards pk-board" id="opk-board"></div></div>
      <div class="dbtn" id="opk-btn">D</div></div>
      <div class="pk-controls hide" id="opk-acts"><button class="btn lg" id="opk-fold">Пас</button><button class="btn lg green" id="opk-call">Чек</button>
        <div class="raisebox"><button class="btn sm" data-opr="0.5">½ банка</button><button class="btn sm" data-opr="1">Банк</button><button class="btn sm" data-opr="all">Олл-ин</button><input type="range" id="opk-raise"></div>
        <button class="btn lg primary" id="opk-raise-btn">Рейз</button></div>
      <div class="pk-controls" id="opk-sit"><span class="sub">Бай-ин: <b id="opk-buyv"></b></span><input type="range" id="opk-buy"><button class="btn primary" id="opk-sitbtn">Сесть за стол</button>
        <button class="btn hide" id="opk-rebuy">Докупить</button><button class="btn hide" id="opk-stand">Встать</button></div>
      <div class="pk-controls olpk-host" id="opk-host"><span class="sub">Хост:</span><div class="seg" id="opk-stakes"></div><button class="btn sm" id="opk-bot">+ Бот</button><button class="btn sm" id="opk-unbot">− Бот</button></div>
      <div class="panel olpk-log"><div class="pk-log" id="opk-log"></div></div></div><div class="panel pk-cpanel"><h4>Комбинации</h4><div class="pk-combos"></div></div></div>`;
    const T=$('#opk-table',box);this.table=T;PKX.combos($('.pk-combos',box));this.dealer=new Dealer($('#opk-dealer',box),DEALERS.holdem);
    this.seats=range(0,N-1).map(()=>{const root=document.createElement('div');root.className='seat';root.innerHTML='<div class="cards"></div><div class="pbox"><div class="pav"></div><div class="pinfo"><b></b><span></span></div><div class="dots"><i></i><i></i><i></i></div><div class="pact"></div></div><div class="hname"></div>';T.append(root);
      const be=document.createElement('div');be.className='pbet';be.innerHTML='<i class="mchip"></i><b></b>';T.append(be);
      root.addEventListener('click',()=>this.trySit(this.seats.indexOf(o)));const o={root,be,cards:$('.cards',root),box:$('.pbox',root),av:$('.pav',root),nm:$('.pinfo b',root),st:$('.pinfo span',root),act:$('.pact',root),hn:$('.hname',root)};return o});
    $('#opk-stakes',box).innerHTML=PKX.STAKES.map((s,i)=>`<button data-st="${i}">${s[0]}/${s[1]}</button>`).join('');
    $('#opk-stakes',box).onclick=e=>{const b=e.target.closest('[data-st]');if(b)api.send({a:'stakes',i:+b.dataset.st})};
    $('#opk-bot',box).onclick=()=>api.send({a:'bot'});$('#opk-unbot',box).onclick=()=>api.send({a:'unbot'});
    $('#opk-buy',box).oninput=()=>$('#opk-buyv',box).textContent=fmt(+$('#opk-buy',box).value);
    $('#opk-sitbtn',box).onclick=()=>this.trySit(-1);
    $('#opk-rebuy',box).onclick=()=>{const v=this.v,s=v.seats[v.me],buy=Math.min(+$('#opk-buy',box).value,v.bb*200-s.stack);if(buy>0&&canBet(buy))api.send({a:'rebuy',buy})};
    $('#opk-stand',box).onclick=()=>api.send({a:'stand'});
    $('#opk-fold',box).onclick=()=>api.send({a:'fold'});$('#opk-call',box).onclick=()=>{const o=this.v.opts;api.send({a:o&&o.toCall>0?'call':'check'})};
    $('#opk-raise-btn',box).onclick=()=>api.send({a:'raise',to:+$('#opk-raise',box).value});$('#opk-raise',box).oninput=()=>this.updRaise();
    $$('[data-opr]',box).forEach(b=>b.onclick=()=>{const o=this.v.opts;if(!o)return;const rg=$('#opk-raise',box);rg.value=b.dataset.opr==='all'?o.maxTo:clamp(o.cur+Math.round(o.pot*+b.dataset.opr),o.minTo,o.maxTo);this.updRaise();SFX.chip()});
    this.iv=setInterval(()=>this.tick(),250);setTimeout(()=>this.dealer.say('Добрый вечер! Свободные места ждут вас.'),300)}
  trySit(i){const v=this.v;if(!v||v.me>=0)return;if(i>=0&&v.seats[i])return;const buy=+$('#opk-buy',this.box).value;if(!canBet(buy))return;this.api.send({a:'sit',buy,seat:i>=0?i:undefined});SFX.chips()}
  pos(i){const v=this.v,sh=v&&v.me>=0?v.me:0,P=this.table.clientWidth<560?POS_M:POS_W;return P[(i-sh+N)%N]}
  updRaise(){const v=+$('#opk-raise',this.box).value,o=this.v.opts;if(!o)return;$('#opk-raise-btn',this.box).textContent=v>=o.maxTo?`Олл-ин ${fmt(v)}`:(o.cur===0?`Бет ${fmt(v)}`:`Рейз до ${fmt(v)}`)}
  tick(){const v=this.v;if(!v)return;const left=Math.max(0,this.turnAt-performance.now());
    this.seats.forEach((o,i)=>{const s=v.seats[i];if(!s)return;if(i===v.turn&&v.left)o.hn.textContent='⏳ '+Math.ceil(left/1000);else if(!s.hn)o.hn.textContent=s.leaving?'уходит':''})}
  render(v){const me=v.me,from=$('#opk-dealer .dav',this.box),prev=this.v;this.v=v;this.turnAt=performance.now()+v.left;
    if(v.hand!==this.hand){this.hand=v.hand;OL.clearCards(...this.seats.map(o=>o.cards),$('#opk-board',this.box));this.rc=this.seats.map(()=>[]);this.bArr=[];this.seats.forEach(o=>o.root.classList.remove('win'));this.wonShown=false;this.dealer.act('shuffle')}
    if(prev&&prev.me!==me)this.seats.forEach((o,i)=>{o.cards.innerHTML='';this.rc[i]=[]});
    this.seats.forEach((o,i)=>{const s=v.seats[i],[x,y]=this.pos(i);o.root.style.left=x+'%';o.root.style.top=y+'%';o.be.style.left=lerp(x,CEN[0],.36)+'%';o.be.style.top=lerp(y,CEN[1],.36)+'%';
      o.root.classList.toggle('me',i===me);o.root.classList.toggle('empty',!s);
      if(!s){o.av.textContent='＋';o.nm.textContent=me<0?'Сесть':'Свободно';o.st.textContent='';o.root.classList.remove('turn','fold','win');o.be.classList.remove('on');if(o.cards.children.length){o.cards.innerHTML='';this.rc[i]=[]}o.hn.textContent='';return}
      o.av.textContent=s.bot?s.av:(s.name[0]||'?').toUpperCase();o.av.style.background=s.bot?'':s.col;o.av.style.color=s.bot?'':'#111';o.nm.textContent=s.name+(s.bot?' 🤖':'');o.st.textContent=s.allIn&&!s.stack?'Олл-ин':fmt(s.stack);o.box.style.setProperty('--pc',s.bot?'var(--line)':s.col);
      OL.cards(o.cards,s.cards,this.rc[i],from);
      o.root.classList.toggle('turn',v.turn===i);o.root.classList.toggle('fold',s.folded&&s.inHand);o.root.classList.toggle('think',v.turn===i&&s.bot);o.root.classList.toggle('sitout',!s.inHand&&v.phase==='hand');
      const pb=prev&&prev.seats[i];if(s.b>0){if(!pb||s.b>pb.b){flyChip(o.box,o.be,s.col);setTimeout(()=>{o.be.classList.add('on');$('b',o.be).textContent=fmt(s.b);pop(o.be)},420)}else{o.be.classList.add('on');$('b',o.be).textContent=fmt(s.b)}}
      else{if(pb&&pb.b>0&&v.pot>(prev.pot||0))flyChip(o.be,$('#opk-pot',this.box),s.col);o.be.classList.remove('on')}
      if(!pb||s.actN!==pb.actN&&s.act){o.act.textContent=s.act;if(pb)restartAnim(o.act,'on')}
      if(s.hn)o.hn.textContent=s.hn;
      if(s.win>0&&!(pb&&pb.win>0)){o.root.classList.add('win');o.act.textContent='+'+fmt(s.win);restartAnim(o.act,'on');if(i===me)FX.at(o.box,50,{speed:8});
        if(s.best){const bs=new Set(s.best.map(c=>c.r+c.s));this.rc[i].forEach(it=>it.c&&it.el.classList.add(bs.has(it.c.r+it.c.s)?'glow':'dim'));this.bArr.forEach(it=>it.el.classList.add(bs.has(it.c.r+it.c.s)?'glow':'dim'))}}});
    OL.cards($('#opk-board',this.box),v.board,this.bArr,from);
    $('#opk-potv',this.box).textContent=fmt(v.pot);if(prev&&v.pot>prev.pot)pop($('#opk-pot',this.box));
    const [bx,by]=this.pos(v.btn),bt=$('#opk-btn',this.box);bt.style.left=(lerp(bx,CEN[0],.2)+(bx<=50?6:-6))+'%';bt.style.top=lerp(by,CEN[1],.2)+'%';bt.style.display=v.phase==='wait'?'none':'';
    // мои элементы управления
    const s=me>=0?v.seats[me]:null,o=v.opts,acts=$('#opk-acts',this.box);acts.classList.toggle('hide',!o);
    if(o){$('#opk-call',this.box).textContent=o.toCall>0?(o.toCall>=o.maxTo-o.b?`Олл-ин ${fmt(o.maxTo-o.b)}`:`Колл ${fmt(o.toCall)}`):'Чек';
      const rg=$('#opk-raise',this.box);if(!prev||!prev.opts){rg.min=o.minTo;rg.max=o.maxTo;rg.value=Math.min(o.maxTo,o.cur===v.bb&&v.board.length===0?v.bb*3:o.minTo);SFX.tick(.5)}rg.min=o.minTo;rg.max=o.maxTo;
      [rg,$('#opk-raise-btn',this.box),...$$('[data-opr]',this.box)].forEach(x=>x.disabled=!o.canRaise);this.updRaise()}
    const buy=$('#opk-buy',this.box),inH=s&&s.inHand&&v.phase==='hand';
    if(!s||!inH){const lo=v.bb*20,hi=Math.min(v.bb*200-(s?s.stack:0),Math.floor(S.bal));if(+buy.min!==lo||+buy.max!==hi){buy.min=lo;buy.max=Math.max(lo,hi);buy.step=v.bb;if(!buy.dataset.set||+buy.value>hi){buy.value=Math.min(Math.max(lo,v.bb*100),Math.max(lo,hi));buy.dataset.set=1}buy.oninput()}}
    $('#opk-sitbtn',this.box).classList.toggle('hide',!!s);$('#opk-sitbtn',this.box).disabled=S.bal<v.bb*20||v.seats.every(Boolean);
    $('#opk-sitbtn',this.box).textContent=v.seats.every(Boolean)?'Мест нет':S.bal<v.bb*20?'Мало фишек':'Сесть за стол';
    $('#opk-rebuy',this.box).classList.toggle('hide',!s||inH||s.stack>=v.bb*200);$('#opk-stand',this.box).classList.toggle('hide',!s||s.leaving);
    buy.classList.toggle('hide',!!inH);$('#opk-buyv',this.box).parentNode.classList.toggle('hide',!!inH);
    $('#opk-host',this.box).classList.toggle('hide',!this.api.isHost());$$('#opk-stakes button',this.box).forEach(b=>b.classList.toggle('on',+b.dataset.st===v.stI));
    $('#opk-log',this.box).innerHTML=v.log.map(t=>`<div>${t}</div>`).join('');
    PKX.markCombos($('.pk-combos',this.box),s&&s.inHand&&!s.folded?s.cards:[],v.board);const info=$('#opk-info',this.box);
    if(s&&s.inHand&&!s.folded&&s.cards[0]&&s.cards[1]&&v.phase==='hand'){const key=v.board.length+':'+v.hand;if(this.infoKey!==key){this.infoKey=key;const c=s.cards;let t=v.board.length?'Ваша рука: '+PKX.handName(PKX.eval7(c.concat(v.board))):c[0].r===c[1].r?'Карманная пара':c[0].s===c[1].s?'Одномастные':'Разномастные';
        const opp=v.seats.filter(x=>x&&x.inHand&&!x.folded).length-1;t+=` · шанс ≈ ${Math.round(PKX.equity(c,v.board,opp,400)*100)}%`;info.textContent=t}}
    else if(v.phase==='wait'){this.infoKey=null;info.textContent=v.seats.filter(Boolean).length<2?'Ждём игроков: нужно минимум двое (хост может добавить бота)':'Скоро новая раздача…'}
    else if(!s){info.textContent='Нажмите на свободное место, чтобы сесть'}else if(!s.inHand&&v.phase==='hand'){info.textContent='Вы сыграете со следующей раздачи'}
    this.tick()}
  ev(e){if(e.k==='say'){this.dealer.say(e.t,{voice:e.voice!==false,parts:e.p||null});if(e.g==='shuffle')SFX.shuffle()}
    if(e.k==='deal'){this.dealer.act('deal')}if(e.k==='chip')SFX.chip();if(e.k==='chips'||e.k==='collect')SFX.chips();if(e.k==='check')SFX.tick(.3);if(e.k==='fold')SFX.flip();
    if(e.k==='turn'&&e.pid===this.api.me())SFX.tick(.6)}
  onExit(){const v=this.v;if(!v||v.me<0)return 0;const s=v.seats[v.me];return s?s.stack:0}
  unmount(){clearInterval(this.iv)}
}
OL.reg('holdem',{name:'Техасский холдем',ic:'♠️',Server,Client});
})();
