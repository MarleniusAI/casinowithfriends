/* =========================================================
   ДИЛЕРЫ: SVG-персонажи. Дышат, моргают, говорят (облачко +
   голос через синтез речи браузера), делают жесты при раздаче.
   ========================================================= */
const VOICE=(()=>{
  /* 1) заранее записанные нейроголоса (voice/*.mp3, словарь VOICE_CLIPS);
     2) если фразы нет — самый живой голос браузера (Natural/Online/Google). */
  let voices=[],tok=0;const ok='speechSynthesis' in window,au=new Audio();au.preload='auto';
  function load(){try{voices=speechSynthesis.getVoices()}catch(e){}}
  if(ok){load();speechSynthesis.onvoiceschanged=load}
  function pick(fem){const ru=voices.filter(v=>/^ru/i.test(v.lang));if(!ru.length)return null;
    const sc=v=>(/natural|neural|online/i.test(v.name)?20:0)+(/google/i.test(v.name)?10:0)+((fem?/svetlana|dariya|milena|irina|anna|alena|ekaterina|female|жен/i:/dmitr|pavel|yuri|maxim|male|муж/i).test(v.name)?4:0);
    return ru.slice().sort((x,y)=>sc(y)-sc(x))[0]}
  const key=t=>t.trim().replace(/[s.!?…]+$/,'').toLowerCase();
  const split=t=>t.split(/(?<=[.!?…])s+/).filter(s=>s.trim());
  function tts(t,fem){return new Promise(res=>{if(!ok)return res();let done=false;const fin=()=>{if(!done){done=true;res()}};
    try{const u=new SpeechSynthesisUtterance(t);u.lang='ru-RU';const v=pick(fem);if(v)u.voice=v;u.rate=1;u.pitch=fem?1.05:.92;u.onend=u.onerror=fin;speechSynthesis.speak(u)}catch(e){fin()}setTimeout(fin,t.length*110+1500)})}
  function clip(src){return new Promise(res=>{let done=false;const fin=()=>{if(!done){done=true;res()}};au.onended=au.onerror=fin;au.src=src;au.volume=.95;au.play().catch(fin);setTimeout(fin,8000)})}
  async function speak(t,fem,parts){if(!S.sound||!S.voice)return;stop();const my=tok,map=(window.VOICE_CLIPS||{})[fem?'f':'m']||{};
    for(const s of parts||split(t)){if(my!==tok)return;const f=map[key(s)];if(f)await clip(f);else await tts(s,fem)}}
  function stop(){tok++;try{au.pause()}catch(e){}if(ok)try{speechSynthesis.cancel()}catch(e){}}
  /* телефоны: звук разрешается только после касания — «разблокируем» плеер первым тапом */
  const unlock=()=>{au.muted=true;au.src=Object.values((window.VOICE_CLIPS||{}).f||{})[0]||'';
    au.play().then(()=>{au.pause();au.muted=false}).catch(()=>{au.muted=false});if(ok)try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}
    document.removeEventListener('pointerdown',unlock);document.removeEventListener('touchend',unlock)};
  document.addEventListener('pointerdown',unlock);document.addEventListener('touchend',unlock);
  return{speak,stop}
})();

const DEALERS={
  roulette:{name:'Анна',female:true,skin:'#f1c7a5',hair:'#3a2418',style:'long',vest:'#7a1020',tie:'#f5c542'},
  blackjack:{name:'Марк',skin:'#e0ac85',hair:'#5a3a20',style:'short',vest:'#1d1d26'},
  baccarat:{name:'Софья',female:true,skin:'#f6d3b8',hair:'#e0b55a',style:'bun',vest:'#4a0e2a',tie:'#f5c542'},
  holdem:{name:'Виталий',skin:'#d9a07a',hair:'#1a1a1a',style:'slick',vest:'#0d4a2a',mustache:true},
  wheel:{name:'Кристина',female:true,skin:'#f3cfb0',hair:'#b5401a',style:'bun',vest:'#5a1a8a',tie:'#f5c542'},
  lotto:{name:'Пётр',skin:'#ecbf9a',hair:'#9a9a9a',style:'short',vest:'#1a2a5a',glasses:true,tie:'#2f74e0'}};

