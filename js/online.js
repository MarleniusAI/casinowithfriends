/* =========================================================
   ОНЛАЙН: комнаты P2P (WebRTC через PeerJS). Браузер хоста —
   авторитетный «сервер»: он тасует, раздаёт, принимает ставки
   и рассылает каждому игроку его снимок состояния.
   Вход в комнату — только по паролю или с разрешения хоста.
   ========================================================= */
const OL=(()=>{
const PFX='lvc-casino-',MAX=8,COLS=['#f5c542','#4aa8ff','#ff5d8f','#3ddc84','#c77dff','#ff8a3d','#5ee0e0','#e8e8e8'];
const REG={};                       // зарегистрированные онлайн-игры
let SID=0,peer=null,role=null,code=null,mode='pass',pass='',hostConn=null,myId=null,waiting=false;
const conns=new Map(),reqs=new Map(),R={players:[],game:null};
let V=null,cur=null,curId=null,srv=null,lastBal=null;
const el=id=>$('#'+id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const spin='<span class="ol-spin"></span>';

function loadPeer(){if(window.Peer)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';s.onload=res;s.onerror=()=>{s.remove();rej({type:'load'})};document.head.append(s)})}
const genCode=()=>Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rint(32)]).join('');
function errText(e){return({'load':'Не удалось загрузить сетевую библиотеку. Проверьте интернет.','peer-unavailable':'Комната не найдена. Проверьте код.','unavailable-id':'Код занят, попробуйте ещё раз.',
  'network':'Нет связи с сервером соединений.','server-error':'Сервер соединений недоступен.','socket-error':'Ошибка сети.','browser-incompatible':'Браузер не поддерживает WebRTC.',
  'timeout':'Хост не отвечает.','closed':'Соединение закрыто.'})[e&&e.type]||('Ошибка сети'+(e&&e.type?` (${e.type})`:''))}
function status(t,cls=''){const s=el('ol-status');s.className='ol-status '+cls;s.innerHTML=t}
function lock(b){['ol-create','ol-join'].forEach(i=>el(i).disabled=b)}
function myName(){const n=el('ol-name').value.trim().slice(0,16);if(!n){toast('Введите имя');shake(el('ol-name'));return null}S.olName=n;save();return n}
function openPeer(id){return new Promise((res,rej)=>{const p=id?new Peer(id,{debug:0}):new Peer({debug:0});p.once('open',()=>res(p));p.once('error',e=>{try{p.destroy()}catch(x){}rej(e)})})}

/* ---------- запасной канал: публичный MQTT-брокер по wss ----------
   Если браузеры не могут соединиться напрямую (мобильный интернет, строгий NAT),
   сообщения идут через брокер. Объект RConn повторяет интерфейс соединения PeerJS. */
const BROKERS=['wss://test.mosquitto.org:8081/mqtt','wss://broker.emqx.io:8084/mqtt'],RT='lvc-casino-v1/';
const mqs=[],rconns=new Map();
function loadMqtt(){if(window.mqtt)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';s.onload=res;s.onerror=()=>{s.remove();rej({type:'load'})};document.head.append(s)})}
function mq(url){return new Promise((res,rej)=>{let ok=false;const c=mqtt.connect(url,{connectTimeout:7000,reconnectPeriod:3000,keepalive:30,clean:true});
  c.once('connect',()=>{ok=true;res(c)});c.on('error',()=>{});setTimeout(()=>{if(!ok){try{c.end(true)}catch(x){}rej({type:'timeout'})}},8000)})}
class RConn{constructor(cli,peerId,out,self){this.cli=cli;this.peer=peerId;this.out=out;this.self=self;this.open=false;this.closed=false;this.h={};this.relay=true}
  on(ev,fn){(this.h[ev]||(this.h[ev]=[])).push(fn);return this}
  emit(ev,a){(this.h[ev]||[]).forEach(fn=>{try{fn(a)}catch(e){console.error(e)}})}
  pub(x){try{this.cli.publish(this.out,JSON.stringify(Object.assign({from:this.self},x)))}catch(e){}}
  send(m){if(this.open)this.pub({k:'d',m})}
  close(){if(this.closed)return;this.pub({k:'x'});this.gone()}
  gone(){if(this.closed&&!this.open)return;this.closed=true;this.open=false;this.emit('close')}}
const rid=()=>'r-'+Array.from({length:12},()=>'abcdefghijkmnopqrstuvwxyz23456789'[rint(33)]).join('');
function parse(buf){try{return JSON.parse(buf.toString())}catch(e){return null}}
/* хост слушает все брокеры; true — если подключился хотя бы к одному */
function hostRelay(my){return loadMqtt().then(()=>new Promise(res=>{let left=BROKERS.length,any=false;
  BROKERS.forEach(url=>mq(url).then(cli=>{if(my!==SID){cli.end(true);return}mqs.push(cli);any=true;res(true);
    cli.subscribe(RT+code+'/h');
    cli.on('message',(t,buf)=>{if(my!==SID)return;const x=parse(buf);if(!x)return;const id=String(x.from||'');if(!/^r-[a-z0-9]{12}$/.test(id))return;let c=rconns.get(id);
      if(x.k==='o'){if(c&&!c.closed&&c.cli===cli){c.pub({k:'a'});return}c=new RConn(cli,id,RT+code+'/g/'+id,'host');c.open=true;rconns.set(id,c);c.on('close',()=>{if(rconns.get(id)===c)rconns.delete(id)});c.pub({k:'a'});onConn(c)}
      else if(c&&c.cli===cli){if(x.k==='d')c.emit('data',x.m);else if(x.k==='x')c.gone()}})})
  .catch(()=>{}).finally(()=>{if(--left===0&&!any)res(false)}))})).catch(()=>false)}
/* гость: пробует брокеры по очереди, ждёт ответа хоста */
async function guestRelay(cd,my){await loadMqtt();
  for(const url of BROKERS){if(my!==SID)return null;let cli;try{cli=await mq(url)}catch(e){continue}
    if(my!==SID){cli.end(true);return null}
    const id=rid(),c=new RConn(cli,'host',RT+cd+'/h',id);
    const ok=await new Promise(res=>{cli.subscribe(RT+cd+'/g/'+id,()=>c.pub({k:'o'}));
      cli.on('message',(t,buf)=>{const x=parse(buf);if(!x||x.from!=='host')return;if(x.k==='a'){if(!c.open){c.open=true;res(true)}}else if(x.k==='d')c.emit('data',x.m);else if(x.k==='x')c.gone()});
      setTimeout(()=>res(false),7000)});
    if(ok){mqs.push(cli);return c}try{cli.end(true)}catch(e){}}
  return null}

/* ---------- транспорт ---------- */
function deliver(pid,m){if(pid===myId){const s=SID;setTimeout(()=>{if(s===SID)onData(m)},0);return}const c=conns.get(pid);if(c&&c.open)try{c.send(m)}catch(e){}}
function bcast(m){R.players.forEach(p=>deliver(p.id,m))}
function send(m){if(role==='host')onMsg(myId,m);else if(hostConn&&hostConn.open)hostConn.send(m)}
let syncQ=false;
function sync(){if(role!=='host'||syncQ)return;syncQ=true;queueMicrotask(()=>{syncQ=false;if(role!=='host')return;const room=roomView();
  R.players.forEach(p=>{let g=null;try{g=srv?srv.view(p.id):null}catch(e){console.error(e)}deliver(p.id,{t:'state',room,g})})})}
function roomView(){return{code,mode,game:R.game,players:R.players.map(p=>({id:p.id,name:p.name,col:p.col,host:!!p.host,off:!!p.off,bal:Math.floor(p.bal||0),tbl:Math.floor(p.tbl||0)})),tour:R.tour}}
function sysChat(text){bcast({t:'chat',sys:true,text})}

/* API для серверной части игр (работает только у хоста) */
const API={tour:()=>!!(R.tour&&!R.tour.done),
  players:()=>R.players,player:id=>R.players.find(p=>p.id===id),sync,
  ev:e=>bcast({t:'ev',e}),
  sys:sysChat,
  bal:id=>{const p=API.player(id);return p?p.bal||0:0},
  wallet(pid,d,stat){const p=API.player(pid);if(p)p.bal=(p.bal||0)+d;deliver(pid,{t:'wallet',d,stat,tour:R.tour&&!R.tour.done?R.tour.id:null})}};

/* ---------- хост ---------- */
async function create(){const name=myName();if(!name)return;mode=$('#ol-mode .on').dataset.m;pass=el('ol-pass').value.trim();
  if(mode==='pass'&&pass.length<3){toast('Пароль — минимум 3 символа');shake(el('ol-pass'));return}
  lock(true);status(spin+'Создаём комнату…');const my=++SID;
  let perr=null;try{await loadPeer();let tries=0;for(;;){code=genCode();try{peer=await openPeer(PFX+code);break}catch(e){if(e.type!=='unavailable-id'||++tries>3)throw e}}}
  catch(e){perr=e;peer=null;code=genCode()}
  if(my!==SID){try{peer&&peer.destroy()}catch(e){}return}
  const relayUp=hostRelay(my);
  if(perr){status(spin+'Прямые соединения недоступны — включаем запасной канал…');if(!await relayUp){if(my!==SID)return;lock(false);status('⚠️ '+errText(perr),'err');cleanup();return}if(my!==SID)return}
  role='host';myId='host';R.players=[{id:myId,name,col:COLS[0],host:true,bal:S.bal}];R.game=null;
  if(peer){peer.on('connection',c=>{if(my===SID)onConn(c)});
  peer.on('error',e=>{if(my===SID&&e.type!=='peer-unavailable')toast('Сеть: '+errText(e))});
  peer.on('disconnected',()=>{if(my!==SID)return;const tryRe=()=>{if(my!==SID||!peer||peer.destroyed||!peer.disconnected)return;try{peer.reconnect()}catch(e){}setTimeout(tryRe,5000)};tryRe()})}
  enterRoom();sync();addChat({sys:true,text:`Комната создана. Код: ${code}. ${mode==='pass'?'Сообщите друзьям код и пароль.':'Сообщите друзьям код — вы будете одобрять каждый вход.'}`})}

function onConn(c){let ok=false,asked=false,pid=c.peer;const my=SID;
  c.on('data',m=>{if(my!==SID)return;if(ok){if(conns.get(pid)===c)onMsg(pid,m);return}
    if(!m||m.t!=='hello'||asked)return;asked=true;const name=String(m.name||'Гость').slice(0,16),tok=typeof m.tok==='string'?m.tok.slice(0,40):'';
    const ex=tok&&R.players.find(p=>p.tok===tok&&!p.host);
    if(ex){ok=true;pid=ex.id;const old=conns.get(pid);conns.set(pid,c);if(old&&old!==c)try{old.close()}catch(e){}   // вернулся после обрыва — то же место
      ex.seen=Date.now();if(ex.off){ex.off=0;sysChat(`${ex.name} снова на связи`)}c.send({t:'welcome',id:pid,code,re:true});sync();return}
    if(R.players.length>=MAX)return deny(c,'Комната заполнена');
    const accept=()=>{if(!c.open)return;ok=true;reqs.delete(c.peer);renderReqs();conns.set(pid,c);const used=R.players.map(p=>p.col);
      let nm=name;while(R.players.some(p=>p.name===nm))nm=name+rint(100);
      R.players.push({id:pid,name:nm,col:COLS.find(x=>!used.includes(x))||'#fff',bal:+m.bal||0,seen:Date.now(),tok});
      c.send({t:'welcome',id:pid,code});sysChat(`${nm} вошёл в комнату`);SFX.coin();if(srv&&srv.join)srv.join(pid);sync()};
    if(mode==='pass'){if(String(m.pass||'')!==pass)return deny(c,'Неверный пароль');accept()}
    else{c.send({t:'wait'});reqs.set(c.peer,{name,accept,deny:()=>{reqs.delete(c.peer);renderReqs();deny(c,'Хост отклонил запрос')}});renderReqs();SFX.tick(.6);toast(`🔔 ${name} просит войти в комнату`)}});
  c.on('close',()=>{if(my!==SID)return;if(reqs.delete(c.peer))renderReqs();if(ok&&conns.get(pid)===c){conns.delete(pid);markOff(pid)}});
  c.on('error',()=>{})}
/* игрок потерял связь: место держим 3 минуты, ждём переподключения */
function markOff(pid){const p=API.player(pid);if(!p||p.off)return;p.off=Date.now();sysChat(`${p.name} потерял связь — ждём переподключения`);sync()}
function deny(c,why){try{c.send({t:'deny',why})}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},500)}
function dropPlayer(pid){const p=API.player(pid);if(!p)return;R.players=R.players.filter(x=>x!==p);setTimeout(checkTour,0);conns.delete(pid);try{srv&&srv.leave(pid)}catch(e){console.error(e)}sysChat(`${p.name} покинул комнату`);sync()}
function kick(pid){const p=API.player(pid);if(!p||p.host)return;if(!confirm(`Исключить ${p.name} из комнаты?`))return;deliver(pid,{t:'kick'});const c=conns.get(pid);setTimeout(()=>{try{c&&c.close()}catch(e){}dropPlayer(pid)},400)}
function onMsg(pid,m){const p=API.player(pid);if(!p||!m)return;p.seen=Date.now();if(m.t==='ping')return;
  if(m.t==='chat'){const text=String(m.text||'').slice(0,200).trim();if(text)bcast({t:'chat',name:p.name,col:p.col,text});return}
  if(m.t==='bal'){if(R.tour&&!R.tour.done&&R.tour.parts.includes(pid)&&m.tour!==R.tour.id)return;p.bal=+m.v||0;p.tbl=+m.tbl||0;checkTour();sync();return}
  if(m.t==='act'&&srv){if(R.tour&&!R.tour.done&&!R.tour.parts.includes(pid))return;try{srv.act(pid,m)}catch(e){console.error(e)}}}
function setGame(id){if(role!=='host'||R.game===id)return;if(R.tour&&!R.tour.done){toast('Во время турнира игру сменить нельзя');return}
  if(srv&&srv.busy&&srv.busy()&&!confirm('Идёт раунд. Сменить игру? Ставки и фишки со стола вернутся игрокам.'))return;
  if(srv)try{srv.stop(true)}catch(e){console.error(e)}
  srv=id?new REG[id].Server(API):null;R.game=id;if(id)sysChat(`Хост выбрал игру: ${REG[id].name}`);sync()}

/* ---------- гость ---------- */
/* соединение с хостом: напрямую, а если за 5 с не вышло — через запасной канал */
let dialN=0;
function dial(cd,my,cb){const att=++dialN;let done=false,relayTried=false,notFound=false,p=null;
  const live=()=>my===SID&&att===dialN&&!done;
  const use=c=>{if(!live()){try{c.close()}catch(e){}return}done=true;cb(c,null)};
  const fail=t=>{if(!live())return;done=true;cb(null,t)};
  const relay=async()=>{if(relayTried||!live())return;relayTried=true;cb(null,null,'relay');
    let c=null;try{c=await guestRelay(cd,my)}catch(e){}
    if(c)use(c);else fail(notFound?errText({type:'peer-unavailable'}):'Хост не отвечает. Попросите хоста открыть вкладку с комнатой.')};
  (async()=>{try{await loadPeer();p=await openPeer();if(!live()){p.destroy();return}const old=peer;peer=p;if(old&&old!==p)try{old.destroy()}catch(e){}
      p.on('error',e=>{if(e.type==='peer-unavailable')notFound=true;if(!done)relay()});
      const c=p.connect(PFX+cd,{reliable:true,serialization:'json'});c.on('open',()=>use(c))}
    catch(e){relay()}})();
  setTimeout(()=>relay(),5000)}
let myTok=null,myNm='',myPw='',lost=0;
function attach(c,my){hostConn=c;c.on('data',m=>{if(my===SID&&hostConn===c)onData(m)});
  c.on('close',()=>{if(my!==SID||hostConn!==c)return;if(myId)lostConn();else{status('⚠️ '+errText({type:'closed'}),'err');lock(false);cleanup()}});
  c.send({t:'hello',name:myNm,pass:myPw,bal:S.bal,tok:myTok})}
async function join(tok){const name=myName();if(!name)return;const cd=el('ol-code').value.trim().toUpperCase();
  if(!/^[A-Z0-9]{6}$/.test(cd)){toast('Код комнаты — 6 символов');shake(el('ol-code'));return}
  lock(true);status(spin+'Подключаемся к комнате '+cd+'…');const my=++SID;role='guest';code=cd;myNm=name;myPw=el('ol-jpass').value.trim();
  myTok=typeof tok==='string'&&tok?tok:rid().slice(2)+rid().slice(2);
  dial(cd,my,(c,err,ph)=>{if(my!==SID)return;if(ph){status(spin+'Прямое соединение не получилось — подключаемся через запасной канал…');return}
    if(err){status('⚠️ '+err,'err');lock(false);cleanup();return}attach(c,my)});
  setTimeout(()=>{if(my===SID&&!myId&&!waiting){status('⚠️ Хост не отвечает. Попросите хоста открыть вкладку с комнатой.','err');lock(false);cleanup()}},35000)}
/* связь с хостом пропала (свернул браузер, сменилась сеть) — переподключаемся до 5 минут */
function dropHostConn(){const hc=hostConn;hostConn=null;if(!hc)return;try{hc.close()}catch(e){}if(hc.relay){const i=mqs.indexOf(hc.cli);if(i>=0)mqs.splice(i,1);setTimeout(()=>{try{hc.cli.end(true)}catch(e){}},300)}}
function lostConn(){if(role!=='guest'||!myId||lost)return;lost=Date.now();const my=SID;dropHostConn();
  lostBanner(true);addChat({sys:true,text:'Связь с хостом прервалась — переподключаемся…'});
  const loop=()=>{if(my!==SID||!lost)return;if(Date.now()-lost>300000){exitRoom('Хост так и не вернулся');return}
    dial(code,my,(c,err,ph)=>{if(my!==SID||!lost||ph)return;if(err){setTimeout(loop,4000);return}attach(c,my);
      setTimeout(()=>{if(my===SID&&lost&&hostConn===c){dropHostConn();loop()}},12000)})};
  loop()}
function lostBanner(on){let b=el('ol-lost');if(!b){b=document.createElement('div');b.id='ol-lost';b.className='ol-lost hide';b.innerHTML=spin+'<span>Связь с хостом прервалась (возможно, он свернул браузер). Переподключаемся — ваше место за столом сохранено…</span>';el('ol-room').prepend(b)}b.classList.toggle('hide',!on)}
const saveRe=()=>{try{if(role==='guest'&&myId)sessionStorage.setItem('olRe',JSON.stringify({cd:code,tok:myTok,pw:myPw,t:Date.now()}))}catch(e){}};

/* ---------- клиент (у всех, включая хоста) ---------- */
let hostSeen=0;
function onData(m){if(!m)return;hostSeen=Date.now();switch(m.t){
  case 'wait':waiting=true;status(spin+'Запрос отправлен. Ждём, пока хост вас впустит…');break;
  case 'deny':status('⛔ '+esc(m.why),'err');lock(false);cleanup();break;
  case 'welcome':if(m.re&&myId&&m.id===myId){lost=0;lostBanner(false);addChat({sys:true,text:'Связь с хостом восстановлена'});reportBal(true);saveRe();break}
    if(cur&&cur.unmount)cur.unmount();cur=null;curId=null;lost=0;lostBanner(false);myId=m.id;code=m.code;saveRe();enterRoom();addChat({sys:true,text:'Вы вошли в комнату '+code});reportBal(true);break;
  case 'ping':break;
  case 'state':V=m;syncTour(m.room.tour);renderRoom();if(S.tour)reportBal(false);break;
  case 'ev':if(cur&&cur.ev)cur.ev(m.e);break;
  case 'chat':addChat(m);break;
  case 'wallet':if(m.tour&&(!S.tour||S.tour.id!==m.tour))break;if(m.d){S.bal=Math.round((S.bal+m.d)*100)/100}
    if(m.stat){S.st.wager+=m.stat.bet;S.st.won+=m.stat.pay;logBet(m.stat.game,m.stat.bet,m.stat.pay,m.stat.info)}
    renderBal();save();if(m.d>0&&!m.stat)floatText($('#balbox'),'+'+fmt(m.d));reportBal(true);break;
  case 'kick':exitRoom('Хост исключил вас из комнаты');break;
  case 'closed':exitRoom('Хост закрыл комнату');break}}
function atTable(){let t=0;try{if(cur)t+=+(cur.inPlay?cur.inPlay():cur.onExit?cur.onExit():0)||0}catch(e){}if(S.tour&&window.soloTable)t+=soloTable()||0;return t}
function reportBal(force){if(!myId)return;const tbl=atTable(),k=S.bal+'|'+tbl+'|'+(S.tour&&S.tour.id);if(!force&&k===lastBal)return;lastBal=k;tourBar();
  if(role==='host'){const p=API.player(myId);if(p){if(!(R.tour&&!R.tour.done&&!S.tour&&R.tour.parts.includes(myId))){p.bal=S.bal;p.tbl=tbl}checkTour();sync()}}else send({t:'bal',v:S.bal,tbl,tour:S.tour?S.tour.id:null})}
setInterval(()=>reportBal(false),2500);
/* сердцебиение: пинги каждые 4 с. Если вкладка была «заморожена» (свёрнута на телефоне),
   никого не выкидываем, а даём время переподключиться. */
let lastBeat=Date.now();
function beat(){const now=Date.now(),froze=now-lastBeat>12000;lastBeat=now;
  if(role==='host'){R.players.slice().forEach(p=>{if(p.id===myId)return;if(froze){p.seen=now;if(p.off)p.off=now}
    const c=conns.get(p.id);if(c)deliver(p.id,{t:'ping'});
    if(c&&now-(p.seen||now)>60000){conns.delete(p.id);try{c.close()}catch(e){}markOff(p.id)}
    else if(!c&&p.off&&now-p.off>180000)dropPlayer(p.id)})}
  else if(role==='guest'&&myId){if(froze)hostSeen=now;if(!lost){send({t:'ping'});if(now-hostSeen>30000)lostConn()}saveRe()}
  setTimeout(beat,4000)}
setTimeout(beat,4000);
/* экран не гаснет, пока вы в комнате; при возвращении во вкладку — сразу проверяем связь */
let wakeL=null;
async function wake(on){try{if(on&&role&&!wakeL&&'wakeLock' in navigator&&document.visibilityState==='visible'){wakeL=await navigator.wakeLock.request('screen');wakeL.addEventListener('release',()=>{wakeL=null})}else if(!on&&wakeL){const w=wakeL;wakeL=null;w.release()}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!role)return;wake(true);
  if(role==='host'&&peer&&peer.disconnected&&!peer.destroyed)try{peer.reconnect()}catch(e){}
  beat.now=Date.now()});

