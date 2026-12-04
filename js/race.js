/* =========================================================
   СКАЧКИ: 6 лошадей, ставка на победу или призовое место (топ-2).
   Порядок финиша выбирается заранее (по весам), анимация к нему подгоняется.
   ========================================================= */
(()=>{
const H=[
  {n:'Комета',o:2.7,c:'#e0475b'},{n:'Буран',o:4.3,c:'#4a8bf0'},{n:'Ветерок',o:6,c:'#f2b630'},
  {n:'Лунатик',o:8.5,c:'#9b6bf0'},{n:'Стрела',o:11,c:'#27b8a0'},{n:'Пончик',o:15,c:'#f07a2c'}];
// Вероятность победы пропорциональна 1/кэф. RTP победы = 1/Σ(1/кэф) ≈ 95.7%
const inv=H.reduce((a,h)=>a+1/h.o,0);H.forEach(h=>h.p=1/h.o/inv);
// Вероятность попасть в топ-2 (последовательный розыгрыш с весами p)
H.forEach((h,i)=>{h.pl=h.p+H.reduce((a,g,j)=>j===i?a:a+g.p*h.p/(1-g.p),0);h.po=Math.round(.96/h.pl*100)/100});
const WEIGHT=H.map(h=>h.p);
function rollOrder(){const left=H.map((_,i)=>i),ord=[];while(left.length){let tot=0;for(const i of left)tot+=WEIGHT[i];let r=Math.random()*tot,k=0;for(;k<left.length-1;k++){r-=WEIGHT[left[k]];if(r<0)break}ord.push(left.splice(k,1)[0])}return ord}

const track=$('#rc-track'),msg=$('#rc-msg'),com=$('#rc-com'),go_=$('#rc-go');
S.raceLast=S.raceLast||[];
let order=null,busy=false;
function pre(){order=rollOrder();peek('race',`Победит <b>${H[order[0]].n}</b>, 2-я ${H[order[1]].n}`)}
pre();

// трек
track.innerHTML=H.map((h,i)=>`<div class="rc-lane" style="--hc:${h.c}"><span class="rc-no">${i+1}</span><span class="rc-nm">${h.n}</span><div class="rc-run"><span class="rc-horse" id="rc-h${i}">🏇</span></div></div>`).join('')+'<div class="rc-fin"></div><div class="rc-photo" id="rc-photo"></div>';
const horses=H.map((_,i)=>$('#rc-h'+i));
function place(i,pos){horses[i].style.left=`calc(${(pos*100).toFixed(2)}% - ${(pos*54).toFixed(1)}px)`}
function reset(){H.forEach((_,i)=>{place(i,0);horses[i].classList.remove('win','run')});$('#rc-photo').className='rc-photo';$$('.rc-lane',track).forEach(l=>l.classList.remove('first'))}
reset();

// ставки
$('#rc-bets').innerHTML='<div class="rz-h"><span></span><span data-tip="Победа: лошадь должна прийти первой. Выплата = ставка × коэффициент.">Победа</span><span data-tip="Призовое место: лошадь финиширует в первой двойке (1-е или 2-е место). Коэффициент ниже, чем на победу.">Призовое (топ-2)</span></div>'+
  H.map((h,i)=>`<div class="rz-r" style="--hc:${h.c}"><span class="rz-n"><i>${i+1}</i>${h.n}</span><div class="rz" data-k="w${i}" data-tip="Коэффициент — во сколько раз выплата больше ставки. Победа ${h.n}: шанс ${(h.p*100).toFixed(1)}%">×${h.o.toFixed(2)}</div><div class="rz" data-k="p${i}" data-tip="Призовое место: ${h.n} в топ-2, шанс ${(h.pl*100).toFixed(1)}%">×${h.po.toFixed(2)}</div></div>`).join('');
const getChip=chipBar($('#rc-chips'),100);
const T=new BetTable($('#rc-bets'),'.rz',getChip);
T.onChange=()=>$('#rc-total').textContent=fmt(T.total());
$('#rc-undo').onclick=()=>T.undo();$('#rc-clear').onclick=()=>T.clear();$('#rc-repeat').onclick=()=>T.repeat();
function renderLast(fresh){$('#rc-last').innerHTML=S.raceLast.slice(0,16).map((i,k)=>`<span class="hc${fresh&&!k?' in':''}" style="background:${H[i].c};color:#fff" data-tip="Победитель: ${H[i].n}">${i+1}</span>`).join('')}
renderLast(false);

PAGES.race={show(){},hide(){}};

// профиль скорости: u + мелкие всплески, монотонно, заканчивается ровно в 1
function makeProf(){const a=[0,0,0].map(()=>(Math.random()<.5?-1:1)*(.012+Math.random()*.03)),n=[2,3,5];
  return u=>{if(u<=0)return 0;if(u>=1)return 1;let v=u;for(let k=0;k<3;k++)v+=a[k]*Math.sin(Math.PI*n[k]*u)/ (k?1.4:1);return clamp(v,0,1)}}

function runRace(ord){return new Promise(res=>{
  const fin=[];ord.forEach((h,r)=>fin[h]=8000+r*300+Math.random()*80);
  const prof=H.map(makeProf),last=H.map(()=>0),end=Math.max(...fin)+200,t0=performance.now();
  let lead=-1,said=0,done=false,raf=0,iv=0;
  const say=(t)=>{com.textContent=t;com.classList.remove('show');void com.offsetWidth;com.classList.add('show')};
  const hh=(i)=>H[i].n;
  say('Лошади у стартовых ворот… Старт!');
  function step(){if(done)return;const t=performance.now()-t0,pos=H.map((_,i)=>{const p=Math.max(last[i],prof[i](t/fin[i]));last[i]=p;return p});
    pos.forEach((p,i)=>{place(i,p);horses[i].classList.toggle('run',p<1&&t>0)});
    let L=0;pos.forEach((p,i)=>{if(p>pos[L])L=i});
    $$('.rc-lane',track).forEach((l,i)=>l.classList.toggle('first',i===L&&t<fin[L]));
    if(t>600&&t-said>1100){
      if(pos[L]>.82&&said<7000&&t>fin[ord[0]]-1800){say(`Финишная прямая! ${hh(L)} впереди!`);said=t}
      else if(L!==lead&&lead>=0){const lp=pos[lead];say(Math.random()<.5?`${hh(L)} вырывается вперёд!`:`${hh(L)} обходит ${hh(lead)}!`);said=t}
      else if(lead<0){say(`${hh(L)} берёт старт лучше всех!`);said=t}
      else if(t-said>2600){const o=[...pos.keys()].sort((a,b)=>pos[a]-pos[b]);say(`${hh(o[0])} отстаёт, но не сдаётся!`);said=t}
    }
    if(L!==lead)lead=L;
    if(t>=end){finish()}}
  function finish(){if(done)return;done=true;cancelAnimationFrame(raf);clearInterval(iv);H.forEach((_,i)=>place(i,1));res()}
  const loop=()=>{if(done)return;step();raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);
  iv=setInterval(step,120); // запасной ход, если вкладка скрыта и rAF стоит
})}

go_.onclick=async()=>{if(busy)return;const tot=T.total();if(!tot){toast('Поставьте фишки на лошадь');shake($('#rc-bets'));return}if(!canBet(tot))return;
  busy=true;T.lock=true;go_.disabled=true;take(tot);T.last={...T.bets};SFX.chips();banner(msg,'');reset();
  const ord=order;SFX.click&&SFX.click();
  await runRace(ord);
  const w=ord[0],s=ord[1];
  // фотофиниш
  const ph=$('#rc-photo');ph.innerHTML=`📸 ФОТОФИНИШ<small>Победитель: ${H[w].n}</small>`;ph.className='rc-photo on';
  horses[w].classList.add('win');
  await sleep(1500);
  let pay=0;const wins=new Set();
  for(const[k,v]of Object.entries(T.bets)){const i=+k.slice(1);
    if(k[0]==='w'&&i===w){pay+=v*H[i].o;wins.add(k)}
    else if(k[0]==='p'&&(i===w||i===s)){pay+=v*H[i].po;wins.add(k)}}
  pay=Math.round(pay);
  wins.forEach(k=>floatText(T.el(k),'+'+fmt(Math.round(T.bets[k]*(k[0]==='w'?H[+k.slice(1)].o:H[+k.slice(1)].po)))));
  T.settle(wins);
  com.textContent=`Победил ${H[w].n}! Второй — ${H[s].n}.`;
  banner(msg,`🏆 ${H[w].n} (№${w+1}), 2-й — ${H[s].n}`+(pay?` · выигрыш ${fmt(pay)}`:' · не повезло'),pay?'win':'lose');
  if(pay){give(pay);FX.at(track,60,{speed:10})}else SFX.lose();
  logBet('Скачки',tot,pay,`1-й ${H[w].n}, 2-й ${H[s].n}`);
  S.raceLast.unshift(w);if(S.raceLast.length>50)S.raceLast.length=50;save();renderLast(true);
  ph.className='rc-photo';
  pre();busy=false;T.lock=false;go_.disabled=false};
})();
