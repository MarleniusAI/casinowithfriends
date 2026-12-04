/* =========================================================
   КЕНО: 80 чисел, выбор 1–10, тираж 20 шаров.
   ========================================================= */
(()=>{
const PT={1:{1:3.8},2:{1:1,2:9.5},3:{2:2.2,3:46},4:{2:1.5,3:6,4:120},5:{3:3.5,4:22,5:600},6:{3:2,4:7,5:80,6:1800},7:{3:1,4:4,5:22,6:350,7:5000},8:{4:2,5:14,6:100,7:1200,8:20000},9:{4:1,5:5,6:45,7:350,8:5000,9:40000},10:{0:2,5:2,6:22,7:160,8:1200,9:8000,10:100000}};
const C=(n,k)=>{if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r};
const rtp=n=>Object.entries(PT[n]).reduce((s,[k,m])=>s+C(n,+k)*C(80-n,20-k)/C(80,20)*m,0);
const K={sel:new Set(),busy:false};
const grid=$('#kn-grid');grid.innerHTML=range(1,80).map(n=>`<div class="kn" data-n="${n}">${n}</div>`).join('');
const cells=$$('.kn',grid);
$('#kn-count').innerHTML=range(1,10).map(n=>`<option value="${n}"${n===5?' selected':''}>${n} чисел</option>`).join('');
/* Режим владельца: тираж из 20 шаров выбирается заранее; показываем и сколько совпадёт с вашим выбором */
function knRoll(){K.next=shuffle(range(1,80)).slice(0,20);knPeek()}
function knPeek(){const h=K.next.filter(x=>K.sel.has(x)).length;peek('keno','Выпадут: '+K.next.slice().sort((a,b)=>a-b).join(' ')+(K.sel.size?`<br>Совпадёт <b>${h}</b> из ${K.sel.size}`:''))}
function ptRender(hits=-1){const n=K.sel.size;$('#kn-sel').textContent=n;
  if(!n){$('#kn-pt').innerHTML='<tr><td>Выберите от 1 до 10 чисел</td><td></td></tr>';$('#kn-rtp').textContent='';return}
  $('#kn-pt').innerHTML=Object.keys(PT[n]).map(Number).sort((a,b)=>b-a).map(k=>`<tr class="${k===hits?'hl':''}"><td>${k} из ${n}</td><td>×${fmt(PT[n][k])}</td></tr>`).join('');
  $('#kn-rtp').textContent=`· RTP ${(rtp(n)*100).toFixed(1)}%`}
function clearDraw(){cells.forEach(c=>c.classList.remove('drawn','hit'));$('#kn-hits').textContent=0}
function selRender(){if(K.next)knPeek();cells.forEach(c=>c.classList.toggle('sel',K.sel.has(+c.dataset.n)));ptRender()}
grid.onclick=e=>{const c=e.target.closest('.kn');if(!c||K.busy)return;clearDraw();const n=+c.dataset.n;if(K.sel.has(n))K.sel.delete(n);else if(K.sel.size<10)K.sel.add(n);else return toast('Максимум 10 чисел');SFX.click();selRender()};
$('#kn-quick').onclick=()=>{if(K.busy)return;clearDraw();K.sel=new Set(shuffle(range(1,80)).slice(0,+$('#kn-count').value));SFX.chips();selRender();cells.filter(c=>K.sel.has(+c.dataset.n)).forEach(pop)};
$('#kn-clear').onclick=()=>{if(K.busy)return;clearDraw();K.sel.clear();selRender()};
$('#kn-play').onclick=async()=>{if(K.busy)return;const n=K.sel.size;if(!n){toast('Выберите хотя бы одно число');shake(grid);return}const bet=getBet('kn');if(!canBet(bet))return;
  K.busy=true;$('#kn-play').disabled=true;take(bet);SFX.chips();clearDraw();banner($('#kn-msg'),'');ptRender();
  const ball=$('#kn-ball'),drawn=K.next;let hits=0;
  for(const x of drawn){await sleep(170);const el=cells[x-1],hit=K.sel.has(x);el.classList.add(hit?'hit':'drawn');
    ball.textContent=x;ball.classList.toggle('hit',hit);restartAnim(ball,'roll');
    if(hit){hits++;SFX.gem(hits*2);FX.at(el,14,{speed:4,up:1,size:5});$('#kn-hits').textContent=hits;pop($('#kn-hits'));ptRender(hits)}else SFX.tick(.15)}
  const m=PT[n][hits]||0,pay=bet*m;
  banner($('#kn-msg'),m?`${hits} из ${n}: ×${fmt(m)} = ${fmt(pay)}`:`Совпало ${hits} из ${n}`,m>1?'win':m?'push':'lose');
  if(pay)give(pay);else SFX.lose();
  logBet('Кено',bet,pay,`${hits} из ${n}`);
  K.busy=false;$('#kn-play').disabled=false;knRoll()};
ptRender();knRoll();
})();
