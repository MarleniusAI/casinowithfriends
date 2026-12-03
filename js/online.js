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
function roomView(){return{code,mode,game:R.game,players:R.players.map(p=>({id:p.id,name:p.name,col:p.col,host:!!p.host,bal:Math.floor(p.bal||0)}))}}
function sysChat(text){bcast({t:'chat',sys:true,text})}

/* API для серверной части игр (работает только у хоста) */
const API={
  players:()=>R.players,player:id=>R.players.find(p=>p.id===id),sync,
  ev:e=>bcast({t:'ev',e}),
  sys:sysChat,
  bal:id=>{const p=API.player(id);return p?p.bal||0:0},
  wallet(pid,d,stat){const p=API.player(pid);if(p)p.bal=(p.bal||0)+d;deliver(pid,{t:'wallet',d,stat})}};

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

function onConn(c){let ok=false,asked=false;const my=SID;
  c.on('data',m=>{if(my!==SID)return;if(ok){onMsg(c.peer,m);return}
    if(!m||m.t!=='hello'||asked)return;asked=true;const name=String(m.name||'Гость').slice(0,16);
    if(R.players.length>=MAX)return deny(c,'Комната заполнена');
    const accept=()=>{if(!c.open)return;ok=true;reqs.delete(c.peer);renderReqs();conns.set(c.peer,c);const used=R.players.map(p=>p.col);
      let nm=name;while(R.players.some(p=>p.name===nm))nm=name+rint(100);
      R.players.push({id:c.peer,name:nm,col:COLS.find(x=>!used.includes(x))||'#fff',bal:+m.bal||0,seen:Date.now()});
      c.send({t:'welcome',id:c.peer,code});sysChat(`${nm} вошёл в комнату`);SFX.coin();if(srv&&srv.join)srv.join(c.peer);sync()};
    if(mode==='pass'){if(String(m.pass||'')!==pass)return deny(c,'Неверный пароль');accept()}
    else{c.send({t:'wait'});reqs.set(c.peer,{name,accept,deny:()=>{reqs.delete(c.peer);renderReqs();deny(c,'Хост отклонил запрос')}});renderReqs();SFX.tick(.6);toast(`🔔 ${name} просит войти в комнату`)}});
  c.on('close',()=>{if(my!==SID)return;if(reqs.delete(c.peer))renderReqs();if(ok)dropPlayer(c.peer)});
  c.on('error',()=>{})}
function deny(c,why){try{c.send({t:'deny',why})}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},500)}
function dropPlayer(pid){const p=API.player(pid);if(!p)return;R.players=R.players.filter(x=>x!==p);conns.delete(pid);try{srv&&srv.leave(pid)}catch(e){console.error(e)}sysChat(`${p.name} покинул комнату`);sync()}
function kick(pid){const p=API.player(pid);if(!p||p.host)return;if(!confirm(`Исключить ${p.name} из комнаты?`))return;deliver(pid,{t:'kick'});const c=conns.get(pid);setTimeout(()=>{try{c&&c.close()}catch(e){}dropPlayer(pid)},400)}
function onMsg(pid,m){const p=API.player(pid);if(!p||!m)return;p.seen=Date.now();if(m.t==='ping')return;
  if(m.t==='chat'){const text=String(m.text||'').slice(0,200).trim();if(text)bcast({t:'chat',name:p.name,col:p.col,text});return}
  if(m.t==='bal'){p.bal=+m.v||0;sync();return}
  if(m.t==='act'&&srv)try{srv.act(pid,m)}catch(e){console.error(e)}}
function setGame(id){if(role!=='host'||R.game===id)return;
  if(srv&&srv.busy&&srv.busy()&&!confirm('Идёт раунд. Сменить игру? Ставки и фишки со стола вернутся игрокам.'))return;
  if(srv)try{srv.stop(true)}catch(e){console.error(e)}
  srv=id?new REG[id].Server(API):null;R.game=id;if(id)sysChat(`Хост выбрал игру: ${REG[id].name}`);sync()}