function enterRoom(){wake(true);status('');lock(false);el('ol-connect').classList.add('hide');el('ol-room').classList.remove('hide');el('ol-msgs').innerHTML='';
  el('ol-codev').textContent=code;el('ol-link').value=location.protocol==='file:'?'Ссылка работает только на сайте (GitHub Pages или Wi-Fi)':inviteURL();el('ol-modev').textContent=mode==='pass'||role!=='host'?'':'🔔 вход по одобрению';$('#ol-room').classList.toggle('is-host',role==='host');
  el('ol-leave').textContent=role==='host'?'Закрыть комнату':'Покинуть комнату';
  el('ol-game').innerHTML='<div class="ol-wait">'+spin+(role==='host'?'Выберите игру справа':'Хост выбирает игру…')+'</div>';renderReqs();updNav()}
function renderRoom(){if(!V)return;const r=V.room;
  el('ol-players').innerHTML=r.players.map(p=>`<div class="olp${p.id===myId?' me':''}"><i style="background:${p.col}"></i><b>${esc(p.name)}</b>${p.host?'<span class="olh">хост</span>':''}${p.off?'<span class="oloff" title="Нет связи — ждём переподключения">📵</span>':''}<span class="olb">${fmt(p.bal)}</span>${role==='host'&&!p.host?`<button class="btn sm" data-kick="${esc(p.id)}" title="Исключить">✕</button>`:''}</div>`).join('');
  el('ol-cnt').textContent=r.players.length+'/'+MAX;
  $$('#ol-games [data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g===r.game));
  if(r.game!==curId){if(cur&&cur.unmount)cur.unmount();cur=null;curId=r.game;const box=el('ol-game');box.innerHTML='';
    if(curId&&REG[curId]){cur=new REG[curId].Client(box,{send:m=>send(Object.assign({},m,{t:'act'})),me:()=>myId,room:()=>V&&V.room,isHost:()=>role==='host',player:id=>V&&V.room.players.find(p=>p.id===id)})}
    else box.innerHTML='<div class="ol-wait">'+spin+(role==='host'?'Выберите игру справа':'Хост выбирает игру…')+'</div>'}
  if(cur&&V.g)cur.render(V.g,r);renderTour()}
function renderReqs(){const box=el('ol-reqs');if(!box)return;box.innerHTML=[...reqs].map(([id,q])=>`<div class="olreq"><span>🔔 <b>${esc(q.name)}</b> хочет войти</span><button class="btn sm green" data-acc="${esc(id)}">Впустить</button><button class="btn sm" data-rej="${esc(id)}">Отказать</button></div>`).join('')}
function addChat(m){const box=el('ol-msgs');if(!box)return;const d=document.createElement('div');d.className='olm'+(m.sys?' sys':'');
  d.innerHTML=m.sys?esc(m.text):`<b style="color:${m.col}">${esc(m.name)}:</b> ${esc(m.text)}`;box.append(d);while(box.children.length>80)box.firstChild.remove();box.scrollTop=box.scrollHeight;
  if(!m.sys&&curPage!=='online'){updNav(true)}else if(!m.sys)SFX.tick(.25)}
function updNav(unread){const b=$('#nav [data-go="online"]');if(b)b.classList.toggle('ol-live',!!role);if(b&&unread)b.classList.add('ol-unread')}

function exitRoom(msg){restoreTour();try{sessionStorage.removeItem('olRe')}catch(e){}lost=0;const lb=el('ol-lost');if(lb)lb.classList.add('hide');wake(false);if(cur&&cur.onExit){const r=cur.onExit();if(r>0){S.bal+=r;renderBal();save();toast(`Возвращено ${fmt(r)} фишек со стола`)}}
  if(cur&&cur.unmount)cur.unmount();cur=null;curId=null;V=null;cleanup();el('ol-game').innerHTML='';el('ol-players').innerHTML='';
  el('ol-room').classList.add('hide');el('ol-connect').classList.remove('hide');lock(false);status(msg?'ℹ️ '+esc(msg):'');if(msg)toast(msg);updNav()}
function cleanup(){SID++;if(srv)try{srv.stop(false)}catch(e){}srv=null;
  conns.forEach(c=>{try{c.close()}catch(e){}});conns.clear();reqs.clear();rconns.clear();
  const ms=mqs.splice(0);setTimeout(()=>ms.forEach(c=>{try{c.end()}catch(e){}}),400);if(hostConn&&hostConn.relay)try{hostConn.close()}catch(e){}lost=0;
  const p=peer;peer=null;setTimeout(()=>{try{p&&p.destroy()}catch(e){}},300);hostConn=null;role=null;myId=null;waiting=false;R.players=[];R.game=null}

/* ---------- ТУРНИР: всем по 2000, кто первым наберёт 10000 — победил ----------
   Настоящие фишки откладываются (S.tourSave) и возвращаются после турнира. */
const TOUR_START=2000,TOUR_GOAL=10000,TOUR_MIN=10;
const TMODES={holdem:'♠️ Холдем за одним столом',blackjack:'🃏 Блэкджек за одним столом',durak:'🎴 Дурак на ставки',solo:'🎰 Соло — любые игры'};
let tMode='holdem';
function standings(t,players){return t.parts.map(id=>{const p=players.find(x=>x.id===id);return{id,name:p?p.name:'(ушёл)',col:p?p.col:'#777',tot:p?Math.floor((p.bal||0)+(p.tbl||0)):0,gone:!p,out:t.out.includes(id)}})
  .sort((a,b)=>(a.out||a.gone)-(b.out||b.gone)||b.tot-a.tot)}
/* хост */
function startTour(mode){if(role!=='host'||(R.tour&&!R.tour.done))return;if(R.players.length<2){toast('Для турнира нужно минимум 2 игрока в комнате');return}
  if(srv&&srv.busy&&srv.busy()&&!confirm('Идёт раунд. Начать турнир? Ставки со стола вернутся игрокам.'))return;
  if(srv)try{srv.stop(true)}catch(e){console.error(e)}srv=null;R.game=null;R.tour=null;sync();
  const my=SID;setTimeout(()=>{if(my!==SID||role!=='host')return;   // сначала доходят возвраты ставок, потом стартует турнир
    R.tour={id:Date.now().toString(36)+rint(1e6).toString(36),mode,start:TOUR_START,goal:TOUR_GOAL,parts:R.players.map(p=>p.id),out:[],winner:null,done:false};
    R.players.forEach(p=>{p.bal=TOUR_START;p.tbl=0;delete tWin[p.id];delete tLow[p.id]});R.game=mode==='solo'?null:mode;srv=R.game?new REG[R.game].Server(API):null;
    sysChat(`🏆 Турнир начался! ${TMODES[mode]}. У всех по ${fmt(TOUR_START)} фишек, кто первым наберёт ${fmt(TOUR_GOAL)} — победил.`);SFX.coin();sync()},150)}
function endTour(w){const t=R.tour;if(!t||t.done)return;t.done=true;t.winner=w||null;const p=w&&API.player(w);t.wname=p?p.name:'';t.final=standings(t,R.players);
  if(srv){try{srv.stop(false)}catch(e){}srv=R.game?new REG[R.game].Server(API):null}
  sysChat(w?`🏆 ${t.wname} выигрывает турнир!`:'Турнир завершён');sync()}
/* сообщения о деньгах и о столе приходят не одновременно — решение принимаем, только если состояние держится какое-то время */
const tWin={},tLow={};
function checkTour(){const t=R.tour;if(role!=='host'||!t||t.done)return;let ch=false;const now=Date.now();
  for(const id of t.parts){const p=API.player(id);if(!p||t.out.includes(id))continue;const tot=(p.bal||0)+(p.tbl||0);
    if(tot>=t.goal){tWin[id]=tWin[id]||now;if(now-tWin[id]>=4000){endTour(id);return}}else delete tWin[id];
    if(tot>=TOUR_MIN)delete tLow[id];else{tLow[id]=tLow[id]||now;if(now-tLow[id]<20000)continue;t.out.push(id);sysChat(`${p.name} выбывает из турнира — фишки закончились`);ch=true}}
  const alive=t.parts.filter(id=>API.player(id)&&!t.out.includes(id));
  if(alive.length<=1){endTour(alive[0]||null);return}
  if(ch)sync()}
/* у каждого игрока: переключение на турнирные фишки и обратно */
function restoreTour(){if(!S.tour)return;if(window.soloLeave)soloLeave();S.bal=S.tourSave!=null?S.tourSave:S.bal;S.tour=null;S.tourSave=null;renderBal();save();tourBar()}
function syncTour(t){
  if(S.tour&&(!t||t.id!==S.tour.id))restoreTour();
  if(t&&!t.done&&myId&&t.parts.includes(myId)&&!S.tour){if(window.soloLeave)soloLeave();
    S.tourSave=S.bal;S.tour={id:t.id,goal:t.goal,mode:t.mode};S.bal=t.start;renderBal();save();
    toast(`🏆 Турнир! У вас ${fmt(t.start)} фишек — наберите ${fmt(t.goal)}`);SFX.coin();
    if(t.mode==='solo')setTimeout(()=>toast('Соло-турнир: играйте в любые игры из меню. Ваши обычные фишки отложены до конца турнира'),1600);
    reportBal(true)}
  if(t&&t.done&&S.tour&&S.tour.id===t.id){const won=t.winner===myId;restoreTour();if(won){S.st.tourWins=(S.st.tourWins||0)+1;save()}showTourResult(t,won)}
  tourBar()}
function showTourResult(t,won){let m=el('tour-res');if(!m){m=document.createElement('div');m.className='modal';m.id='tour-res';document.body.append(m);m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-tclose]'))m.classList.remove('on')})}
  const rows=(t.final||[]).map((r,i)=>`<div class="tour-row${r.id===myId?' me':''}${r.out||r.gone?' out':''}"><span class="tr-n">${i===0&&r.id===t.winner?'🏆':i+1}</span><b style="color:${r.col}">${esc(r.name)}</b><span class="tr-v">${r.out?'выбыл':fmt(r.tot)}</span><i style="width:${Math.min(100,r.tot/t.goal*100)}%"></i></div>`).join('');
  m.innerHTML=`<div class="mbox tour-res"><h2>${won?'🏆 Вы выиграли турнир!':t.winner?'🏆 Победил '+esc(t.wname):'Турнир завершён'}</h2><div class="tour-list">${rows}</div><p class="sub">Ваши обычные фишки возвращены на баланс.</p><button class="btn primary lg" data-tclose>Отлично</button></div>`;
  m.classList.add('on');if(won){FX.rain(160);SFX.big&&SFX.big()}else SFX.lose&&SFX.lose()}
/* панель турнира в комнате */
function renderTour(){const box=el('ol-tour');if(!box||!V)return;const t=V.room.tour,host=role==='host';let h;
  if(!t)h=`<h3>🏆 Турнир</h3><p class="sub">Каждому — ${fmt(TOUR_START)} турнирных фишек. Кто первым наберёт <b>${fmt(TOUR_GOAL)}</b>, тот победил. Обычные фишки на время турнира откладываются.</p>`+
    (host?`<div class="tour-modes">${Object.entries(TMODES).map(([k,v])=>`<button class="btn sm${k===tMode?' on':''}" data-tm="${k}">${v}</button>`).join('')}</div><button class="btn primary" id="tour-start">Начать турнир</button>`:'<p class="sub">Запустить турнир может хост комнаты.</p>');
  else{const rows=t.done&&t.final?t.final:standings(t,V.room.players);
    h=`<h3>🏆 Турнир</h3><div class="sub">${TMODES[t.mode]} · цель ${fmt(t.goal)}</div>`+(t.done?`<div class="tour-win">${t.winner?'Победитель: <b>'+esc(t.wname)+'</b> 🏆':'Турнир завершён'}</div>`:'')+
      '<div class="tour-list">'+rows.map((r,i)=>`<div class="tour-row${r.id===myId?' me':''}${r.out||r.gone?' out':''}"><span class="tr-n">${i+1}</span><b style="color:${r.col}">${esc(r.name)}</b><span class="tr-v">${r.out?'выбыл':r.gone?'ушёл':fmt(r.tot)}</span><i style="width:${Math.min(100,r.tot/t.goal*100)}%"></i></div>`).join('')+'</div>'+
      (host?(t.done?'<button class="btn primary" id="tour-new">Новый турнир</button>':'<button class="btn sm" id="tour-stop">Завершить досрочно</button>'):'')+
      (!t.done&&myId&&!t.parts.includes(myId)?'<p class="sub">Вы зашли после начала турнира — можно только смотреть.</p>':'')}
  if(renderTour.k!==h){renderTour.k=h;box.innerHTML=h}
  if(!curId){const solo=t&&!t.done&&t.mode==='solo',g=el('ol-game'),k=solo?'solo':'wait';
    if(g.dataset.k!==k){g.dataset.k=k;g.innerHTML=solo?`<div class="ol-wait tour-solo"><div style="font-size:42px">🎰</div><h3>Соло-турнир</h3><p>Играйте в любые игры из меню своими турнирными фишками. Кто первым наберёт ${fmt(t.goal)}, тот победил. Таблица лидеров — справа.</p><div class="row center">${['roulette','blackjack','slots','crash','mines','dice','durak'].map(id=>{const G=GAMES.find(x=>x.id===id);return G?`<button class="btn sm" data-go="${id}">${G.ic} ${G.n}</button>`:''}).join('')}</div></div>`:'<div class="ol-wait">'+spin+(role==='host'?'Выберите игру справа':'Хост выбирает игру…')+'</div>'}}
  else el('ol-game').dataset.k=''}
/* полоска турнира под меню — видна на всех страницах */
function tourBar(){const b=$('#tour-bar');if(!b)return;$('#balbox').classList.toggle('tour',!!S.tour);if(!S.tour){b.classList.add('hide');return}
  const mine=S.bal+atTable();let lead='';const t=V&&V.room.tour;
  if(t&&t.id===S.tour.id){const r=standings(t,V.room.players).find(x=>x.id!==myId&&!x.out&&!x.gone);if(r)lead=`лучший соперник: ${esc(r.name)} — ${fmt(r.tot)}`}
  const h=`<span class="tb-t">🏆 Турнир</span><b>${fmt(Math.floor(mine))} / ${fmt(S.tour.goal)}</b><span class="tb-l">${lead}</span><i style="width:${Math.min(100,mine/S.tour.goal*100)}%"></i>`;
  if(b.dataset.h!==h){b.dataset.h=h;b.innerHTML=h}b.classList.remove('hide')}
setInterval(checkTour,1000);
{const rb=renderBal;renderBal=function(){rb();if(S.tour){tourBar();if(myId)setTimeout(()=>reportBal(false),0)}}}
document.addEventListener('click',e=>{const m=e.target.closest('[data-tm]');if(m){tMode=m.dataset.tm;renderTour.k=null;renderTour();SFX.click()}
  if(e.target.closest('#tour-start'))startTour(tMode);
  if(e.target.closest('#tour-stop')&&R.tour&&confirm('Завершить турнир сейчас? Победит тот, у кого больше фишек.')){const r=standings(R.tour,R.players).find(x=>!x.out&&!x.gone);endTour(r?r.id:null)}
  if(e.target.closest('#tour-new')&&role==='host'){R.tour=null;sync()}});

/* ---------- UI ---------- */
el('ol-name').value=S.olName||('Игрок'+(100+rint(900)));
/* ссылка-приглашение вида …/#join-ABC123 */
function checkJoin(){const jm=location.hash.match(/^#join-([A-Za-z0-9]{6})$/);if(jm){el('ol-code').value=jm[1].toUpperCase();history.replaceState(null,'','#online');$('#ol-connect').classList.add('invited');
  setTimeout(()=>{toast('Вас пригласили в комнату '+jm[1].toUpperCase()+'. Введите имя и нажмите «Подключиться»');el('ol-join').scrollIntoView({block:'center'})},600);if(typeof go==='function'&&curPage!=='online')setTimeout(()=>go('online'),0)}}
checkJoin();window.addEventListener('hashchange',checkJoin);
$('#ol-mode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;$$('#ol-mode button').forEach(x=>x.classList.toggle('on',x===b));el('ol-pass').classList.toggle('hide',b.dataset.m!=='pass');el('ol-mode-note').textContent=b.dataset.m==='pass'?'Войти смогут только те, кто знает код и пароль.':'Каждый запрос на вход вы одобряете вручную.';SFX.click()};
el('ol-create').onclick=create;el('ol-join').onclick=()=>join();
try{if(S.tour&&!sessionStorage.getItem('olRe'))setTimeout(restoreTour,0)}catch(e){}
try{const re=JSON.parse(sessionStorage.getItem('olRe')||'null');if(re&&Date.now()-re.t<600000&&/^[A-Z0-9]{6}$/.test(re.cd)&&re.tok){el('ol-code').value=re.cd;el('ol-jpass').value=re.pw||'';
  setTimeout(()=>{if(typeof go==='function')go('online');toast('Возвращаемся в комнату '+re.cd+'…');join(re.tok)},400)}}catch(e){}
el('ol-code').oninput=e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
el('ol-leave').onclick=()=>{if(role==='host'){if(R.players.length>1&&!confirm('Закрыть комнату для всех игроков?'))return;bcast({t:'closed'});setTimeout(()=>exitRoom(''),300)}else exitRoom('')};
const inviteURL=()=>location.origin+location.pathname+'#join-'+code;
const inviteText=()=>`Заходи ко мне в казино Lucky Virtual: ${inviteURL()}`+(mode==='pass'&&role==='host'?`
Пароль: ${pass}`:'');
el('ol-copy').onclick=async()=>{const t=inviteText();
  if(navigator.share&&/Android|iPhone|iPad/i.test(navigator.userAgent)){try{await navigator.share({title:'Lucky Virtual',text:t});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);toast('Приглашение скопировано — отправьте его другу')}catch(e){const i=el('ol-link');i.select();toast('Скопируйте ссылку из поля рядом')}};
el('ol-form').onsubmit=e=>{e.preventDefault();const i=el('ol-msg'),t=i.value.trim();if(!t)return;send({t:'chat',text:t});i.value=''};
document.addEventListener('click',e=>{const k=e.target.closest('[data-kick]');if(k)kick(k.dataset.kick);
  const a=e.target.closest('[data-acc]');if(a){const q=reqs.get(a.dataset.acc);q&&q.accept()}
  const r=e.target.closest('[data-rej]');if(r){const q=reqs.get(r.dataset.rej);q&&q.deny()}
  const g=e.target.closest('#ol-games [data-g]');if(g)setGame(g.dataset.g)});
window.addEventListener('beforeunload',()=>{if(role==='host')bcast({t:'closed'});if(cur&&cur.onExit){const r=cur.onExit();if(r>0){S.bal+=r;save()}}});
PAGES.online={show(){const b=$('#nav [data-go="online"]');b&&b.classList.remove('ol-unread')}};

/* общая отрисовка карт по снимку: досдаёт новые, открывает закрытые */
function cards(box,list,arr,from){list.forEach((c,k)=>{if(k>=arr.length){dealTo(box,c,{down:!c,from});arr.push({el:box.lastElementChild,c})}
  else if(!arr[k].c&&c){const it=arr[k];it.c=c;setCardFace(it.el,c);setTimeout(()=>{it.el.classList.remove('down');SFX.flip()},arr.length>k+1?0:420)}})}
function clearCards(...boxes){const old=boxes.flatMap(b=>$$('.card3d',b));if(!old.length)return;old.forEach((c,i)=>{c.style.transitionDelay=i*25+'ms';c.classList.add('sweep')});SFX.card();setTimeout(()=>old.forEach(c=>c.remove()),450+old.length*25)}
return{cards,clearCards,reg(id,o){REG[id]=o;el('ol-games').insertAdjacentHTML('beforeend',`<button class="btn" data-g="${id}">${o.ic} ${o.name}</button>`)},esc};
})();
