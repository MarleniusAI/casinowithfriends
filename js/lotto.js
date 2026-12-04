/* =========================================================
   ЛОТО 6/45: лототрон с физикой шаров (гравитация, столкновения,
   струи воздуха), шары выкатываются в лоток.
   ========================================================= */
(()=>{
const LPAY={2:1,3:10,4:100,5:2000,6:500000};
const Cn=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r};
$('#lt-pt').innerHTML=[6,5,4,3,2].map(k=>`<tr data-m="${k}"><td>${k} из 6${k===6?' · джекпот':''}</td><td>×${fmt(LPAY[k])}</td></tr>`).join('');
(()=>{let r=0;const l=[];for(const k of [6,5,4,3,2]){const p=Cn(6,k)*Cn(39,6-k)/Cn(45,6);r+=p*LPAY[k];l.push(`${k}: 1 к ${fmt(Math.round(1/p))}`)}$('#lt-odds').innerHTML='Шансы: '+l.join(' · ')+`<br>Теоретический возврат: ${(r*100).toFixed(1)}%`})();

const cv=$('#lt-drum'),c=cv.getContext('2d'),CX=210,CY=200,R=180,BR=15;
const colorN=n=>n<10?'#f5b400':n<20?'#2f74e0':n<30?'#e23b3b':n<40?'#7c4ddb':'#16a34a';
const spr={};
for(let n=1;n<=45;n++){const s=document.createElement('canvas');s.width=s.height=BR*2+2;const g=s.getContext('2d'),o=BR+1;
  const gr=g.createRadialGradient(o-5,o-6,1,o,o,BR);gr.addColorStop(0,'#fff');gr.addColorStop(.3,colorN(n));gr.addColorStop(1,shade(colorN(n),-.55));g.beginPath();g.arc(o,o,BR,0,TAU);g.fillStyle=gr;g.fill();
  g.beginPath();g.arc(o,o,BR*.56,0,TAU);g.fillStyle='#fff';g.fill();g.fillStyle='#111';g.font=`bold ${Math.round(BR*.72)}px Segoe UI,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,o,o+1);spr[n]=s}
const D={balls:[],spin:false,power:0,active:false,looping:false,air:null};
function fill(){D.balls=range(1,45).map(n=>{const a=Math.random()*Math.PI,r=Math.random()*(R-BR*2);return{n,x:CX+Math.cos(a)*r*.9,y:CY+40+Math.sin(a)*r*.6,vx:0,vy:0,a:Math.random()*TAU,out:false}})}
fill();
function step(){
  D.power=lerp(D.power,D.spin?1:0,.04);const B=D.balls,pw=D.power;
  for(const b of B){
    if(b.out){b.x=lerp(b.x,CX,.25);b.y+=6;continue}
    b.vy+=.32;
    if(pw>.01){const dx=b.x-CX,dy=b.y-CY;b.vx+=-dy*.004*pw+(Math.random()-.5)*1.3*pw;b.vy+=dx*.004*pw+(Math.random()-.5)*1.3*pw;if(b.y>CY+50)b.vy-=Math.random()*2.2*pw}
    b.vx*=.993;b.vy*=.993;b.x+=b.vx;b.y+=b.vy;b.a+=b.vx*.06;
    const dx=b.x-CX,dy=b.y-CY,d=Math.hypot(dx,dy);
    if(d>R-BR){const nx=dx/d,ny=dy/d;b.x=CX+nx*(R-BR);b.y=CY+ny*(R-BR);const vn=b.vx*nx+b.vy*ny;if(vn>0){b.vx-=1.55*vn*nx;b.vy-=1.55*vn*ny}}}
  for(let i=0;i<B.length;i++){const a=B[i];if(a.out)continue;for(let j=i+1;j<B.length;j++){const b=B[j];if(b.out)continue;const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
    if(d2<4*BR*BR&&d2>.01){const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,ov=(2*BR-d)/2;a.x-=nx*ov;a.y-=ny*ov;b.x+=nx*ov;b.y+=ny*ov;
      const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv<0){const im=-.92*rv;a.vx-=im*nx;a.vy-=im*ny;b.vx+=im*nx;b.vy+=im*ny}}}}
  D.balls=B.filter(b=>!b.out||b.y<CY+R+40)}
let LB=null,LF=null;
function layer(fn){const k=document.createElement('canvas');k.width=420;k.height=430;fn(k.getContext('2d'));return k}
function draw(){
  c.clearRect(0,0,420,430);
  if(!LB){LB=layer(c=>{
  // подставка и труба
  c.fillStyle='#3a2a14';c.beginPath();c.moveTo(CX-70,CY+R-10);c.lineTo(CX+70,CY+R-10);c.lineTo(CX+110,430);c.lineTo(CX-110,430);c.closePath();c.fill();
  const sg=c.createLinearGradient(CX-110,0,CX+110,0);sg.addColorStop(0,'#6a4a1a');sg.addColorStop(.5,'#c89a4a');sg.addColorStop(1,'#6a4a1a');c.fillStyle=sg;c.fillRect(CX-110,412,220,18);
  c.fillStyle='rgba(180,200,230,.25)';c.fillRect(CX-20,CY+R-6,40,40);
  // стекло
  const g=c.createRadialGradient(CX-60,CY-70,20,CX,CY,R+6);g.addColorStop(0,'rgba(120,150,220,.25)');g.addColorStop(1,'rgba(15,25,55,.85)');c.beginPath();c.arc(CX,CY,R+4,0,TAU);c.fillStyle=g;c.fill()});
  LF=layer(c=>{  c.beginPath();c.arc(CX,CY,R+4,0,TAU);c.lineWidth=8;const rg=c.createLinearGradient(0,0,0,400);rg.addColorStop(0,'#f5d77a');rg.addColorStop(1,'#8a6410');c.strokeStyle=rg;c.stroke();
  c.beginPath();c.ellipse(CX-70,CY-90,60,26,-.6,0,TAU);c.fillStyle='rgba(255,255,255,.13)';c.fill()})}
  c.drawImage(LB,0,0);
  for(const b of D.balls){c.save();c.translate(b.x,b.y);c.rotate(b.a);c.drawImage(spr[b.n],-BR-1,-BR-1);c.restore()}
  c.drawImage(LF,0,0);
  if(D.power>.05){c.globalAlpha=D.power*.5;c.fillStyle='#9fd0ff';for(let i=0;i<6;i++){c.beginPath();c.arc(CX+(Math.random()-.5)*120,CY+R-20-Math.random()*60,2+Math.random()*3,0,TAU);c.fill()}c.globalAlpha=1}}
function frame(){step();draw();if(D.active||D.spin||D.power>.02)requestAnimationFrame(frame);else D.looping=false}
function startLoop(){if(!D.looping){D.looping=true;requestAnimationFrame(frame)}}
const dealer=new Dealer($('#lt-dealer'),DEALERS.lotto);
PAGES.lotto={show(){D.active=true;startLoop()},hide(){D.active=false}};
draw();

/* ---------- билет ---------- */
/* Режим владельца: шесть шаров тиража выбираются заранее (в порядке выкатывания) */
const LT={sel:new Set(),busy:false,next:null};
function ltPeek(){if(!LT.next)return;const h=LT.next.filter(n=>LT.sel.has(n)).length;peek('lotto','Выкатятся: '+LT.next.join(' → ')+(LT.sel.size?`<br>Совпадёт <b>${h}</b> из 6`:''))}
function ltRoll(){LT.next=shuffle(range(1,45)).slice(0,6);ltPeek()}
ltRoll();
$('#lt-grid').innerHTML=range(1,45).map(n=>`<div class="lnum" data-n="${n}">${n}</div>`).join('');
const nums=$$('.lnum');
function ltRender(drawn=new Set()){nums.forEach(e=>{const n=+e.dataset.n;e.classList.toggle('sel',LT.sel.has(n));e.classList.toggle('drawn',drawn.has(n));e.classList.toggle('match',drawn.has(n)&&LT.sel.has(n))});$('#lt-cnt').textContent=LT.sel.size;ltPeek()}
$('#lt-grid').onclick=e=>{const d=e.target.closest('.lnum');if(!d||LT.busy)return;const n=+d.dataset.n;if(LT.sel.has(n))LT.sel.delete(n);else if(LT.sel.size<6)LT.sel.add(n);else return toast('Уже выбрано 6 чисел');SFX.click();ltRender()};
$('#lt-quick').onclick=()=>{if(LT.busy)return;LT.sel=new Set(shuffle(range(1,45)).slice(0,6));SFX.chips();ltRender();nums.filter(e=>LT.sel.has(+e.dataset.n)).forEach(pop)};
$('#lt-clear').onclick=()=>{if(LT.busy)return;LT.sel.clear();ltRender()};
$('#lt-play').onclick=async()=>{if(LT.busy)return;if(LT.sel.size!==6){toast('Выберите ровно 6 чисел');shake($('#lt-grid'));return}const bet=getBet('lt');if(!canBet(bet))return;
  LT.busy=true;$('#lt-play').disabled=true;take(bet);SFX.chips();$('#lt-balls').innerHTML='';banner($('#lt-msg'),'Лототрон перемешивает шары…');dealer.act('spin');dealer.say('Запускаем лототрон!');$$('#lt-pt tr').forEach(t=>t.classList.remove('hl'));
  if(D.balls.length<45)fill();
  const ds=new Set();ltRender(ds);D.spin=true;startLoop();D.air=SFX.loop(700,.07,'bandpass');
  await sleep(1800);
  const drawn=LT.next;
  for(const n of drawn){await sleep(1000);const b=D.balls.find(x=>x.n===n);if(b)b.out=true;SFX.drop();await sleep(450);
    ds.add(n);const m=LT.sel.has(n);dealer.say('Шар номер '+n+(m?'. Есть совпадение!':''),{voice:true});$('#lt-balls').insertAdjacentHTML('beforeend',`<div class="lball${m?' m':''}" style="--bc:${colorN(n)}"><b>${n}</b></div>`);ltRender(ds);
    if(m){SFX.gem(ds.size*2);FX.at($('#lt-balls').lastElementChild,20,{speed:5})}else SFX.clack()}
  D.spin=false;D.air.stop();
  const m=drawn.filter(n=>LT.sel.has(n)).length,pay=bet*(LPAY[m]||0);
  $(`#lt-pt tr[data-m="${m}"]`)?.classList.add('hl');
  dealer.say(`Тираж окончен. Угадано ${m} из шести.`+(pay>bet?' Поздравляю!':''));
  banner($('#lt-msg'),`Угадано: ${m} из 6`+(pay?` · выигрыш ${fmt(pay)}`:''),pay>bet?'win':pay?'push':'lose');
  if(pay)give(pay);else SFX.lose();
  logBet('Лото 6/45',bet,pay,`угадано ${m}`);LT.busy=false;$('#lt-play').disabled=false;ltRoll()};
ltRender();
})();