/* ---------- гость ---------- */
async function join(){const name=myName();if(!name)return;const cd=el('ol-code').value.trim().toUpperCase();
  if(!/^[A-Z0-9]{6}$/.test(cd)){toast('Код комнаты — 6 символов');shake(el('ol-code'));return}
  lock(true);status(spin+'Подключаемся к комнате '+cd+'…');const my=++SID;role='guest';code=cd;
  const pw=el('ol-jpass').value.trim();let done=false,relayTried=false,notFound=false;
  const fail=t=>{if(my!==SID||done)return;status('⚠️ '+t,'err');lock(false);cleanup()};
  const use=c=>{if(my!==SID||done){try{c.close()}catch(e){}return}done=true;hostConn=c;
    c.on('data',m=>{if(my===SID&&hostConn===c)onData(m)});
    c.on('close',()=>{if(my!==SID||hostConn!==c)return;if(myId)exitRoom('Соединение с хостом потеряно');else{status('⚠️ '+errText({type:'closed'}),'err');lock(false);cleanup()}});
    c.send({t:'hello',name,pass:pw,bal:S.bal})};
  const relay=async()=>{if(relayTried||done||my!==SID)return;relayTried=true;status(spin+'Прямое соединение не получилось — подключаемся через запасной канал…');
    let c=null;try{c=await guestRelay(cd,my)}catch(e){}
    if(c)use(c);else if(!done)fail(notFound?errText({type:'peer-unavailable'}):'Хост не отвечает. Попросите хоста открыть вкладку с комнатой и не сворачивать браузер.')};
  (async()=>{try{await loadPeer();const p=await openPeer();if(my!==SID||done){p.destroy();return}peer=p;
      p.on('error',e=>{if(my!==SID)return;if(e.type==='peer-unavailable')notFound=true;if(!myId)relay();else toast('Сеть: '+errText(e))});
      const c=p.connect(PFX+cd,{reliable:true,serialization:'json'});c.on('open',()=>use(c))}
    catch(e){if(my===SID)relay()}})();
  setTimeout(()=>{if(my===SID&&!done)relay()},5000);
  setTimeout(()=>{if(my===SID&&!myId&&!waiting){status('⚠️ Хост не отвечает. Попросите хоста открыть вкладку с комнатой и не сворачивать браузер.','err');lock(false);cleanup()}},35000)}

/* ---------- клиент (у всех, включая хоста) ---------- */
let hostSeen=0;
function onData(m){if(!m)return;hostSeen=Date.now();switch(m.t){
  case 'wait':waiting=true;status(spin+'Запрос отправлен. Ждём, пока хост вас впустит…');break;
  case 'deny':status('⛔ '+esc(m.why),'err');lock(false);cleanup();break;
  case 'welcome':myId=m.id;code=m.code;enterRoom();addChat({sys:true,text:'Вы вошли в комнату '+code});reportBal(true);break;
  case 'ping':break;
  case 'state':V=m;renderRoom();break;
  case 'ev':if(cur&&cur.ev)cur.ev(m.e);break;
  case 'chat':addChat(m);break;
  case 'wallet':if(m.d){S.bal=Math.round((S.bal+m.d)*100)/100}
    if(m.stat){S.st.wager+=m.stat.bet;S.st.won+=m.stat.pay;logBet(m.stat.game,m.stat.bet,m.stat.pay,m.stat.info)}
    renderBal();save();if(m.d>0&&!m.stat)floatText($('#balbox'),'+'+fmt(m.d));reportBal(true);break;
  case 'kick':exitRoom('Хост исключил вас из комнаты');break;
  case 'closed':exitRoom('Хост закрыл комнату');break}}
function reportBal(force){if(!myId)return;if(!force&&S.bal===lastBal)return;lastBal=S.bal;if(role==='host'){const p=API.player(myId);if(p){p.bal=S.bal;sync()}}else send({t:'bal',v:S.bal})}
setInterval(()=>reportBal(false),2500);
/* сердцебиение: обе стороны пингуют, мёртвые соединения закрываются через 45 с */
setInterval(()=>{const now=Date.now();
  if(role==='host'){R.players.forEach(p=>{if(p.id===myId)return;deliver(p.id,{t:'ping'});if(now-(p.seen||now)>45000){const c=conns.get(p.id);try{c&&c.close()}catch(e){}dropPlayer(p.id)}})}
  else if(role==='guest'&&myId){send({t:'ping'});if(now-hostSeen>45000)exitRoom('Связь с хостом потеряна')}},4000);

function enterRoom(){status('');lock(false);el('ol-connect').classList.add('hide');el('ol-room').classList.remove('hide');el('ol-msgs').innerHTML='';
  el('ol-codev').textContent=code;el('ol-link').value=location.protocol==='file:'?'Ссылка работает только на сайте (GitHub Pages или Wi-Fi)':inviteURL();el('ol-modev').textContent=mode==='pass'||role!=='host'?'':'🔔 вход по одобрению';$('#ol-room').classList.toggle('is-host',role==='host');
  el('ol-leave').textContent=role==='host'?'Закрыть комнату':'Покинуть комнату';
  el('ol-game').innerHTML='<div class="ol-wait">'+spin+(role==='host'?'Выберите игру справа':'Хост выбирает игру…')+'</div>';renderReqs();updNav()}
