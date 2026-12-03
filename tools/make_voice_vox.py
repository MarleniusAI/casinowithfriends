"""Озвучка дилеров локальной нейросетью VoxCPM2 (без интернета).
Запуск:  python tools/make_voice_vox.py            — все фразы (на процессоре долго, можно прерывать и запускать снова)
         python tools/make_voice_vox.py --ref      — только заново создать голоса-образцы
Сначала по текстовому описанию «придумывается» голос каждого дилера (voice/vox/ref_f.wav, ref_m.wav),
затем каждая фраза озвучивается этим голосом (клонирование по образцу), чтобы голос не «плыл».
Результат: voice/vox/f/*.mp3, voice/vox/m/*.mp3 и js/voice-clips.js."""
import hashlib, json, os, re, subprocess, sys, tempfile, time
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'voice', 'vox')
# список фраз берём из make_voice.py, чтобы не дублировать
src = open(os.path.join(ROOT, 'tools', 'make_voice.py'), encoding='utf-8').read()
ns = {}
exec(src[src.index('RED ='):src.index('def key')], ns)
PHRASES = ns['PHRASES']

DESIGN = {
    'f': '(Молодая женщина, крупье в дорогом казино, тёплый уверенный бархатный голос, спокойный темп, лёгкая улыбка в голосе)',
    'm': '(Мужчина средних лет, дилер в дорогом казино, низкий бархатный уверенный голос, спокойный размеренный темп)',
}
REF_TEXT = 'Добрый вечер и добро пожаловать в наше казино. Делайте ваши ставки, удача сегодня на вашей стороне.'

def key(t):
    return re.sub(r'[\s.!?…]+$', '', t.strip()).lower()

def to_mp3(wav, sr, path):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        name = tmp.name
    sf.write(name, wav, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', name, '-af',
                    'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
                    '-ac', '1', '-ar', '24000', '-b:a', '64k', path], check=True)
    os.remove(name)

def main():
    from voxcpm import VoxCPM
    t0 = time.time()
    model = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False)
    sr = model.tts_model.sample_rate
    print('модель загружена за', round(time.time() - t0), 'с', flush=True)
    os.makedirs(OUT, exist_ok=True)
    refs = {}
    for v, d in DESIGN.items():
        p = os.path.join(OUT, f'ref_{v}.wav')
        if '--ref' in sys.argv or not os.path.exists(p):
            wav = model.generate(text=d + REF_TEXT, cfg_value=2.0, inference_timesteps=10)
            sf.write(p, wav, sr)
            print('образец голоса', v, 'готов', flush=True)
        refs[v] = p
    if '--ref' in sys.argv:
        return
    clips = {'f': {}, 'm': {}}
    todo = []
    for v, lst in PHRASES.items():
        os.makedirs(os.path.join(OUT, v), exist_ok=True)
        for t in dict.fromkeys(lst):
            name = hashlib.md5(t.encode()).hexdigest()[:10] + '.mp3'
            path = os.path.join(OUT, v, name)
            clips[v][key(t)] = f'voice/vox/{v}/{name}'
            if not os.path.exists(path):
                todo.append((v, t, path))
    print('осталось озвучить:', len(todo), flush=True)
    for i, (v, t, path) in enumerate(todo, 1):
        s = time.time()
        wav = model.generate(text=t, prompt_wav_path=refs[v], prompt_text=REF_TEXT, reference_wav_path=refs[v],
                             cfg_value=2.0, inference_timesteps=10)
        to_mp3(wav, sr, path)
        print(f'[{i}/{len(todo)}] {v} {t} — {time.time() - s:.1f} с', flush=True)
    # словарь фраз пишем, только когда озвучено всё — до этого игра пользуется старыми записями
    with open(os.path.join(ROOT, 'js', 'voice-clips.js'), 'w', encoding='utf-8') as f:
        f.write('/* создано tools/make_voice_vox.py (VoxCPM2) */\nconst VOICE_CLIPS=' + json.dumps(clips, ensure_ascii=False) + ';\n')
    print('готово:', {v: len(c) for v, c in clips.items()})

main()
