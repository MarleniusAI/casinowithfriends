/* ОНЛАЙН-РУЛЕТКА: общий стол, ставки всех игроков видны (цвет игрока). */
(()=>{
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const colOf=n=>n===0?'g':REDS.has(n)?'r':'b';
const BET_MS=20000,SPIN_MS=7000,RES_MS=3500;
function mult(k,n){if(k[0]==='n')return +k.slice(1)===n?36:0;if(n===0)return 0;
  switch(k){case'red':return REDS.has(n)?2:0;case'black':return REDS.has(n)?0:2;case'odd':return n%2?2:0;case'even':return n%2?0:2;case'low':return n<=18?2:0;case'high':return n>18?2:0;
    case'd1':return n<=12?3:0;case'd2':return n>12&&n<=24?3:0;case'd3':return n>24?3:0;case'c1':return n%3===1?3:0;case'c2':return n%3===2?3:0;case'c3':return n%3===0?3:0}return 0}
const KEYS=new Set([...range(0,36).map(n=>'n'+n),'red','black','odd','even','low','high','d1','d2','d3','c1','c2','c3']);
const LBL={red:'Красное',black:'Чёрное',odd:'Нечёт',even:'Чёт',low:'1–18',high:'19–36',d1:'1–12',d2:'13–24',d3:'25–36',c1:'2:1',c2:'2:1',c3:'2:1'};

class Server{
  constructor(api){this.api=api;this.hist=[];this.spinId=0;this.open()}
  open(){clearTimeout(this.tm);this.phase='bet';this.bets={};this.ready=new Set();this.end=0;this.result=null;this.res={};this.api.sync()}
  total(pid){return Object.values(this.bets[pid]||{}).reduce((a,b)=>a+b,0)}
  act(pid,m){const a=this.api;
    if(m.a==='bet'&&this.phase==='bet'){const amt=Math.floor(+m.amt);if(!KEYS.has(m.k)||!(amt>0)||amt>100000)return;if(a.bal(pid)<amt)return;if(betBlock('roulette',Object.keys(this.bets[pid]||{}),m.k))return;
      a.wallet(pid,-amt);const b=this.bets[pid]||(this.bets[pid]={});b[m.k]=(b[m.k]||0)+amt;this.ready.delete(pid);
      if(!this.end){this.end=Date.now()+BET_MS;this.tm=setTimeout(()=>this.spin(),BET_MS)}a.ev({k:'chip'});a.sync()}
    else if(m.a==='clear'&&this.phase==='bet'){const t=this.total(pid);if(t){a.wallet(pid,t);delete this.bets[pid];this.ready.delete(pid);a.sync()}}
    else if(m.a==='ready'&&this.phase==='bet'&&this.total(pid)){this.ready.add(pid);if(a.players().every(p=>this.ready.has(p.id))){clearTimeout(this.tm);this.spin()}else a.sync()}}
  spin(){if(this.phase!=='bet')return;if(!Object.keys(this.bets).length){this.end=0;this.api.sync();return}
    this.phase='spin';this.result=rint(37);this.spinId++;this.api.ev({k:'say',t:'Ставки сделаны. Ставок больше нет!'});this.api.sync();
    this.tm=setTimeout(()=>this.settle(),SPIN_MS)}
  settle(){const n=this.result,a=this.api;this.phase='res';
    for(const[pid,b]of Object.entries(this.bets)){let pay=0;for(const[k,v]of Object.entries(b))pay+=v*mult(k,n);const bet=this.total(pid);this.res[pid]=pay-bet;
      if(a.player(pid))a.wallet(pid,pay,{game:'Рулетка онлайн',bet,pay,info:'выпало '+n})}
    this.hist.unshift(n);this.hist.length=Math.min(this.hist.length,14);
    a.ev({k:'say',t:n?`${n}, ${colOf(n)==='r'?'красное':'чёрное'}, ${n%2?'нечётное':'чётное'}.`:'Зеро!'});a.sync();this.tm=setTimeout(()=>this.open(),RES_MS)}
  view(){return{phase:this.phase,left:this.end?Math.max(0,this.end-Date.now()):0,bets:this.bets,ready:[...this.ready],result:this.phase==='bet'?null:this.result,spinId:this.spinId,hist:this.hist,res:this.phase==='res'?this.res:{}}}
  leave(pid){delete this.bets[pid];this.ready.delete(pid);this.api.sync()}
  busy(){return Object.keys(this.bets).length>0}
  stop(refund){clearTimeout(this.tm);if(refund&&this.phase!=='res')for(const pid of Object.keys(this.bets))this.api.wallet(pid,this.total(pid));this.bets={}}
}

class Client{
  constructor(box,api){this.api=api;this.box=box;this.spinId=null;
    const nums=range(1,36).map(n=>{const c=Math.ceil(n/3),r=3-((n-1)%3);return `<div class="orc n ${colOf(n)}" data-k="n${n}" style="grid-column:${c+1};grid-row:${r}"><span>${n}</span><div class="mk"></div></div>`}).join('');
    box.innerHTML=`<div class="olr"><div class="olr-top"><div id="olr-dealer"></div><div class="olr-st"><b id="olr-ph"></b><div class="olr-tm"><i id="olr-bar"></i></div></div></div>
      <div class="olr-strip"><div class="olr-track" id="olr-track"></div><i class="olr-mark"></i></div><div class="olr-hist" id="olr-hist"></div>
      <div class="olr-board" id="olr-board"><div class="orc g" data-k="n0" style="grid-column:1;grid-row:1/4"><span>0</span><div class="mk"></div></div>${nums}
      ${[3,2,1].map((r,i)=>`<div class="orc o" data-k="c${r}" style="grid-column:14;grid-row:${i+1}"><span>2:1</span><div class="mk"></div></div>`).join('')}
      ${['d1','d2','d3'].map((k,i)=>`<div class="orc o" data-k="${k}" style="grid-column:${2+i*4}/span 4;grid-row:4"><span>${LBL[k]}</span><div class="mk"></div></div>`).join('')}
      ${['low','even','red','black','odd','high'].map((k,i)=>`<div class="orc o ${k==='red'?'r':k==='black'?'b':''}" data-k="${k}" style="grid-column:${2+i*2}/span 2;grid-row:5"><span>${k==='red'||k==='black'?'◆':LBL[k]}</span><div class="mk"></div></div>`).join('')}</div>
      <div class="olr-ctl"><div id="olr-chips"></div><button class="btn" id="olr-clear">Убрать мои ставки</button><button class="btn primary" id="olr-ready">Готов (крутить, когда готовы все)</button><span class="sub" id="olr-my"></span></div>
      <div class="olr-res" id="olr-res"></div></div>`;
    this.dealer=new Dealer($('#olr-dealer',box),DEALERS.roulette);this.getChip=chipBar($('#olr-chips',box),100);this.fillTrack(rint(37),false);
    $('#olr-board',box).onclick=e=>{const c=e.target.closest('[data-k]');if(!c||!this.v||this.v.phase!=='bet')return;const amt=this.getChip();const bb=betBlock('roulette',Object.keys(this.v.bets[this.api.me()]||{}),c.dataset.k);if(bb){toast('🚫 '+bb);shake(c);return}if(!canBet(amt+this.pend()))return;api.send({a:'bet',k:c.dataset.k,amt});SFX.chip();pop(c)};
    $('#olr-clear',box).onclick=()=>api.send({a:'clear'});$('#olr-ready',box).onclick=()=>{api.send({a:'ready'});SFX.click()};
    this.place();this.ro=new ResizeObserver(()=>this.place());this.ro.observe(box);this.iv=setInterval(()=>this.tick(),200);setTimeout(()=>this.dealer.say('Добро пожаловать за общий стол! Делайте ставки.'),300)}
  place(){const v=this.box.clientWidth<560,B=$('#olr-board',this.box);if(this.vert===v)return;this.vert=v;B.classList.toggle('vert',v);
    $$('.orc',B).forEach(c=>{const k=c.dataset.k;let col,row;
      if(k[0]==='n'){const n=+k.slice(1);if(!v){if(n===0){col='1';row='1/4'}else{col=Math.ceil(n/3)+1;row=3-((n-1)%3)}}else if(n===0){col='3/6';row='1'}else{col=3+((n-1)%3);row=Math.ceil(n/3)+1}}
      else if(k[0]==='c'){const i=+k[1];if(!v){col=14;row=4-i}else{col=2+i;row=14}}
      else if(k[0]==='d'){const i=+k[1];if(!v){col=(2+(i-1)*4)+'/span 4';row=4}else{col=2;row=(2+(i-1)*4)+'/span 4'}}
      else{const i=['low','even','red','black','odd','high'].indexOf(k);if(!v){col=(2+i*2)+'/span 2';row=5}else{col=1;row=(2+i*2)+'/span 2'}}
      c.style.gridColumn=String(col);c.style.gridRow=String(row)})}
  pend(){const b=this.v&&this.v.bets[this.api.me()];return b?0:0}
  fillTrack(res,anim){const tr=$('#olr-track',this.box),W=64,N=70,T=60;
    const seq=Array.from({length:N},(_,i)=>i===T?res:rint(37));tr.innerHTML=seq.map(n=>`<div class="ot ${colOf(n)}">${n}</div>`).join('');
    const vw=tr.parentNode.clientWidth||600,target=-(T*W+W/2-vw/2)+(rfloat()-.5)*W*.6;
    if(!anim){tr.style.transform=`translateX(${target}px)`;return}
    const start=-(4*W),t0=performance.now(),D=SPIN_MS-600;let last=-1;tr.style.transform=`translateX(${start}px)`;
    const step=now=>{const t=Math.min(1,(now-t0)/D),e=1-Math.pow(1-t,4),x=start+(target-start)*e;tr.style.transform=`translateX(${x}px)`;
      const idx=Math.floor((-x+vw/2)/W);if(idx!==last){last=idx;SFX.tick(.15)}if(t<1&&this.box.isConnected)requestAnimationFrame(step);else this.landed()};requestAnimationFrame(step)}
  landed(){const v=this.v;if(!v||v.result==null)return;const n=v.result;$$('.ot',this.box)[60]?.classList.add('hit');$(`.orc[data-k="n${n}"]`,this.box)?.classList.add('win');SFX.clack()}
  tick(){const v=this.v;if(!v)return;const left=Math.max(0,this.endAt-performance.now());
    $('#olr-bar',this.box).style.width=v.phase==='bet'&&v.left?(left/BET_MS*100)+'%':'0%';
    if(v.phase==='bet')$('#olr-ph',this.box).textContent=v.left?`Ставки принимаются · ${Math.ceil(left/1000)} с`:'Делайте ставки — отсчёт начнётся с первой фишки'}
  render(v,room){const me=this.api.me(),prev=this.v;this.v=v;this.endAt=performance.now()+v.left;
    if(v.phase==='spin'&&this.spinId!==v.spinId){this.spinId=v.spinId;this.dealer.act('spin');this.fillTrack(v.result,true);$$('.orc.win',this.box).forEach(c=>c.classList.remove('win'))}
    if(v.phase==='res'&&this.spinId!==v.spinId){this.spinId=v.spinId;this.fillTrack(v.result,false);this.landed()}
    if(v.phase==='bet'&&prev&&prev.phase!=='bet')$$('.orc.win,.ot.hit',this.box).forEach(c=>c.classList.remove('win','hit'));
    $('#olr-ph',this.box).textContent=v.phase==='spin'?'Колесо вращается… ставок больше нет':v.phase==='res'?`Выпало ${v.result}`:$('#olr-ph',this.box).textContent;
    // фишки игроков
    const per={};for(const[pid,b]of Object.entries(v.bets))for(const[k,a]of Object.entries(b))(per[k]||(per[k]=[])).push([pid,a]);
    $$('.orc',this.box).forEach(c=>{const L=per[c.dataset.k]||[];c.querySelector('.mk').innerHTML=L.map(([pid,a])=>{const p=this.api.player(pid);return `<i class="${pid===me?'mine':''}" style="--c:${p?p.col:'#888'}" title="${p?OL.esc(p.name):''}">${a>=1000?Math.round(a/100)/10+'k':a}</i>`}).join('')});
    let my=0;Object.values(v.bets[me]||{}).forEach(a=>my+=a);
    $('#olr-my',this.box).textContent=my?`Ваши ставки: ${fmt(my)}`+(v.ready.includes(me)?' · готов ✓':''):'';
    ['olr-clear','olr-ready'].forEach(i=>$('#'+i,this.box).disabled=v.phase!=='bet'||!my);
    $('#olr-board',this.box).classList.toggle('closed',v.phase!=='bet');
    $('#olr-hist',this.box).innerHTML=v.hist.map(n=>`<span class="${colOf(n)}">${n}</span>`).join('');
    $('#olr-res',this.box).innerHTML=Object.entries(v.res).map(([pid,d])=>{const p=this.api.player(pid);return p?`<span style="--c:${p.col}"><b>${OL.esc(p.name)}</b> ${d>0?'+':''}${fmt(d)}</span>`:''}).join('');
    this.tick()}
  ev(e){if(e.k==='say')this.dealer.say(e.t);if(e.k==='chip')SFX.chip()}
  onExit(){const v=this.v;if(!v||v.phase==='res')return 0;let t=0;Object.values(v.bets[this.api.me()]||{}).forEach(a=>t+=a);return t}
  unmount(){clearInterval(this.iv);this.ro&&this.ro.disconnect()}
}
OL.reg('roulette',{name:'Рулетка',ic:'🎡',Server,Client});
})();
