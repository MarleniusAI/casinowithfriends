"""Генерирует озвучку дилеров нейроголосами Microsoft (edge-tts).
Запуск:  python tools/make_voice.py
Создаёт voice/f/*.mp3, voice/m/*.mp3 и js/voice-clips.js (словарь фраза -> файл).
Фраза ищется по тексту без конечных знаков препинания, поэтому
в игре VOICE.speak режет реплику на предложения и проигрывает их подряд."""
import asyncio, hashlib, json, os, re, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES = {'f': ('ru-RU-SvetlanaNeural', '+4%', '+0Hz'), 'm': ('ru-RU-DmitryNeural', '+2%', '-2Hz')}
RED = {1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}
HANDS = ['Старшая карта','Пара','Две пары','Сет','Стрит','Флеш','Фулл-хаус','Каре','Стрит-флеш','Роял-флеш']
BOTS = ['Борис','Алиса','Виктор','Мила','Гриша','Олег','Зоя','Тимур']

common = ['Добро пожаловать!', 'Делайте ставки.', 'Делайте ваши ставки.', 'Поздравляю!', 'Ставки сделаны.', 'Ставок больше нет!']
female = common + ['Добро пожаловать за общий стол!', 'Зеро!', 'Крутим колесо удачи!', 'Попробуем ещё?', 'Игрок берёт карту.', 'Банкир берёт карту.']
female += [f"{n}, {'красное' if n in RED else 'чёрное'}, {'нечётное' if n % 2 else 'чётное'}." for n in range(1, 37)]
female += [f'Игрок выигрывает, {p} против {b}.' for p in range(10) for b in range(10) if p > b]
female += [f'Банкир выигрывает, {b} против {p}.' for p in range(10) for b in range(10) if b > p]
female += [f'Ничья! У обоих по {p}.' for p in range(10)]
female += [f'Выпало {k}!' for k in ['1', '2', '5', '10', '20', 'Джокер', 'Звезда']]
male = common + ['У меня туз.', 'Страховку?', 'У меня блэкджек.', 'Блэкджек!', 'Платим три к двум.', 'Перебор у дилера.',
    'Поздравляю, вы выиграли!', 'Дилер выигрывает.', 'Удачи в следующей раздаче.', 'При своих.', 'Ещё карту?',
    'Ставки приняты.', 'Раздаю карты.', 'У дилера блэкджек.', 'Новый башмак.', 'Перетасовка!', 'У дилера перебор!',
    'Олл-ин!', 'Открываем карты.', 'У вас закончились фишки.', 'Докупитесь?', 'Добрый вечер!', 'Присаживайтесь за стол.',
    'Свободные места ждут вас.', 'Вы забираете банк.', 'Новая раздача!', 'Флоп.', 'Тёрн.', 'Ривер.', 'Вскрываемся!',
    'Запускаем лототрон!', 'Есть совпадение!', 'Тираж окончен.']
male += [f'У дилера {d}.' for d in range(17, 22)]
male += [f'Блайнды {a} и {b}.' for a, b in [(10, 20), (50, 100), (250, 500)]]
male += [f'{n} забирает банк.' for n in BOTS]
male += [f'Победная комбинация: {h.lower()}.' for h in HANDS]
male += [f'Шар номер {n}.' for n in range(1, 46)]
male += [f'Угадано {m} из шести.' for m in range(7)]
PHRASES = {'f': female, 'm': male}

def key(t):
    return re.sub(r'[\s.!?…]+$', '', t.strip()).lower()

async def one(sem, v, text, out):
    voice, rate, pitch = VOICES[v]
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out)
                return
            except Exception as e:
                if attempt == 3:
                    print('FAIL', text, e, file=sys.stderr)
                await asyncio.sleep(1 + attempt)

async def main():
    sem = asyncio.Semaphore(6)
    clips, jobs = {'f': {}, 'm': {}}, []
    for v, lst in PHRASES.items():
        os.makedirs(os.path.join(ROOT, 'voice', v), exist_ok=True)
        for t in dict.fromkeys(lst):
            name = hashlib.md5(t.encode()).hexdigest()[:10] + '.mp3'
            path = os.path.join(ROOT, 'voice', v, name)
            clips[v][key(t)] = f'voice/{v}/{name}'
            if not os.path.exists(path) or os.path.getsize(path) == 0:
                jobs.append(one(sem, v, t, path))
    print('to generate:', len(jobs))
    await asyncio.gather(*jobs)
    with open(os.path.join(ROOT, 'js', 'voice-clips.js'), 'w', encoding='utf-8') as f:
        f.write('/* создано tools/make_voice.py */\nconst VOICE_CLIPS=' + json.dumps(clips, ensure_ascii=False) + ';\n')
    print('clips:', {v: len(c) for v, c in clips.items()})

asyncio.run(main())
