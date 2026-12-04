/* =========================================================
   ЛИМБО: выбираете целевой множитель 1.01–1000. Выпадает r = 0.99/(1−u).
   Выигрыш, если r ≥ цели; выплата = ставка × цель. Шанс = 99/цель %. RTP 99%.
   ========================================================= */
(()=>{
const LM={busy:false,stop:false};S.lmLast=S.lmLast||[];
const inp=$('#lm-target'),big=$('#lm-roll');
function target(){let t=parseFloat(String(inp.value).replace(',','.'));if(!isFinite(t))t=2;return clamp(Math.round(t*100)/100,1.01,1000)}
function fm(x){return x>=1000?x.toFixed(0):x.toFixed(2)}
function upd(){const t=target(),ch=99/t;
  $('#lm-ch').textContent=(ch>=10?ch.toFixed(2):ch.toFixed(4)).replace(/0+$/,'').replace(/\.$/,'');
  $('#lm-pay').textContent=fm(t);
  $('#lm-fill').style.width=clamp(ch,0.4,98)+'%';
  $$('[data-lmq]').forEach(b=>b.classList.toggle('on',+b.dataset.lmq===t))}
inp.oninput=()=>{upd()};
inp.onchange=()=>{inp.value=target();upd()};
$$('[data-lmq]').forEach(b=>b.onclick=()=>{if(LM.busy)return;inp.value=b.dataset.lmq;upd();SFX.click()});
function roll(){const u=rfloat();let r=0.99/(1-u);if(!isFinite(r)||r>1e6)r=1e6;r=Math.floor(r*100)/100;return Math.max(1,r)}
function renderLast(fresh){$('#lm-last').innerHTML=S.lmLast.slice(0,20).map((r,i)=>`<span class="hc${fresh&&!i?' in':''}" style="color:${r.w?'#3ddc84':'#ff7a80'}">${fm(r.v)}×</span>`).join('')}
renderLast(false);
// режим владельца: заранее бросаем следующий множитель и показываем его
function preRoll(){LM.next=roll();peek('limbo','Выпадет <b>×'+fm(LM.next)+'</b>')}
preRoll();
function lock(b){$('#lm-go').disabled=b;inp.disabled=b;$$('[data-lmq],[data-lma]').forEach(x=>x.disabled=b);$$('#p-limbo input,#p-limbo .controls button').forEach(x=>{if(x!==$('#lm-stop'))x.disabled=b})}
async function once(){
  const bet=getBet('lm');if(!canBet(bet))return false;
  const t=target();inp.value=t;upd();take(bet);
  const r=LM.next,win=r>=t;
  big.classList.remove('win','lose');big.classList.add('run');banner($('#lm-msg'),'');
  const ms=800+rfloat()*400;let last=0;
  await tween(ms,e=>{const v=Math.max(1,Math.exp(Math.log(r)*e));big.textContent=fm(v)+'×';
    if(e-last>.07){last=e;SFX.tick(.1+.1*e)}},t2=>1-Math.pow(1-t2,3));
  big.textContent=fm(r)+'×';big.classList.remove('run');big.classList.add(win?'win':'lose');pop(big);
  const pay=win?Math.floor(bet*t*100)/100:0;
  if(win){give(pay);FX.at(big,28,{speed:7})}else{SFX.lose();shake($('#lm-stage'))}
  banner($('#lm-msg'),win?`Выигрыш ${fmt(pay)} (×${fm(t)})`:`Мимо: выпало ${fm(r)}×, нужно ≥ ${fm(t)}×`,win?'win':'lose');
  logBet('Лимбо',bet,pay,`${fm(r)}× / цель ${fm(t)}×`);
  S.lmLast.unshift({v:r,w:win});if(S.lmLast.length>30)S.lmLast.length=30;save();renderLast(true);preRoll();
  return true}
$('#lm-go').onclick=async()=>{if(LM.busy)return;LM.busy=true;lock(true);try{await once()}finally{LM.busy=false;lock(false)}};
$$('[data-lma]').forEach(b=>b.onclick=async()=>{if(LM.busy)return;
  LM.busy=true;LM.stop=false;lock(true);const n=+b.dataset.lma,st=$('#lm-stop');st.hidden=false;
  try{for(let i=0;i<n&&!LM.stop;i++){$('#lm-autoinfo').textContent=`Авто: бросок ${i+1} из ${n}`;if(!await once())break;await sleep(350)}}
  finally{LM.busy=false;st.hidden=true;$('#lm-autoinfo').textContent='';lock(false)}});
$('#lm-stop').onclick=()=>{LM.stop=true;$('#lm-autoinfo').textContent='Останавливаю…'};
upd();
PAGES.limbo={show(){},hide(){LM.stop=true}};
})();
