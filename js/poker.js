/* =========================================================
   ВИДЕОПОКЕР Jacks or Better 9/6
   ========================================================= */
(()=>{
const VPT=[['royal','Роял-флеш',800],['sf','Стрит-флеш',50],['4k','Каре',25],['fh','Фулл-хаус',9],['flush','Флеш',6],['straight','Стрит',4],['3k','Сет',3],['2p','Две пары',2],['job','Пара валетов и выше',1]];
$('#vp-pt').innerHTML=VPT.map(([k,n,p])=>`<tr data-h="${k}"><td>${n}</td><td>×${p}</td></tr>`).join('');
const pv=r=>RANKS.indexOf(r)+2;
function evalHand(cs){const v=cs.map(c=>pv(c.r)).sort((a,b)=>a-b),fl=cs.every(c=>c.s===cs[0].s),cnt={};v.forEach(x=>cnt[x]=(cnt[x]||0)+1);
  const k=Object.values(cnt).sort((a,b)=>b-a),st=k[0]===1&&(v[4]-v[0]===4||v.join()==='2,3,4,5,14');
  if(st&&fl)return v[0]===10?'royal':'sf';if(k[0]===4)return'4k';if(k[0]===3&&k[1]===2)return'fh';if(fl)return'flush';if(st)return'straight';if(k[0]===3)return'3k';if(k[0]===2&&k[1]===2)return'2p';
  if(k[0]===2&&+Object.keys(cnt).find(x=>cnt[x]===2)>=11)return'job';return null}
function winIdx(cs,k){if(!k)return[];if(['royal','sf','fh','flush','straight'].includes(k))return[0,1,2,3,4];const cnt={};cs.forEach(c=>cnt[c.r]=(cnt[c.r]||0)+1);return cs.map((c,i)=>cnt[c.r]>=2&&(k!=='job'||pv(c.r)>=11)?i:-1).filter(i=>i>=0)}
/* Режим владельца: колода тасуется заранее, раздача и замена видны до ставки */
const ct=c=>`<b${isRed(c.s)?' style="color:#ff6670"':''}>${c.r}${c.s}</b>`;
const VP={next:null,deck:[],cards:[],hold:[0,0,0,0,0],phase:'bet',bet:0,busy:false,slots:[]};
const box=$('#vp-cards'),btn=$('#vp-btn'),msg=$('#vp-msg');
for(let i=0;i<5;i++){const s=document.createElement('div');s.className='vp-slot';s.dataset.i=i;const card=makeCard(null,true);s.append(card);s.insertAdjacentHTML('beforeend','<div class="hl">ДЕРЖАТЬ</div>');box.append(s);VP.slots.push({s,card})}
box.onclick=e=>{const s=e.target.closest('.vp-slot');if(!s||VP.phase!=='hold'||VP.busy)return;const i=+s.dataset.i;VP.hold[i]^=1;s.classList.toggle('held',!!VP.hold[i]);SFX.click();vpPeek()};
function vpPeek(){const nm=k=>k?VPT.find(x=>x[0]===k)[1]:'нет комбинации';
  if(VP.phase==='bet'){const d=VP.next;peek('poker','Раздача: '+d.slice(0,5).map(ct).join(' ')+'<br>Замена (по порядку): '+d.slice(5,10).map(ct).join(' '))}
  else{const fin=VP.cards.slice();let j=0;[0,1,2,3,4].forEach(i=>{if(!VP.hold[i])fin[i]=VP.deck[j++]});
    peek('poker','Замена: '+VP.deck.slice(0,5).map(ct).join(' ')+'<br>Итог при текущем выборе: '+fin.map(ct).join(' ')+' — '+nm(evalHand(fin)))}}
function vpRoll(){VP.next=newDeck();vpPeek()}
function hl(k){$$('#vp-pt tr').forEach(t=>t.classList.toggle('hl',t.dataset.h===k))}
async function flipIn(idx){
  const down=idx.filter(i=>!VP.slots[i].card.classList.contains('down'));down.forEach(i=>VP.slots[i].card.classList.add('down'));if(down.length){SFX.flip();await sleep(360)}
  idx.forEach(i=>setCardFace(VP.slots[i].card,VP.cards[i]));
  for(const i of idx){VP.slots[i].card.classList.remove('down');SFX.flip();await sleep(110)}await sleep(300)}
function clearFx(){VP.slots.forEach(s=>{s.card.classList.remove('glow','dim')})}
btn.onclick=async()=>{if(VP.busy)return;VP.busy=true;btn.disabled=true;
  if(VP.phase==='bet'){const bet=getBet('vp');if(!canBet(bet)){VP.busy=false;btn.disabled=false;return}
    take(bet);SFX.chips();VP.bet=bet;$('#vp-bet').disabled=true;clearFx();hl(null);VP.slots.forEach(s=>s.s.classList.remove('held'));VP.hold=[0,0,0,0,0];
    VP.deck=VP.next;VP.cards=VP.deck.splice(0,5);banner(msg,'');await flipIn([0,1,2,3,4]);
    const k=evalHand(VP.cards);hl(k);if(k)winIdx(VP.cards,k).forEach(i=>{VP.slots[i].s.classList.add('held');VP.hold[i]=1});
    banner(msg,k?'На руке: '+VPT.find(x=>x[0]===k)[1]+'. Карты комбинации уже отмечены':'Отметьте карты, которые хотите оставить','push');
    VP.phase='hold';btn.textContent='Заменить';vpPeek()}
  else{const idx=[0,1,2,3,4].filter(i=>!VP.hold[i]);idx.forEach(i=>VP.cards[i]=VP.deck.shift());VP.phase='bet';
    if(idx.length)await flipIn(idx);VP.slots.forEach(s=>s.s.classList.remove('held'));
    const k=evalHand(VP.cards),row=VPT.find(x=>x[0]===k),pay=row?VP.bet*row[2]:0;hl(k);
    const w=winIdx(VP.cards,k);VP.slots.forEach((s,i)=>s.card.classList.add(w.includes(i)?'glow':'dim'));if(!k)VP.slots.forEach(s=>s.card.classList.remove('dim'));
    if(pay){give(pay);FX.at(box,50,{speed:9})}else SFX.lose();
    banner(msg,row?`${row[1]}! Выплата ${fmt(pay)}`:'Нет комбинации',pay?'win':'lose');
    logBet('Видеопокер',VP.bet,pay,row?row[1]:'—');btn.textContent='Раздать';$('#vp-bet').disabled=false;vpRoll()}
  VP.busy=false;btn.disabled=false};
vpRoll();
})();