function renderRoom(){if(!V)return;const r=V.room;
  el('ol-players').innerHTML=r.players.map(p=>`<div class="olp${p.id===myId?' me':''}"><i style="background:${p.col}"></i><b>${esc(p.name)}</b>${p.host?'<span class="olh">хост</span>':''}<span class="olb">${fmt(p.bal)}</span>${role==='host'&&!p.host?`<button class="btn sm" data-kick="${esc(p.id)}" title="Исключить">✕</button>`:''}</div>`).join('');
  el('ol-cnt').textContent=r.players.length+'/'+MAX;
  $$('#ol-games [data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g===r.game));
  if(r.game!==curId){if(cur&&cur.unmount)cur.unmount();cur=null;curId=r.game;const box=el('ol-game');box.innerHTML='';
    if(curId&&REG[curId]){cur=new REG[curId].Client(box,{send:m=>send(Object.assign({},m,{t:'act'})),me:()=>myId,room:()=>V&&V.room,isHost:()=>role==='host',player:id=>V&&V.room.players.find(p=>p.id===id)})}
    else box.innerHTML='<div class="ol-wait">'+spin+(role==='host'?'Выберите игру справа':'Хост выбирает игру…')+'</div>'}
  if(cur&&V.g)cur.render(V.g,r)}
function renderReqs(){const box=el('ol-reqs');if(!box)return;box.innerHTML=[...reqs].map(([id,q])=>`<div class="olreq"><span>🔔 <b>${esc(q.name)}</b> хочет войти</span><button class="btn sm green" data-acc="${esc(id)}">Впустить</button><button class="btn sm" data-rej="${esc(id)}">Отказать</button></div>`).join('')}
function addChat(m){const box=el('ol-msgs');if(!box)return;const d=document.createElement('div');d.className='olm'+(m.sys?' sys':'');
  d.innerHTML=m.sys?esc(m.text):`<b style="color:${m.col}">${esc(m.name)}:</b> ${esc(m.text)}`;box.append(d);while(box.children.length>80)box.firstChild.remove();box.scrollTop=box.scrollHeight;
  if(!m.sys&&curPage!=='online'){updNav(true)}else if(!m.sys)SFX.tick(.25)}
function updNav(unread){const b=$('#nav [data-go="online"]');if(b)b.classList.toggle('ol-live',!!role);if(b&&unread)b.classList.add('ol-unread')}

function exitRoom(msg){if(cur&&cur.onExit){const r=cur.onExit();if(r>0){S.bal+=r;renderBal();save();toast(`Возвращено ${fmt(r)} фишек со стола`)}}
  if(cur&&cur.unmount)cur.unmount();cur=null;curId=null;V=null;cleanup();el('ol-game').innerHTML='';el('ol-players').innerHTML='';
  el('ol-room').classList.add('hide');el('ol-connect').classList.remove('hide');lock(false);status(msg?'ℹ️ '+esc(msg):'');if(msg)toast(msg);updNav()}
function cleanup(){SID++;if(srv)try{srv.stop(false)}catch(e){}srv=null;
  conns.forEach(c=>{try{c.close()}catch(e){}});conns.clear();reqs.clear();rconns.clear();
  const ms=mqs.splice(0);setTimeout(()=>ms.forEach(c=>{try{c.end()}catch(e){}}),400);if(hostConn&&hostConn.relay)try{hostConn.close()}catch(e){}
  const p=peer;peer=null;setTimeout(()=>{try{p&&p.destroy()}catch(e){}},300);hostConn=null;role=null;myId=null;waiting=false;R.players=[];R.game=null}

/* ---------- UI ---------- */
el('ol-name').value=S.olName||('Игрок'+(100+rint(900)));
/* ссылка-приглашение вида …/#join-ABC123 */
function checkJoin(){const jm=location.hash.match(/^#join-([A-Za-z0-9]{6})$/);if(jm){el('ol-code').value=jm[1].toUpperCase();history.replaceState(null,'','#online');$('#ol-connect').classList.add('invited');
  setTimeout(()=>{toast('Вас пригласили в комнату '+jm[1].toUpperCase()+'. Введите имя и нажмите «Подключиться»');el('ol-join').scrollIntoView({block:'center'})},600);if(typeof go==='function'&&curPage!=='online')setTimeout(()=>go('online'),0)}}
checkJoin();window.addEventListener('hashchange',checkJoin);
$('#ol-mode').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;$$('#ol-mode button').forEach(x=>x.classList.toggle('on',x===b));el('ol-pass').classList.toggle('hide',b.dataset.m!=='pass');el('ol-mode-note').textContent=b.dataset.m==='pass'?'Войти смогут только те, кто знает код и пароль.':'Каждый запрос на вход вы одобряете вручную.';SFX.click()};
el('ol-create').onclick=create;el('ol-join').onclick=join;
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
