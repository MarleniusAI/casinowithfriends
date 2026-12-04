/* =========================================================
   СЛОТЫ: 3 барабана × 3 ряда, 5 линий.
   Барабаны — настоящие ленты символов, прокручиваются через
   Web Animations с размытием и «отскоком» при остановке.
   ========================================================= */
(()=>{
const SYM=[{s:'🍒',w:20,p:10},{s:'🍋',w:18,p:15},{s:'🍊',w:16,p:20},{s:'🍇',w:14,p:30},{s:'🔔',w:10,p:60},{s:'⭐',w:8,p:100},{s:'7️⃣',w:5,p:500},{s:'💎',w:3,p:2000}];
function pay3(a,b,c){if(a===b&&b===c)return SYM.find(x=>x.s===a).p;if(a==='🍒'&&b==='🍒')return 3;if(a==='🍒')return 1;return 0}
const RTP=(()=>{const T=SYM.reduce((s,x)=>s+x.w,0);let r=0;for(const a of SYM)for(const b of SYM)for(const c of SYM)r+=a.w*b.w*c.w/T**3*pay3(a.s,b.s,c.s);return r})();
const LINES=[[1,1,1],[0,0,0],[2,2,2],[0,1,2],[2,1,0]],LCOL=['#ffd84d','#4aa8ff','#ff5560','#3ddc84','#c77dff'];
$('#sl-rtp').textContent=`· теоретический RTP ${(RTP*100).toFixed(2)}%`;
$('#sl-pt').innerHTML=SYM.slice().reverse().map(x=>`<tr><td>${x.s} ${x.s} ${x.s}</td><td>×${x.p}</td></tr>`).join('')+'<tr><td>🍒 🍒 ✱</td><td>×3</td></tr><tr><td>🍒 ✱ ✱</td><td>×1</td></tr>';
const rs=()=>wpick(SYM).s;
/* Режим владельца: итог следующего спина выбирается заранее (то же распределение) и используется при вращении */
let nextGrid=null;
function rollNext(){nextGrid=[0,1,2].map(()=>[rs(),rs(),rs()]);let m=0;LINES.forEach(L=>{m+=pay3(...L.map((row,ri)=>nextGrid[ri][row]))});m/=5;
  peek('slots','Следующий спин, средний ряд: '+nextGrid.map(r=>r[1]).join(' ')+'<br>'+(m?`Выплата <b>×${+m.toFixed(2)}</b> от ставки`:'Без выигрыша'))}
rollNext();
const symHTML=s=>`<div class="sym"><span>${s}</span></div>`;
const machine=$('#slot-machine'),winEl=$('#sl-win'),svg=$('#sl-lines'),btn=$('#sl-spin'),autoBtn=$('#sl-auto');
const reels=[0,1,2].map(()=>{const el=document.createElement('div');el.className='reel';el.innerHTML='<div class="strip"></div>';$('#slot').insertBefore(el,svg);const R={el,strip:$('.strip',el),cur:[rs(),rs(),rs()]};setStrip(R,R.cur);return R});
function setStrip(R,arr){R.strip.innerHTML=arr.map(symHTML).join('');R.strip.style.transform='translateY(0)'}

async function spinReel(R,final,dur){
  const n=Math.round(dur/45),arr=[...final];for(let i=0;i<n;i++)arr.push(rs());arr.push(...R.cur);
  R.strip.innerHTML=arr.map(symHTML).join('');const h=R.strip.firstElementChild.offsetHeight||92,dist=(arr.length-3)*h;
  const st=R.strip.style;
  await tween(dur,(e,p)=>{let y,b;
    if(p<.12){const u=p/.12;y=-dist+h*1.5*u*u;b=3*u}                                   // разгон
    else if(p<.82){const u=(p-.12)/.7;y=lerp(-dist+h*1.5,-h*2,u);b=3}                   // полный ход
    else if(p<.93){const u=ease.outCubic((p-.82)/.11);y=lerp(-h*2,h*.22,u);b=3*(1-u)}   // торможение с перелётом
    else{const u=ease.inOut((p-.93)/.07);y=lerp(h*.22,0,u);b=0}                         // отскок назад
    st.transform=`translateY(${y}px)`;st.filter=b>.2?`blur(${b.toFixed(1)}px)`:'none'},ease.linear);
  st.filter='none';R.cur=final;setStrip(R,final);SFX.reel()}

function clearWin(){svg.innerHTML='';$$('.sym.win').forEach(s=>s.classList.remove('win'));machine.classList.remove('won')}
let busy=false,auto=0;
async function spin(){
  if(busy)return false;const bet=getBet('sl');if(!canBet(bet)){auto=0;updAuto();return false}
  busy=true;btn.disabled=true;take(bet);clearWin();machine.classList.add('spinning');winEl.textContent='• • •';SFX.click();
  const grid=nextGrid;  // grid[барабан][ряд]
  const tease=LINES.some(L=>grid[0][L[0]]===grid[1][L[1]]&&['7️⃣','💎','⭐'].includes(grid[0][L[0]]));
  const hum=SFX.loop(420,.05,'bandpass');
  const ps=[spinReel(reels[0],grid[0],1000),spinReel(reels[1],grid[1],1400),spinReel(reels[2],grid[2],tease?3000:1800)];
  if(tease)ps[1].then(()=>{reels[2].el.classList.add('tease');SFX.suspense()});
  await Promise.all(ps);hum.stop();reels[2].el.classList.remove('tease');machine.classList.remove('spinning');
  const lb=bet/5;let pay=0;const hits=[];
  LINES.forEach((L,li)=>{const s=L.map((row,ri)=>grid[ri][row]),m=pay3(...s);if(m){pay+=lb*m;const cnt=s[0]===s[1]&&s[1]===s[2]?3:s[1]==='🍒'?2:1;hits.push({li,m,cnt})}});
  hits.forEach((h,i)=>{const L=LINES[h.li],y=r=>r*100+50;
    svg.insertAdjacentHTML('beforeend',`<polyline points="-8,${y(L[0])} 50,${y(L[0])} 150,${y(L[1])} 250,${y(L[2])} 308,${y(L[2])}" stroke="${LCOL[h.li]}" style="color:${LCOL[h.li]};animation-delay:${i*.15}s"/>`);
    for(let r=0;r<h.cnt;r++)reels[r].strip.children[L[r]].classList.add('win')});
  pay=Math.round(pay*100)/100;
  if(pay){give(pay);machine.classList.add('won');tween(900,e=>winEl.textContent='ВЫИГРЫШ '+fmt(Math.round(pay*e*100)/100)).then(()=>winEl.textContent='ВЫИГРЫШ '+fmt(pay));if(pay>=bet*3)FX.at($('#slot'),60,{speed:10})}
  else winEl.textContent='НЕТ ВЫИГРЫША';
  logBet('Слоты',bet,pay,grid.map(r=>r[1]).join(''));
  busy=false;btn.disabled=false;rollNext();return true}
function updAuto(){autoBtn.textContent=auto?`Стоп (${auto})`:'Авто ×10';autoBtn.classList.toggle('primary',!!auto)}
btn.onclick=()=>spin();
autoBtn.onclick=async()=>{if(auto){auto=0;updAuto();return}auto=10;updAuto();
  while(auto>0){if(busy){await sleep(200);continue}const ok=await spin();if(!ok)break;auto=Math.max(0,auto-1);updAuto();await sleep(700)}auto=0;updAuto()};
})();
