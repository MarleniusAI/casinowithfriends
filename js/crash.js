/* =========================================================
   КРАШ: ракета летит по кривой множителя, звёзды ускоряются,
   за ракетой огненный след, при краше взрыв и тряска экрана.
   ========================================================= */
(()=>{
const cv=$('#cr-canvas'),c=cv.getContext('2d'),W=1100,H=420,K=.00007,PAD=56;
const CR={state:'idle',bet:0,crash:1,t0:0,cashed:false,paid:0,m:1,el:0,parts:[],shake:0,active:false,looping:false,tone:null,auto:0};
S.crLast=S.crLast||[];
const stars=Array.from({length:120},()=>({x:Math.random()*W,y:Math.random()*H,s:Math.random()*1.8+.4,v:Math.random()*.8+.2}));
const btn=$('#cr-btn'),mEl=$('#cr-m'),info=$('#cr-info');
const setM=(t,cls='')=>{mEl.textContent=t;mEl.className='crash-m '+cls};

function frame(now){
  if(CR.state==='run'){CR.el=now-CR.t0;CR.m=Math.exp(K*CR.el);
    if(CR.auto>1&&!CR.cashed&&CR.m>=CR.auto&&CR.auto<=CR.crash)cash(CR.auto);
    if(CR.m>=CR.crash){CR.m=CR.crash;explode()}else{setM(CR.m.toFixed(2)+'×',CR.cashed?'ok':'');CR.tone&&CR.tone.set(140*Math.pow(CR.m,.55))}}
  const sp=CR.state==='run'?1+Math.log(CR.m)*3:.3;
  for(const s of stars){s.x-=s.v*sp;s.y+=s.v*sp*.35;if(s.x<0){s.x=W;s.y=Math.random()*H}if(s.y>H)s.y=0}
  for(const p of CR.parts){p.x+=p.vx;p.y+=p.vy;p.vx*=.96;p.vy=p.vy*.96+(p.g||0);p.life-=p.decay}
  CR.parts=CR.parts.filter(p=>p.life>0);
  draw();
  if(CR.active||CR.state==='run'||CR.parts.length||CR.shake>.5)requestAnimationFrame(frame);else CR.looping=false}
function startLoop(){if(!CR.looping){CR.looping=true;requestAnimationFrame(frame)}}
PAGES.crash={show(){CR.active=true;startLoop()},hide(){CR.active=false}};

function draw(){
  c.save();if(CR.shake>.5){c.translate((Math.random()-.5)*CR.shake,(Math.random()-.5)*CR.shake);CR.shake*=.9}
  const k=clamp(Math.log(CR.m)/Math.log(20),0,1),bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,`rgb(${10+40*k},${12},${30+30*k})`);bg.addColorStop(1,'#05070f');c.fillStyle=bg;c.fillRect(-30,-30,W+60,H+60);
  c.fillStyle='rgba(255,255,255,.75)';for(const s of stars)c.fillRect(s.x,s.y,s.s*(1+k*2),s.s);
  const el=CR.el,m=CR.m,xMax=Math.max(10000,el*1.18),yMax=Math.max(2,m*1.3);
  const X=t=>PAD+(W-PAD-50)*t/xMax,Y=v=>H-PAD-(H-PAD-50)*(v-1)/(yMax-1);
  c.strokeStyle='rgba(255,255,255,.07)';c.fillStyle='#5a6585';c.font='13px Segoe UI';c.lineWidth=1;
  for(let i=0;i<=4;i++){const v=1+(yMax-1)*i/4,y=Y(v);c.beginPath();c.moveTo(PAD,y);c.lineTo(W-20,y);c.stroke();c.fillText(v.toFixed(2)+'×',6,y+4)}
  const st=xMax>40000?10000:xMax>20000?5000:2000;for(let t=st;t<xMax;t+=st)c.fillText(t/1000+'с',X(t)-8,H-PAD+22);
  if(CR.state!=='idle'){
    const pts=[];const n=120;for(let i=0;i<=n;i++){const t=el*i/n;pts.push([X(t),Y(Math.exp(K*t))])}
    const boom=CR.state==='crashed';
    c.beginPath();c.moveTo(X(0),Y(1));pts.forEach(p=>c.lineTo(p[0],p[1]));c.lineTo(X(el),Y(1));c.closePath();
    const fg=c.createLinearGradient(0,Y(m),0,Y(1));fg.addColorStop(0,boom?'rgba(224,65,76,.35)':'rgba(245,197,66,.3)');fg.addColorStop(1,'rgba(245,197,66,0)');c.fillStyle=fg;c.fill();
    c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.strokeStyle=boom?'#e0414c':'#ffd84d';c.lineWidth=5;c.shadowColor=c.strokeStyle;c.shadowBlur=16;c.stroke();c.shadowBlur=0;
    if(CR.state==='run'&&pts.length>2){const [x,y]=pts[n],[px,py]=pts[n-3],th=Math.atan2(y-py,x-px);
      for(let i=0;i<2;i++)CR.parts.push({x:x-Math.cos(th)*24,y:y-Math.sin(th)*24,vx:-Math.cos(th)*3+(Math.random()-.5)*2,vy:-Math.sin(th)*3+(Math.random()-.5)*2,life:1,decay:.04,size:5+Math.random()*7,hue:20+Math.random()*35});
      c.save();c.translate(x,y);c.rotate(th+Math.PI/4);c.font='44px serif';c.textAlign='center';c.textBaseline='middle';c.fillText('🚀',0,0);c.restore()}}
  c.globalCompositeOperation='lighter';
  for(const p of CR.parts){c.globalAlpha=clamp(p.life,0,1);c.fillStyle=`hsl(${p.hue},100%,${50+p.life*20}%)`;c.beginPath();c.arc(p.x,p.y,p.size*p.life+1,0,TAU);c.fill()}
  c.globalAlpha=1;c.globalCompositeOperation='source-over';c.restore()}

function explode(){CR.state='crashed';CR.tone&&CR.tone.stop();CR.tone=null;
  const X=PAD+(W-PAD-50)*CR.el/Math.max(10000,CR.el*1.18),Y=H-PAD-(H-PAD-50)*(CR.m-1)/(Math.max(2,CR.m*1.3)-1);
  for(let i=0;i<110;i++){const a=Math.random()*TAU,s=2+Math.random()*10;CR.parts.push({x:X,y:Y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,g:.05,life:1,decay:.012+Math.random()*.015,size:4+Math.random()*9,hue:Math.random()*50})}
  CR.shake=24;SFX.boom();setM('💥 '+CR.m.toFixed(2)+'×','boom');
  info.textContent=CR.cashed?`Вы успели: +${fmt(CR.paid-CR.bet)}`:`Ракета взорвалась. Ставка ${fmt(CR.bet)} проиграна`;
  logBet('Краш',CR.bet,CR.paid,'краш ×'+CR.m.toFixed(2),{quiet:true});
  preRoll();S.crLast.unshift(CR.m);if(S.crLast.length>30)S.crLast.length=30;save();renderLast(true);
  btn.disabled=true;setTimeout(()=>{btn.disabled=false;btn.textContent='Ставка';btn.className='btn primary lg';$('#cr-bet').disabled=false},1200)}
function cash(m){if(CR.cashed||CR.state!=='run')return;CR.cashed=true;const pay=Math.floor(CR.bet*m*100)/100;give(pay);CR.paid=pay;
  SFX.coin();FX.at(btn,40,{shape:'coin',speed:7});floatText(btn,'+'+fmt(pay));if(m>=10)bigWin(pay,m);
  btn.textContent='Забрано ×'+m.toFixed(2);btn.className='btn lg';btn.disabled=true;info.textContent=`Вы забрали ×${m.toFixed(2)} = ${fmt(pay)}. Смотрим, куда долетит…`}
function renderLast(fresh){$('#cr-last').innerHTML=S.crLast.slice(0,20).map((x,i)=>`<span class="hc${fresh&&!i?' in':''}" style="color:${x>=10?'#f5c542':x>=2?'#3ddc84':'#ff7a80'}">${x.toFixed(2)}×</span>`).join('')}
renderLast(false);

// режим владельца: заранее бросаем точку краша следующего раунда и показываем её
function preRoll(){const u=rfloat();CR.next=Math.max(1,Math.floor(99/(1-u))/100);peek('crash','Краш на <b>×'+CR.next.toFixed(2)+'</b>')}
preRoll();
btn.onclick=()=>{
  if(CR.state==='run'){if(!CR.cashed)cash(Math.min(Math.floor(CR.m*100)/100,CR.crash));return}
  const bet=getBet('cr');if(!canBet(bet))return;take(bet);SFX.chips();
  CR.bet=bet;CR.cashed=false;CR.paid=0;CR.auto=+$('#cr-auto').value||0;
  CR.crash=CR.next;   // P(краш ≥ x) = 0.99/x (значение заранее брошено в preRoll)
  CR.state='run';CR.t0=performance.now();CR.el=0;CR.m=1;CR.tone=SFX.osc(140,.02,'triangle');
  btn.textContent='Забрать';btn.className='btn green lg';$('#cr-bet').disabled=true;info.textContent=CR.auto>1?`Автовывод на ×${CR.auto}`:'Нажмите «Забрать», пока ракета летит';setM('1.00×');startLoop()};
draw();
})();
