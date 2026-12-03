/* ОНЛАЙН-БЛЭКДЖЕК: общий стол до 5 боксов, один дилер. 6 колод, дилер стоит на всех 17, BJ 3:2, удвоение на 2 картах. */
(()=>{
const BET_MS=15000,TURN_MS=25000,RES_MS=3500,SEATS=5;
const cv=c=>c.r==='A'?11:'JQK'.includes(c.r)||c.r==='10'?10:+c.r;
function hv(cs){let t=0,a=0;for(const c of cs){if(!c)continue;t+=cv(c);if(c.r==='A')a++}while(t>21&&a){t-=10;a--}return{t,soft:a>0}}
const isBJ=cs=>cs.length===2&&cs[0]&&cs[1]&&hv(cs).t===21;

class Server{
  constructor(api){this.api=api;this.shoe=newDeck(6);this.round=0;this.dead=false;this.open()}
  draw(){if(this.shoe.length<52){this.shoe=newDeck(6);this.api.ev({k:'say',t:'Новый башмак. Перетасовка!',sfx:'shuffle'})}return this.shoe.pop()}
  async w(ms){await sleep(ms);if(this.dead)throw 'dead'}
  open(){clearTimeout(this.tm);this.phase='bet';this.round++;this.hands=[];this.dealer=[];this.hole=true;this.end=0;this.turn=-1;this.ready=new Set();this.api.sync()}
  hand(pid){return this.hands.find(h=>h.pid===pid)}
  act(pid,m){const a=this.api;
    if(this.phase==='bet'){
      if(m.a==='bet'){const amt=Math.floor(+m.amt);if(!(amt>0)||amt>100000||a.bal(pid)<amt)return;let h=this.hand(pid);
        if(!h){if(this.hands.length>=SEATS)return;h={pid,bet:0,cards:[],done:false,res:'',pay:0};this.hands.push(h)}
        a.wallet(pid,-amt);h.bet+=amt;this.ready.delete(pid);if(!this.end){this.end=Date.now()+BET_MS;this.tm=setTimeout(()=>this.go(),BET_MS)}a.ev({k:'chip'});a.sync()}
      else if(m.a==='clear'){const h=this.hand(pid);if(h){a.wallet(pid,h.bet);this.hands=this.hands.filter(x=>x!==h);this.ready.delete(pid);if(!this.hands.length){clearTimeout(this.tm);this.end=0}a.sync()}}
      else if(m.a==='ready'&&this.hand(pid)){this.ready.add(pid);if(a.players().every(p=>this.ready.has(p.id))){clearTimeout(this.tm);this.go()}else a.sync()}
      return}
    if(this.phase==='play'){const h=this.hands[this.turn];if(!h||h.pid!==pid||!this.wait)return;this.move(h,m.a)}}
  go(){if(this.phase!=='bet')return;if(!this.hands.length){this.end=0;this.api.sync();return}this.phase='deal';this.end=0;this.run().catch(e=>{if(e!=='dead')console.error(e)})}
  async run(){const a=this.api;a.ev({k:'say',t:'Ставки приняты. Раздаю карты.'});
    for(let r=0;r<2;r++){for(const h of this.hands){h.cards.push(this.draw());a.ev({k:'deal'});a.sync();await this.w(430)}this.dealer.push(this.draw());a.ev({k:'deal'});a.sync();await this.w(430)}
    const up=this.dealer[0];
    if(cv(up)>=10){a.ev({k:'say',t:'Проверяю блэкджек…',voice:false});await this.w(900);
      if(isBJ(this.dealer)){this.hole=false;a.ev({k:'say',t:'У дилера блэкджек.'});a.sync();await this.w(900);return this.settle()}}
    this.phase='play';
    for(let i=0;i<this.hands.length;i++){const h=this.hands[i];if(isBJ(h.cards)||h.gone){h.done=true;continue}
      await new Promise(res=>{this.turn=i;this.turnEnd=Date.now()+TURN_MS;this.wait=res;this.tm=setTimeout(()=>this.move(h,'stand'),TURN_MS);
        const p=a.player(h.pid);a.ev({k:'say',t:(p?p.name+', ':'')+'ваш ход. Ещё карту?',voice:false});a.sync()});await this.w(350)}
    this.turn=-1;this.phase='dealer';this.hole=false;a.ev({k:'flip'});a.sync();await this.w(800);
    if(this.hands.some(h=>!h.gone&&hv(h.cards).t<=21&&!isBJ(h.cards)))while(hv(this.dealer).t<17){this.dealer.push(this.draw());a.ev({k:'deal'});a.sync();await this.w(700)}
    this.settle()}
  move(h,k){if(!this.wait||this.hands[this.turn]!==h)return;const a=this.api;
    const fin=()=>{clearTimeout(this.tm);h.done=true;const r=this.wait;this.wait=null;a.sync();setTimeout(r,450)};
    if(k==='hit'){h.cards.push(this.draw());a.ev({k:'deal'});const t=hv(h.cards).t;if(t>21){h.res='Перебор';a.ev({k:'say',t:'Перебор.',voice:false})}if(t>=21)return fin();a.sync()}
    else if(k==='double'){if(h.cards.length!==2||a.bal(h.pid)<h.bet)return;a.wallet(h.pid,-h.bet);h.bet*=2;h.dbl=true;h.cards.push(this.draw());a.ev({k:'deal'});a.ev({k:'chip'});if(hv(h.cards).t>21)h.res='Перебор';fin()}
    else if(k==='stand')fin()}
  settle(){const a=this.api,d=hv(this.dealer).t,dBJ=isBJ(this.dealer);this.phase='res';this.hole=false;this.turn=-1;
    for(const h of this.hands){const p=hv(h.cards).t,nat=isBJ(h.cards);let pay=0,r;
      if(p>21)r='Перебор';else if(dBJ)nat?(pay=h.bet,r='Пуш'):r='Проигрыш';else if(nat)pay=h.bet*2.5,r='Блэкджек!';else if(d>21||p>d)pay=h.bet*2,r='Победа';else if(p===d)pay=h.bet,r='Пуш';else r='Проигрыш';
      h.res=r;h.pay=pay;if(!h.gone&&a.player(h.pid))a.wallet(h.pid,pay,{game:'Блэкджек онлайн',bet:h.bet,pay,info:`${p} vs ${d}`})}
    a.ev({k:'say',t:d>21?'У дилера перебор!':`У дилера ${d}.`});a.sync();this.tm=setTimeout(()=>this.open(),RES_MS)}
  view(pid){return{phase:this.phase,round:this.round,left:this.end?Math.max(0,this.end-Date.now()):0,turnLeft:this.wait?Math.max(0,this.turnEnd-Date.now()):0,
    turn:this.turn>=0&&this.hands[this.turn]?this.hands[this.turn].pid:null,ready:[...this.ready],
    dealer:this.dealer.map((c,i)=>i===1&&this.hole?null:c),dt:this.hole?(this.dealer[0]?hv([this.dealer[0]]).t:0):hv(this.dealer).t,
    hands:this.hands.map(h=>({pid:h.pid,bet:h.bet,cards:h.cards,t:hv(h.cards).t,res:h.res,pay:h.pay,dbl:!!h.dbl,done:h.done,gone:!!h.gone}))}}
  leave(pid){const h=this.hand(pid);if(!h)return;if(this.phase==='bet'){this.hands=this.hands.filter(x=>x!==h);this.ready.delete(pid);if(!this.hands.length){clearTimeout(this.tm);this.end=0}}
    else{h.gone=true;if(this.wait&&this.hands[this.turn]===h)this.move(h,'stand')}this.api.sync()}
  busy(){return this.hands.length>0&&this.phase!=='res'}
  stop(refund){this.dead=true;clearTimeout(this.tm);if(this.wait){const r=this.wait;this.wait=null;r()}
    if(refund&&this.phase!=='res')for(const h of this.hands)if(!h.gone)this.api.wallet(h.pid,h.bet)}
}

class Client{
  constructor(box,api){this.api=api;this.box=box;this.round=null;this.spots=new Map();this.dArr=[];
    box.innerHTML=`<div class="felt table olbj"><div class="dealer-top" id="obj-dav"></div><div class="shoe" id="obj-shoe"><div class="card3d down"><div class="inner"><div class="face back"></div></div></div></div>
      <div class="olbj-dealer"><div class="cards fan" id="obj-dc"></div><span class="tot" id="obj-dt"></span></div>
      <div class="olbj-rule">Блэкджек платит 3 к 2 · дилер стоит на 17 · удвоение на двух картах</div>
      <div class="olbj-spots" id="obj-spots"></div><div class="olbj-st" id="obj-st"></div></div>
      <div class="olbj-ctl" id="obj-bet"><div id="obj-chips"></div><button class="btn primary" id="obj-add">Поставить фишку</button><button class="btn" id="obj-clear">Убрать</button><button class="btn green" id="obj-ready">Готов</button></div>
      <div class="olbj-ctl hide" id="obj-play"><button class="btn lg bjc-hit" id="obj-hit" data-tip="Взять ещё одну карту. Больше 21 — перебор и проигрыш.">Ещё</button><button class="btn lg bjc-stand" id="obj-stand" data-tip="Больше не брать карт. Дальше играет дилер.">Хватит</button><button class="btn lg bjc-dbl" id="obj-dbl">Удвоить</button></div>`;
    this.dealer=new Dealer($('#obj-dav',box),DEALERS.blackjack);this.getChip=chipBar($('#obj-chips',box),100);
    $('#obj-add',box).onclick=()=>{const a=this.getChip();if(canBet(a)){api.send({a:'bet',amt:a});SFX.chip()}};
    $('#obj-clear',box).onclick=()=>api.send({a:'clear'});$('#obj-ready',box).onclick=()=>{api.send({a:'ready'});SFX.click()};
    $('#obj-hit',box).onclick=()=>api.send({a:'hit'});$('#obj-stand',box).onclick=()=>api.send({a:'stand'});$('#obj-dbl',box).onclick=()=>{if(canBet(this.myHand().bet))api.send({a:'double'})};
    this.iv=setInterval(()=>this.tick(),250);setTimeout(()=>this.dealer.say('Добро пожаловать! Делайте ставки.'),300)}
  myHand(){return this.v&&this.v.hands.find(h=>h.pid===this.api.me())}
  spot(pid){let s=this.spots.get(pid);if(s)return s;const p=this.api.player(pid)||{name:'—',col:'#888'};const d=document.createElement('div');d.className='objs'+(pid===this.api.me()?' me':'');d.style.setProperty('--c',p.col);
    d.innerHTML=`<div class="cards fan"></div><div class="objs-tot"></div><div class="objs-res"></div><div class="objs-bet"><i class="mchip"></i><b></b></div><div class="objs-name">${OL.esc(p.name)}</div>`;
    $('#obj-spots',this.box).append(d);s={el:d,cards:$('.cards',d),arr:[],bet:0};this.spots.set(pid,s);return s}
  tick(){const v=this.v;if(!v)return;const st=$('#obj-st',this.box);
    if(v.phase==='bet')st.textContent=v.left?`Ставки принимаются · ${Math.ceil(Math.max(0,this.endAt-performance.now())/1000)} с`:'Поставьте фишку, чтобы сесть за бокс';
    else if(v.phase==='play'&&v.turn){const p=this.api.player(v.turn);st.textContent=`Ход: ${p?p.name:'—'} · ${Math.ceil(Math.max(0,this.turnAt-performance.now())/1000)} с`}
    else st.textContent=v.phase==='dealer'?'Дилер добирает карты':v.phase==='res'?'Расчёт ставок':'Раздача…'}
  render(v){const me=this.api.me(),from=$('#obj-shoe',this.box);this.v=v;this.endAt=performance.now()+v.left;this.turnAt=performance.now()+v.turnLeft;
    if(v.round!==this.round){this.round=v.round;OL.clearCards($('#obj-dc',this.box),...[...this.spots.values()].map(s=>s.cards));this.dArr=[];
      const olds=[...this.spots.values()];this.spots.clear();setTimeout(()=>olds.forEach(s=>s.el.remove()),500);$('#obj-dt',this.box).textContent=''}
    OL.cards($('#obj-dc',this.box),v.dealer,this.dArr,from);
    $('#obj-dt',this.box).textContent=v.dt?v.dt:'';$('#obj-dt',this.box).classList.toggle('on',!!v.dt);
    for(const h of v.hands){const s=this.spot(h.pid);OL.cards(s.cards,h.cards,s.arr,from);
      $('.objs-tot',s.el).textContent=h.cards.length?h.t:'';$('.objs-bet b',s.el).textContent=fmt(h.bet)+(h.dbl?' ×2':'');
      if(h.bet>s.bet){if(s.bet)pop($('.objs-bet',s.el));s.bet=h.bet}
      const r=$('.objs-res',s.el);r.textContent=h.res;r.className='objs-res'+(h.res?' show':'')+(h.pay>h.bet?' win':h.res==='Пуш'?' push':h.res?' lose':'');
      s.el.classList.toggle('turn',v.turn===h.pid);s.el.classList.toggle('gone',h.gone);s.el.classList.toggle('ready',v.phase==='bet'&&v.ready.includes(h.pid));
      if(v.phase==='res'&&h.pay>h.bet&&!s.won){s.won=true;$$('.card3d',s.cards).forEach(c=>c.classList.add('glow'));FX.at(s.el,30,{speed:6})}}
    for(const[pid,s]of this.spots)if(!v.hands.some(h=>h.pid===pid)){s.el.remove();this.spots.delete(pid)}
    const mh=this.myHand(),myTurn=v.phase==='play'&&v.turn===me;
    $('#obj-bet',this.box).classList.toggle('hide',v.phase!=='bet');$('#obj-play',this.box).classList.toggle('hide',!myTurn);
    $('#obj-clear',this.box).disabled=!mh;$('#obj-ready',this.box).disabled=!mh||v.ready.includes(me);$('#obj-add',this.box).disabled=!mh&&v.hands.length>=SEATS;
    if(myTurn){$('#obj-dbl',this.box).disabled=!(mh&&mh.cards.length===2);if(!this.wasTurn)SFX.tick(.5)}this.wasTurn=myTurn;this.tick()}
  ev(e){if(e.k==='say')this.dealer.say(e.t,{voice:e.voice!==false});if(e.k==='chip')SFX.chip();if(e.k==='deal')this.dealer.act('deal');if(e.k==='flip')SFX.flip();if(e.sfx==='shuffle')SFX.shuffle()}
  onExit(){const v=this.v,h=this.myHand();return v&&h&&v.phase!=='res'?h.bet:0}
  unmount(){clearInterval(this.iv)}
}
OL.reg('blackjack',{name:'Блэкджек',ic:'🃏',Server,Client});
})();
