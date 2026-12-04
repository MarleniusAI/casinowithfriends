/* =========================================================
   РЕЖИМ ВЛАДЕЛЬЦА: наберите CASMAR (на клавиатуре в любом месте или в любом поле ввода).
   Повторный ввод выключает. Игры сообщают заранее известный исход через peek(game, text),
   и он показывается в маленьком окошке «🔮» внизу экрана — только владельцу.
   ========================================================= */
(()=>{
const CODE='CASMAR',RU='СФЫЬФК';let buf='';
const box=document.createElement('div');box.id='owner-peek';box.className='hide';
box.innerHTML='<b>🔮 Будущее</b><div id="owner-peek-t">Ждём ставку…</div>';
document.addEventListener('DOMContentLoaded',()=>document.body.append(box));
const cur={};
function draw(){const g=(location.hash||'#').slice(1);const t=cur[g];
  box.classList.toggle('hide',!S.owner);$('#owner-peek-t',box).innerHTML=t||'Ждём ставку…'}
/* исход для игры game (id страницы, как в адресе #roulette); text — короткий HTML */
window.peek=function(game,text){cur[game]=text;if(S.owner)draw()};
window.peekClear=function(game){delete cur[game];if(S.owner)draw()};
window.isOwner=()=>!!S.owner;
function toggle(){S.owner=!S.owner;save();draw();toast(S.owner?'🔮 Режим владельца включён':'Режим владельца выключен')}
let lock=0;
/* по физическим клавишам — работает и на русской раскладке */
document.addEventListener('keydown',e=>{const k=/^Key[A-Z]$/.test(e.code)?e.code.slice(3):'';if(!k)return;buf=(buf+k).slice(-CODE.length);
  if(buf===CODE){buf='';lock=Date.now();toggle()}});
/* в полях ввода код стираем; на телефоне клавиатурных событий может не быть — тогда переключаем здесь */
document.addEventListener('input',e=>{const el=e.target;if(typeof el.value!=='string')return;const v=el.value.toUpperCase();if(!v.endsWith(CODE)&&!v.endsWith(RU))return;
  el.value=el.value.slice(0,-CODE.length);if(Date.now()-lock>300)toggle()},true);
addEventListener('hashchange',draw);
document.addEventListener('DOMContentLoaded',draw);
})();
