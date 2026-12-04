/* =========================================================
   МИНЫ: поле 5×5. Множитель = 0.99 × Π (25−i)/(25−мины−i).
   ========================================================= */
(()=>{
const M={mines:3,bombs:new Set(),open:new Set(),bet:0,state:'idle'};
const board=$('#mn-board'),btn=$('#mn-btn'),sel=$('#mn-count'),rand=$('#mn-rand');
sel.innerHTML=range(1,24).map(n=>`<option value="${n}"${n===3?' selected':''}>${n}</option>`).join('');
board.innerHTML=range(0,24).map(i=>`<div class="tile" data-i="${i}"><div class="tin"><div class="tf"></div><div class="tb"><span></span></div></div></div>`).join('');
const tiles=$$('.tile',board);
const mult=k=>{let m=.99;for(let i=0;i<k;i++)m*=(25-i)/(25-M.mines-i);return m};
const safeLeft=()=>25-M.mines-M.open.size;
function info(){const k=[...M.open].filter(i=>!M.bombs.has(i)).length,play=M.state==='play';
  $('#mn-mult').textContent=(k?mult(k):1).toFixed(2)+'×';
  $('#mn-next').textContent=play&&safeLeft()>0?mult(k+1).toFixed(2)+'×':'—';
  $('#mn-win').textContent=play&&k?fmt(Math.floor(M.bet*mult(k)*100)/100):'0';
  $('#mn-left').textContent=play?safeLeft():'—';
  btn.textContent=play?(k?`Забрать ${fmt(Math.floor(M.bet*mult(k)*100)/100)}`:'Откройте клетку'):'Играть';
  btn.className='btn lg '+(play&&k?'green':'primary');btn.disabled=play&&!k;
  rand.disabled=!play;sel.disabled=play;$('#mn-bet').disabled=play;board.classList.toggle('play',play)}
function setTile(i,kind,dim){const t=tiles[i];t.classList.remove('gem','bomb','boom','dim');t.classList.add(kind,'open');if(dim)t.classList.add('dim');$('span',t).textContent=kind==='gem'?'💎':'💣'}
async function revealAll(){let d=0;for(let i=0;i<25;i++){if(M.open.has(i))continue;const kind=M.bombs.has(i)?'bomb':'gem';setTimeout(()=>setTile(i,kind,true),d);d+=25}}
function reset(){tiles.forEach(t=>t.classList.remove('open','gem','bomb','boom','dim'))}
btn.onclick=async()=>{
  if(M.state==='play'){if(M.open.size)cashout();return}
  const bet=getBet('mn');if(!canBet(bet))return;take(bet);SFX.chips();
  if(tiles.some(t=>t.classList.contains('open'))){reset();await sleep(350)}
  M.mines=+sel.value;M.bet=bet;M.open=new Set();M.bombs=M.pre&&M.pre.n===M.mines?M.pre.b:new Set(shuffle(range(0,24)).slice(0,M.mines));M.pre=null;M.state='play';banner($('#mn-msg'),'Удачи! Ищите алмазы');info()};
board.onclick=e=>{const t=e.target.closest('.tile');if(!t)return;openTile(+t.dataset.i)};
rand.onclick=()=>{if(M.state!=='play')return;const free=range(0,24).filter(i=>!M.open.has(i));openTile(free[rint(free.length)])};
function openTile(i){if(M.state!=='play'||M.open.has(i))return;M.open.add(i);
  if(M.bombs.has(i)){setTile(i,'bomb');tiles[i].classList.add('boom');M.state='over';SFX.boom();shake(board);FX.at(tiles[i],50,{col:'#ff8a2b',speed:9,shape:'circ'});
    setTimeout(preRoll,0);banner($('#mn-msg'),'Бум! Мина. Ставка проиграна','lose');logBet('Мины',M.bet,0,`мина после ${M.open.size-1} алм., ${M.mines} мин`);revealAll();info();return}
  setTile(i,'gem');SFX.gem(M.open.size);FX.at(tiles[i],16,{col:'#4ad0ff',speed:5,up:2,size:5});pop($('#mn-mult'));
  if(safeLeft()===0){cashout();return}info()}
function cashout(){setTimeout(preRoll,0);const k=M.open.size,m=mult(k),pay=Math.floor(M.bet*m*100)/100;M.state='over';give(pay);SFX.coin();FX.at(btn,30,{shape:'coin',speed:7});
  banner($('#mn-msg'),`Забрано ×${m.toFixed(2)} = ${fmt(pay)}`,'win');logBet('Мины',M.bet,pay,`${k} алм., ${M.mines} мин, ×${m.toFixed(2)}`);revealAll();info()}
// режим владельца: заранее раскладываем мины для текущего числа мин и показываем мини-сеткой
function preRoll(){const n=+sel.value;M.pre={n,b:new Set(shuffle(range(0,24)).slice(0,n))};
  peek('mines','Мины:<br><span style="font-family:monospace;line-height:1.1">'+range(0,4).map(r=>range(0,4).map(c=>M.pre.b.has(r*5+c)?'💣':'⬛').join('')).join('<br>')+'</span>')}
sel.onchange=()=>{M.mines=+sel.value;preRoll();info()};
preRoll();info();
})();
