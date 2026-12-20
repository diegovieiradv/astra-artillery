from pathlib import Path
import json
import wave
import numpy as np

REPO = Path(__file__).resolve().parents[1]

def lines():
    base = REPO / 'src/game/presentation'
    heroes = json.loads((base / 'intros.json').read_text(encoding='utf-8'))
    bosses = json.loads((base / 'bossIntros.json').read_text(encoding='utf-8'))
    return [
        *((name, name, voice['line']) for name, voice in heroes.items()),
        *((name + '-rival', name, voice['rivalLine']) for name, voice in heroes.items()),
        *((name, name, voice['line']) for name, voice in bosses.items()),
    ]

def write_wav(path, samples, sr):
    with wave.open(str(path), 'wb') as f:
        f.setparams((1, 2, sr, 0, 'NONE', 'not compressed'))
        f.writeframes(np.asarray(samples.clip(-1, 1) * 32767, dtype='<i2').tobytes())