function dealerSVG(o){
  const sk=o.skin,skD=shade(sk,-.18),hr=o.hair,hrD=shade(hr,-.3),lip=o.female?'#c0405a':'#8a4a3a';
  const back=o.style==='long'?`<path d="M44 64 Q38 14 80 12 Q122 14 116 64 L122 124 Q80 136 38 124 Z" fill="${hr}"/>`:o.style==='bun'?`<circle cx="80" cy="17" r="16" fill="${hr}"/>`:'';
  const front={
    short:`<path d="M50 58 Q46 20 80 18 Q114 20 110 58 Q106 40 94 36 Q80 44 66 36 Q54 42 50 58Z" fill="${hr}"/>`,
    slick:`<path d="M50 56 Q48 18 82 18 Q114 20 110 54 Q102 30 80 30 Q62 30 50 56Z" fill="${hr}"/><path d="M60 26 Q80 20 100 28" stroke="${shade(hr,.3)}" stroke-width="2" fill="none" opacity=".6"/>`,
    long:`<path d="M50 60 Q50 20 80 20 Q110 20 110 60 Q102 36 86 34 Q70 46 50 60Z" fill="${hr}"/>`,
    bun:`<path d="M50 56 Q50 26 80 26 Q110 26 110 56 Q100 36 80 36 Q60 36 50 56Z" fill="${hr}"/>`}[o.style];
  return `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">${back}
  <path d="M12 160 Q16 114 56 106 L104 106 Q144 114 148 160Z" fill="${o.vest}"/>
  <path d="M60 106 L80 148 L100 106Z" fill="#f4f4f4"/>
  <path d="M56 106 L72 140 L60 160 L44 160 Q46 120 56 106Z" fill="${shade(o.vest,-.35)}"/><path d="M104 106 L88 140 L100 160 L116 160 Q114 120 104 106Z" fill="${shade(o.vest,-.35)}"/>
  <path d="M70 86 L70 106 Q80 113 90 106 L90 86Z" fill="${skD}"/>
  <path d="M69 110 L80 115 L91 110 L91 121 L80 116 L69 121Z" fill="${o.tie||'#b01020'}"/><circle cx="80" cy="115.5" r="2.6" fill="${shade(o.tie||'#b01020',-.3)}"/>
  <ellipse cx="51" cy="64" rx="5" ry="8" fill="${skD}"/><ellipse cx="109" cy="64" rx="5" ry="8" fill="${skD}"/>
  <ellipse cx="80" cy="62" rx="29" ry="33" fill="${sk}"/>${front}
  <path d="M62 53 Q69 49 76 53" stroke="${hrD}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M84 53 Q91 49 98 53" stroke="${hrD}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <g class="eyes"><ellipse cx="69" cy="62" rx="3.3" ry="3.9" fill="#24160c"/><ellipse cx="91" cy="62" rx="3.3" ry="3.9" fill="#24160c"/><circle cx="70.3" cy="60.6" r="1.1" fill="#fff"/><circle cx="92.3" cy="60.6" r="1.1" fill="#fff"/></g>
  ${o.female?'<path d="M65.5 58.5 l-3 -2.5 M94.5 58.5 l3 -2.5" stroke="#1a1010" stroke-width="1.6" stroke-linecap="round"/><circle cx="62" cy="74" r="5" fill="#ff7a7a" opacity=".25"/><circle cx="98" cy="74" r="5" fill="#ff7a7a" opacity=".25"/>':''}
  ${o.glasses?'<g stroke="#222" stroke-width="2" fill="rgba(200,230,255,.18)"><circle cx="69" cy="62" r="8.5"/><circle cx="91" cy="62" r="8.5"/><path d="M77.5 61 L82.5 61" fill="none"/></g>':''}
  <path d="M80 64 Q77 74 82 75" stroke="${shade(sk,-.3)}" stroke-width="2" fill="none" stroke-linecap="round"/>
  ${o.mustache?`<path d="M68 79 Q80 72 92 79 Q86 82 80 79 Q74 82 68 79Z" fill="${hr}"/>`:''}
  <g class="mouth"><path class="m-closed" d="M72 84 Q80 89 88 84" stroke="${lip}" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse class="m-open" cx="80" cy="85" rx="6" ry="4.2" fill="#5a1818"/></g>
  <rect x="98" y="128" width="36" height="13" rx="3" fill="#f5c542"/><text x="116" y="137.5" font-size="8" text-anchor="middle" font-weight="800" fill="#3a2a00" font-family="Segoe UI,sans-serif">${o.name}</text></svg>`}

class Dealer{
  constructor(el,o){this.o=o;this.el=el;el.classList.add('dealer');
    el.innerHTML=`<div class="dcol"><div class="dav"><div class="dbody">${dealerSVG(o)}</div></div></div><div class="dbub"></div>`;
    this.av=$('.dav',el);this.bub=$('.dbub',el)}
  visible(){return this.el.offsetParent!==null}
  say(t,{voice=true,hold=0,parts=null}={}){clearTimeout(this.t1);clearTimeout(this.t2);this.bub.textContent=t;restartAnim(this.bub,'on');this.el.classList.add('talk');
    const d=clamp(t.length*65,700,3200);this.t1=setTimeout(()=>this.el.classList.remove('talk'),d);this.t2=setTimeout(()=>this.bub.classList.remove('on'),hold||d+2400);
    if(voice&&this.visible())VOICE.speak(t,this.o.female,parts)}
  act(k){this.av.className='dav';void this.av.offsetWidth;this.av.classList.add('d-'+k)}
}

/* голос дилеров вкл/выкл */
function updVoice(){const b=$('#voice-btn');b.textContent=S.voice?'🗣️':'🤐';b.title=S.voice?'Голос дилеров: включён':'Голос дилеров: выключен'}
$('#voice-btn').onclick=()=>{S.voice=!S.voice;save();updVoice();if(!S.voice)VOICE.stop();toast(S.voice?'Голос дилеров включён':'Голос дилеров выключен')};
document.addEventListener('click',e=>{if(e.target.closest('[data-go]'))VOICE.stop()});
updVoice();
