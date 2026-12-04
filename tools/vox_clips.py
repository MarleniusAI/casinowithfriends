"""Собирает js/voice-clips.js: для каждой фразы берёт запись VoxCPM (voice/vox/...),
если она есть и не попала в список брака; иначе оставляет прежнюю запись edge-tts (voice/f, voice/m).
Запуск: python tools/vox_clips.py [файл_с_браком.txt]"""
import hashlib, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'tools', 'make_voice.py'), encoding='utf-8').read()
ns = {}; exec(src[src.index('RED ='):src.index('def key')], ns)
key = lambda t: re.sub(r'[\s.!?…]+$', '', t.strip()).lower()
old = json.loads(re.search(r'VOICE_CLIPS=(\{.*\});', open(os.path.join(ROOT, 'js', 'voice-clips.js'), encoding='utf-8').read(), re.S).group(1))
bad = open(sys.argv[1], encoding='utf-8').read().splitlines() if len(sys.argv) > 1 else []
clips, n = {'f': {}, 'm': {}}, {'vox': 0, 'old': 0}
for v, lst in ns['PHRASES'].items():
    for t in dict.fromkeys(lst):
        rel = f'voice/vox/{v}/' + hashlib.md5(t.encode()).hexdigest()[:10] + '.mp3'
        ok = os.path.exists(os.path.join(ROOT, rel)) and not any(b.startswith(f'{v} {t} ') for b in bad)
        if ok: clips[v][key(t)] = rel; n['vox'] += 1
        elif key(t) in old.get(v, {}): clips[v][key(t)] = old[v][key(t)]; n['old'] += 1
with open(os.path.join(ROOT, 'js', 'voice-clips.js'), 'w', encoding='utf-8') as f:
    f.write('/* создано tools/vox_clips.py: новые голоса VoxCPM, недостающие — прежние edge-tts */\nconst VOICE_CLIPS=' + json.dumps(clips, ensure_ascii=False) + ';\n')
print(n)
