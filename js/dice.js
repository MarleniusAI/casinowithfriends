/* =========================================================
   ДАЙС: 0.00–99.99, шанс 1–95%, множитель 99/шанс.
   ========================================================= */
(()=>{
const DC={mode:'under',busy:false};S.dcLast=S.dcLast||[];
const rng=$('#dc-range'),big=$('#dc-roll'),mk=$('#dc-mark'),wz=$('#dc-wz');
function upd(){const ch=+rng.value;$('#dc-ch').textContent=ch;$('#dc-mult').textContent=(99/ch).toFixed(4).replace(/0+$/,'').replace(/\.$/,'');
  if(DC.mode==='under'){wz.style.left='0';wz.style.width=ch+'%'}else{wz.style.left=(100-ch)+'%';wz.style.width=ch+'%'}}
rng.oninput=()=>{upd();SFX.tick(.08)};
$$('[data-dm]').forEach(b=>b.onclick=()=>{DC.mode=b.dataset.dm;$$('[data-dm]').forEach(x=>x.classList.toggle('on',x===b));upd();SFX.click()});
function renderLast(fresh){$('#dc-last').innerHTML=S.dcLast.slice(0,20).map((r,i)=>`<span class="hc${fresh&&!i?' in':''}" style="color:${r.w?'#3ddc84':'#ff7a80'}">${r.v.toFixed(2)}</span>`).join('')}
renderLast(false);
// режим владельца: заранее бросаем следующее число и показываем его
function preRoll(){DC.next=rint(10000)/100;peek('dice','Выпадет <b>'+DC.next.toFixed(2)+'</b>')}
preRoll();
$('#dc-btn').onclick=async()=>{if(DC.busy)return;const bet=getBet('dc');if(!canBet(bet))return;DC.busy=true;$('#dc-btn').disabled=true;take(bet);
  const ch=+rng.value,roll=DC.next,win=DC.mode==='under'?roll<ch:roll>=100-ch;
  big.style.color='';banner($('#dc-msg'),'');
  for(let i=0;i<14;i++){big.textContent=(rint(10000)/100).toFixed(2).padStart(5,'0');SFX.tick(.12);await sleep(28+i*7)}
  big.textContent=roll.toFixed(2).padStart(5,'0');big.style.color=win?'var(--win)':'#ff7a80';pop(big);
  mk.style.left=roll+'%';mk.textContent=roll.toFixed(2);
  const pay=win?Math.floor(bet*99/ch*100)/100:0;
  if(win){give(pay);FX.at(big,30,{speed:7})}else{SFX.lose();shake($('#dc-bar'))}
  banner($('#dc-msg'),win?`Выигрыш ${fmt(pay)}`:`Мимо: нужно ${DC.mode==='under'?'< '+ch:'≥ '+(100-ch)}`,win?'win':'lose');
  logBet('Дайс',bet,pay,`${roll.toFixed(2)} ${DC.mode==='under'?'<':'≥'} ${DC.mode==='under'?ch:100-ch}`);
  S.dcLast.unshift({v:roll,w:win});if(S.dcLast.length>30)S.dcLast.length=30;save();renderLast(true);
  preRoll();DC.busy=false;$('#dc-btn').disabled=false};
upd();
})();
