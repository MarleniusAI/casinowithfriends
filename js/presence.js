/* =========================================================
   КТО ОНЛАЙН: каждая открытая вкладка отмечается на публичном MQTT-брокере
   (тот же, что у «Онлайн с друзьями»): имя и в какой игре сейчас.
   Запись «сохранённая» (retained), а «последняя воля» брокера стирает её,
   когда вкладка закрывается или пропадает интернет.
   ========================================================= */
(()=>{
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const TOPIC='lvc-casino-v1/online/',STALE=3*60*1000,BEAT=60*1000;
const me='u'+Array.from({length:10},()=>'abcdefghijkmnopqrstuvwxyz23456789'[rint(33)]).join('');
if(!S.olName){S.olName='Игрок'+(100+rint(900));save()}
const list=new Map();let cli=null;

/* кнопка в шапке и выпадающий список */
const btn=document.createElement('button');btn.className='btn sm onl-btn';btn.dataset.tip='Кто сейчас на сайте';
btn.innerHTML='<i class="onl-dot"></i><b id="onl-n">…</b><span class="bt"> онлайн</span>';
const box=document.createElement('div');box.className='onl-box hide';
document.addEventListener('DOMContentLoaded',()=>{const pb=document.querySelector('.top .profbtn');pb.before(btn);document.body.append(box)});
btn.onclick=e=>{e.stopPropagation();box.classList.toggle('hide');place();draw()};
document.addEventListener('click',e=>{if(!box.contains(e.target))box.classList.add('hide')});
function place(){const r=btn.getBoundingClientRect();box.style.top=(r.bottom+8)+'px';box.style.right=Math.max(8,innerWidth-r.right)+'px'}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function gameName(id){const g=GAMES.find(x=>x.id===id);return g?g.ic+' '+g.n:id==='profile'?'👤 Профиль':'🏠 Лобби'}
function draw(){const now=Date.now();for(const[k,v]of list)if(now-v.t>STALE)list.delete(k);
  const arr=[...list.entries()].sort((a,b)=>(b[0]===me)-(a[0]===me)||a[1].n.localeCompare(b[1].n));
  btn.querySelector('#onl-n').textContent=cli?Math.max(1,arr.length):'—';
  if(box.classList.contains('hide'))return;
  box.innerHTML=`<div class="onl-h">🟢 Сейчас на сайте: ${cli?arr.length:'нет связи'}</div>`+
    (cli?arr.map(([k,v])=>`<div class="onl-row${k===me?' me':''}"><b>${esc(v.n)}${k===me?' <small>(вы)</small>':''}</b><span>${esc(gameName(v.g))}</span></div>`).join('')
       :'<div class="onl-row"><span>Не удалось подключиться к серверу присутствия</span></div>')}
function where(){const h=(location.hash||'#lobby').slice(1);return h||'lobby'}
function announce(){if(!cli)return;const v={n:S.olName||'Игрок',g:where(),t:Date.now()};list.set(me,v);
  cli.publish(TOPIC+me,JSON.stringify(v),{retain:true,qos:0});draw()}

function load(){if(window.mqtt)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';s.onload=res;s.onerror=rej;document.head.append(s)})}
async function start(){try{await load()}catch(e){draw();return}
  for(const url of BROKERS){const c=await new Promise(res=>{const c=mqtt.connect(url,{connectTimeout:7000,reconnectPeriod:5000,keepalive:30,clean:true,
      will:{topic:TOPIC+me,payload:'',retain:true,qos:0}});let ok=false;
    c.once('connect',()=>{ok=true;res(c)});c.on('error',()=>{});setTimeout(()=>{if(!ok){try{c.end(true)}catch(x){}res(null)}},8000)});
    if(!c)continue;cli=c;break}
  if(!cli){draw();return}
  cli.on('message',(t,buf)=>{const id=t.slice(TOPIC.length);if(!/^u[a-z0-9]{10}$/.test(id))return;const s=buf.toString();
    if(!s){list.delete(id);draw();return}
    try{const v=JSON.parse(s);if(typeof v.n!=='string'||typeof v.t!=='number')return;list.set(id,{n:v.n.slice(0,16),g:String(v.g||'').slice(0,20),t:v.t});draw()}catch(e){}});
  cli.on('connect',announce); // после переподключения отмечаемся снова
  cli.subscribe(TOPIC+'+',announce);
  setInterval(announce,BEAT);setInterval(draw,15000)}
addEventListener('hashchange',announce);
/* имя могли поменять в «Онлайн с друзьями» */
document.addEventListener('change',e=>{if(e.target.id==='ol-name'){S.olName=e.target.value.trim().slice(0,16)||S.olName;save();announce()}});
addEventListener('pagehide',()=>{try{cli&&cli.publish(TOPIC+me,'',{retain:true,qos:0})}catch(e){}});
addEventListener('resize',()=>{if(!box.classList.contains('hide'))place()});
start();
})();
