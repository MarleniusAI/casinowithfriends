/* ОНЛАЙН-ДУРАК: стол на 2–6 игроков (можно добавить ботов). Хост выбирает ставку.
   Дурак отдаёт ставку, остальные делят банк поровну. */
(()=>{
const STK=[0,100,500,1000,5000],TURN_MS=30000,MAX=6;
class Server{
  constructor(api){this.api=api;this.seats=[];this.stake=100;this.vr='podk';this.dn=36;this.phase='lobby';this.ready=new Set();this.g=null;this.dead=false;this.nb=0;this.res=null;api.sync()}
  seat(pid){return this.seats.find(s=>s.id===pid)}
  act(pid,m){const a=this.api,P=a.player(pid);if(!P||this.dead)return;const host=!!P.host;
    if(this.phase==='lobby'){
      if(m.a==='sit'&&!this.seat(pid)&&this.seats.length<MAX){this.seats.push({id:pid,name:P.name,col:P.col});a.ev({k:'chip'})}
      else if(m.a==='stand'){this.seats=this.seats.filter(s=>s.id!==pid);this.ready.delete(pid)}
      else if(m.a==='ready'&&this.seat(pid)){this.ready.add(pid);a.sync();return this.tryStart()}
      else if(m.a==='bot'&&host&&this.seats.length<MAX){const used=new Set(this.seats.map(s=>s.name));const b=PKX.BOTS.find(x=>!used.has(x.n));if(b)this.seats.push({id:'bot'+(++this.nb),name:b.n,av:b.av,bot:true})}
      else if(m.a==='unbot'&&host){const i=this.seats.map(s=>!!s.bot).lastIndexOf(true);if(i>=0)this.seats.splice(i,1)}
      else if(m.a==='stake'&&host&&STK.includes(+m.v)&&!(+m.v===0&&a.tour&&a.tour())){this.stake=+m.v;this.ready.clear()}
      else if(m.a==='rules'&&host){if(m.vr==='podk'||m.vr==='perev')this.vr=m.vr;if(m.dn===36||m.dn===52)this.dn=m.dn;this.ready.clear()}
      else if(m.a==='start'&&host){return this.tryStart(true)}
      a.sync();return}
    if(this.phase==='play'&&m.a==='move'&&this.g&&m.m){const mv=m.m;if(this.g.apply(pid,{a:mv.a,ti:+mv.ti,c:mv.c&&{r:String(mv.c.r),s:String(mv.c.s)}})){if(mv.a!=='pass')a.ev({k:'card'});this.after()}}}
  tryStart(force){const a=this.api,hum=this.seats.filter(s=>!s.bot);if(!this.stake&&a.tour&&a.tour())this.stake=100;
    if(this.seats.length<2||!hum.length){if(force)a.sys('Для дурака нужно минимум двое за столом (можно добавить бота)');a.sync();return}
    if(!hum.every(s=>this.ready.has(s.id))){if(force)a.sys('Ждём, пока все за столом нажмут «Готов»');a.sync();return}
    for(const s of hum)if(a.bal(s.id)<this.stake){a.sys(`У ${s.name} не хватает сомов на ставку — встаёт из-за стола`);this.seats=this.seats.filter(x=>x!==s);this.ready.delete(s.id)}
    if(this.seats.length<2||!this.seats.some(s=>!s.bot)){a.sync();return}
    if(this.stake)for(const s of this.seats)if(!s.bot)a.wallet(s.id,-this.stake);
    this.g=new DURAK.Game(this.seats.map(s=>({id:s.id,name:s.name,av:s.av||'',col:s.col||'',bot:!!s.bot})),{deck:this.dn,tr:this.vr==='perev'});this.phase='play';this.res=null;
    const f=this.g.ps[this.g.att],t=this.g.firstTrump;a.ev({k:'start',t:`Козырь — ${DURAK.SUIT_NAME[this.g.trump]}. Первым ходит ${f.name}`+(t?` (младший козырь ${t.r}${t.s})`:'')});this.after()}
  after(){this.api.sync();this.loop()}
  loop(){clearTimeout(this.bt);clearTimeout(this.ht);const g=this.g;if(this.dead||!g||this.phase!=='play')return;if(g.over)return this.end();
    const st=g.status();
    if(st){this.bt=setTimeout(()=>{if(this.dead||this.g!==g)return;const r=g.finish();const D=g.ps.find(p=>p.id===r.by);
        this.api.ev({k:r.took?'take':'beat',t:r.took?`${D.name} забирает карты`:`Бито! ${D.name} отбился`});
        r.out.forEach(id=>{if(!g.over)this.api.ev({k:'out',t:`${g.ps.find(p=>p.id===id).name} вышел из игры`})});this.after()},1200);return}
    const n=g.ps.length,order=[g.def];for(let k=0;k<n;k++)order.push((g.att+k)%n);
    for(const i of order){const p=g.ps[i];if(!p.bot||p.out)continue;const m=DURAK.bot(g,i);if(!m)continue;
      this.bt=setTimeout(()=>{if(this.dead||this.g!==g)return;if(g.apply(p.id,m)){if(m.a!=='pass')this.api.ev({k:'card'})}else g.passed.add(i);this.after()},m.a==='pass'?350:700+rint(400));return}
    if(this.tSeq!==g.seq){this.tSeq=g.seq;this.tEnd=Date.now()+TURN_MS;this.api.sync()}
    this.ht=setTimeout(()=>this.timeout(),Math.max(50,this.tEnd-Date.now()))}
  timeout(){const g=this.g;if(this.dead||!g||g.over)return;let any=false;
    g.ps.forEach((p,i)=>{if(p.bot||p.out)return;const m=DURAK.auto(g,i);if(m&&g.apply(p.id,m))any=true});
    if(any)this.api.ev({k:'say',t:'Время вышло — сделан автоход'});this.tSeq=null;this.after()}
  end(){const a=this.api,g=this.g,N=g.ps.length,win=Math.floor(this.stake*N/(N-1));this.phase='end';
    for(const p of g.ps){if(p.bot||!a.player(p.id))continue;let pay=0;if(g.durak===null)pay=this.stake;else if(p.id!==g.durak)pay=win;
      if(this.stake)a.wallet(p.id,pay,{game:'Дурак онлайн',bet:this.stake,pay,info:g.durak===null?'ничья':p.id===g.durak?'дурак':'не дурак'})}
    const D=g.ps.find(p=>p.id===g.durak);this.res={durak:g.durak,win};
    a.ev({k:'end',t:D?`${D.name} остаётся в дураках!`:'Ничья — все вышли одновременно'});
    this.endAt=Date.now()+5000;a.sync();
    this.bt=setTimeout(()=>{if(this.dead)return;this.phase='lobby';this.g=null;this.ready.clear();this.seats=this.seats.filter(s=>s.bot||a.player(s.id));a.sync()},5000)}
  view(pid){const g=this.g;return{phase:this.phase,stake:this.stake,vr:this.vr,dn:this.dn,res:this.res,
    seats:this.seats.map(s=>({id:s.id,name:s.name,av:s.av||'',col:s.col||'',bot:!!s.bot,ready:this.ready.has(s.id)})),
    g:g?g.view(pid):null,tLeft:this.phase==='play'&&this.tEnd?Math.max(0,this.tEnd-Date.now()):0,endLeft:this.phase==='end'?Math.max(0,this.endAt-Date.now()):0}}
  join(){}
  leave(pid){if(this.phase==='lobby'){this.seats=this.seats.filter(s=>s.id!==pid);this.ready.delete(pid)}
    else if(this.g){const p=this.g.ps.find(x=>x.id===pid);if(p&&!p.bot){p.bot=true;p.gone=true;p.name+=' (ушёл)';this.loop()}}
    this.api.sync()}
  busy(){return this.phase==='play'}
  stop(refund){this.dead=true;clearTimeout(this.bt);clearTimeout(this.ht);
    if(refund&&this.phase==='play'&&this.stake)for(const p of this.g.ps)if(!p.gone&&!p.bot&&this.api.player(p.id))this.api.wallet(p.id,this.stake)}
}

class Client{
  constructor(box,api){this.api=api;this.box=box;
    box.innerHTML=`<div class="panel dk-lobby" id="odk-lobby"><h3>🎴 Дурак · стол на 2–6 игроков</h3><div class="sub dk-rules" id="odk-rules"></div>
        <div class="dk-seats" id="odk-seats"></div>
        <p class="sub" id="odk-stakeinfo"></p>
        <div class="row center"><button class="btn primary" id="odk-sit">Сесть за стол</button><button class="btn hide" id="odk-stand">Встать</button><button class="btn green hide" id="odk-ready">Готов</button></div>
        <div class="row center dk-hostrow" id="odk-host"><span class="sub">Хост · ставка:</span><div class="seg" id="odk-stakes"></div><div class="seg" id="odk-var"><button data-vr="podk">Подкидной</button><button data-vr="perev">Переводной</button></div><div class="seg" id="odk-dn"><button data-dn="36">36</button><button data-dn="52">52</button></div><button class="btn sm" id="odk-bot">+ Бот</button><button class="btn sm" id="odk-unbot">− Бот</button><button class="btn sm primary" id="odk-go">Начать</button></div></div>
      <div id="odk-game" class="hide"></div><div class="dk-timer" id="odk-timer"></div>`;
    this.view=new DURAK.View($('#odk-game',box),{act:m=>api.send({a:'move',m})});
    $('#odk-stakes',box).innerHTML=STK.map(s=>`<button data-st="${s}">${s?fmt(s):'0'}</button>`).join('');
    $('#odk-var',box).onclick=e=>{const b=e.target.closest('[data-vr]');if(b)api.send({a:'rules',vr:b.dataset.vr})};
    $('#odk-dn',box).onclick=e=>{const b=e.target.closest('[data-dn]');if(b)api.send({a:'rules',dn:+b.dataset.dn})};
    $('#odk-stakes',box).onclick=e=>{const b=e.target.closest('[data-st]');if(b)api.send({a:'stake',v:+b.dataset.st})};
    $('#odk-sit',box).onclick=()=>{const v=this.v;if(v&&v.stake&&!canBet(v.stake))return;api.send({a:'sit'})};
    $('#odk-stand',box).onclick=()=>api.send({a:'stand'});$('#odk-ready',box).onclick=()=>{const v=this.v;if(v&&v.stake&&!canBet(v.stake))return;api.send({a:'ready'});SFX.click()};
    $('#odk-bot',box).onclick=()=>api.send({a:'bot'});$('#odk-unbot',box).onclick=()=>api.send({a:'unbot'});$('#odk-go',box).onclick=()=>api.send({a:'start'});
    this.iv=setInterval(()=>this.tick(),250)}
  tick(){const v=this.v,t=$('#odk-timer',this.box);if(!v){t.textContent='';return}
    if(v.phase==='play'&&this.tAt)t.textContent=`⏱ ${Math.ceil(Math.max(0,this.tAt-performance.now())/1000)} с на ход`;
    else if(v.phase==='end'&&this.eAt)t.textContent=`Новая партия через ${Math.ceil(Math.max(0,this.eAt-performance.now())/1000)} с`;else t.textContent=''}
  render(v){const me=this.api.me(),B=this.box;const prev=this.v;this.v=v;this.tAt=v.tLeft?performance.now()+v.tLeft:0;this.eAt=v.endLeft?performance.now()+v.endLeft:0;
    const lobby=v.phase==='lobby';$('#odk-lobby',B).classList.toggle('hide',!lobby);$('#odk-game',B).classList.toggle('hide',lobby);
    if(lobby){const mine=v.seats.find(s=>s.id===me);
      $('#odk-seats',B).innerHTML=v.seats.length?v.seats.map(s=>`<div class="dk-seat${s.id===me?' me':''}${s.ready||s.bot?' rdy':''}" style="--c:${s.col||'#888'}"><span class="dk-av">${s.av||OL.esc(s.name[0]||'?')}</span><b>${OL.esc(s.name)}</b><i>${s.bot?'бот':s.ready?'готов ✔':'ждём…'}</i></div>`).join(''):'<div class="sub">За столом пока никого. Нажмите «Сесть за стол».</div>';
      $('#odk-rules',B).textContent='Правила: '+DURAK.rulesText({tr:v.vr==='perev',deck:v.dn||36});$$('#odk-var button',B).forEach(b=>b.classList.toggle('on',b.dataset.vr===v.vr));$$('#odk-dn button',B).forEach(b=>b.classList.toggle('on',+b.dataset.dn===v.dn));
      $('#odk-stakeinfo',B).innerHTML=v.stake?`Ставка <b>${fmt(v.stake)}</b>. Кто останется дураком — отдаёт ставку, остальные делят банк поровну.`:'Игра без ставки — на интерес.';
      $('#odk-sit',B).classList.toggle('hide',!!mine);$('#odk-sit',B).disabled=v.seats.length>=MAX;$('#odk-stand',B).classList.toggle('hide',!mine);
      $('#odk-ready',B).classList.toggle('hide',!mine);$('#odk-ready',B).disabled=!!(mine&&mine.ready);$('#odk-ready',B).textContent=mine&&mine.ready?'Готов ✔':'Готов';
      $('#odk-host',B).classList.toggle('hide',!this.api.isHost());$$('#odk-stakes button',B).forEach(b=>{b.classList.toggle("on",+b.dataset.st===v.stake);if(b.dataset.st==="0")b.classList.toggle("hide",!!S.tour)})}
    else if(v.g){const reset=!prev||!prev.g||prev.phase==='lobby';const g=v.g,mp=g.me>=0?g.players[g.me]:null;let txt='';
      if(g.over&&v.res){if(!mp)txt='';else if(v.res.durak===null)txt=v.stake?`Ставка ${fmt(v.stake)} возвращается`:'';else if(v.res.durak===mp.id)txt=v.stake?`Ставка ${fmt(v.stake)} уходит в банк`:'';else txt=v.stake?`Выигрыш: <b>+${fmt(v.res.win-v.stake)}</b>`:''}
      this.view.render(g,{reset,overText:txt,overBtns:'<div class="sub">Скоро новая партия — нажмите «Готов» в лобби</div>'});
      if(g.over&&mp&&v.res&&!this.fx&&v.res.durak!==mp.id){this.fx=true;FX.at($('#odk-game',B),30,{speed:6})}if(!g.over)this.fx=false}
    if(v.phase==='play'&&v.g&&prev&&prev.g&&v.g.seq!==prev.g.seq){const g=v.g;const myTurn=g.me>=0&&(g.me===g.def&&g.table.some(t=>!t.d)&&!g.taking||g.me===g.att&&!g.table.length);if(myTurn&&!this.was)SFX.tick(.5);this.was=myTurn}
    this.tick()}
  ev(e){if(e.k==='card')SFX.card();if(e.k==='chip')SFX.chip();if(e.k==='take')SFX.card();if(e.k==='beat')SFX.flip();if(e.t)toast(e.t);if(e.k==='start'&&SFX.shuffle)SFX.shuffle()}
  onExit(){return 0}
  inPlay(){const v=this.v;return v&&v.phase==='play'&&v.stake&&v.seats.some(s=>s.id===this.api.me())?v.stake:0}
  unmount(){clearInterval(this.iv)}
}
OL.reg('durak',{name:'Дурак',ic:'🎴',Server,Client});
})();
