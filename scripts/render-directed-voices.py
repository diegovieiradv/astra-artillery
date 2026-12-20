"""Directed PT-BR fantasy performances: Kokoro embeddings + individual phrasing, no pitch DSP."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np
import onnxruntime
from piper_tts.phonemize_espeak import EspeakPhonemizer
from render_neural_common import lines, write_wav

# Native Portuguese voice anchor and secondary style, blend weight, pace, boundary ms.
# The phonemes, stress and vowels are generated with pt-br, never a foreign phonemizer.
CAST = {
    'kai': ('pm_alex', 'am_puck', .31, 1.035, 100),
    'luna': ('pf_dora', 'bf_lily', .32, .960, 155),
    'torn': ('pm_santa', 'bm_george', .41, .910, 150),
    'zephyr': ('pm_alex', 'im_nicola', .34, 1.070, 95),
    'pyra': ('pf_dora', 'af_heart', .43, 1.060, 140),
    'bolt': ('pm_alex', 'am_fenrir', .52, 1.125, 90),
    'mira': ('pf_dora', 'if_sara', .47, .990, 130),
    'rook': ('pm_santa', 'bm_daniel', .41, .945, 175),
    'nova': ('pf_dora', 'af_sky', .52, 1.090, 140),
    'drax': ('pf_dora', 'bf_emma', .49, .925, 175),
    'verdant_guardian': ('pm_santa', 'am_michael', .47, .910, 180),
    'crystal_titan': ('pm_santa', 'am_onyx', .48, .910, 185),
    'frost_wyrm': ('pf_dora', 'ff_siwis', .45, .885, 180),
    'magma_lord': ('pm_alex', 'am_eric', .53, .975, 150),
    'storm_sovereign': ('pm_alex', 'bm_lewis', .47, 1.000, 160),
    'void_archon': ('pm_santa', 'am_echo', .49, .895, 190),
}
# A few original phrases receive a different cadence on the answering half.
SECOND = {'luna': 1.025, 'pyra': 1.010, 'rook': .975, 'nova': .920,
          'crystal_titan': 1.000, 'storm_sovereign': .960}
RATE = 24000

class Actor:
    def __init__(self, model, voices, vocabulary):
        cfg = onnxruntime.SessionOptions()
        cfg.enable_cpu_mem_arena = False
        cfg.intra_op_num_threads = 2
        cfg.inter_op_num_threads = 1
        self.net = onnxruntime.InferenceSession(str(model), sess_options=cfg,
                                               providers=['CPUExecutionProvider'])
        self.voices = np.load(voices)
        self.vocab = json.loads(vocabulary.read_text())['model']['vocab']
        inputs = {v.name: v.type for v in self.net.get_inputs()}
        self.token_key = 'input_ids' if 'input_ids' in inputs else 'tokens'
        self.speed_type = np.int32 if inputs['speed'] == 'tensor(int32)' else np.float32
        self.phonemes = EspeakPhonemizer()

    def line(self, words, character, rival=False):
        base, layered, mix, pace, pause = CAST[character]
        segments = re.split(r'(?<=[.!?])\s+', words) if character in SECOND and not rival else [words]
        batch = []
        for index, part in enumerate(segments):
            ipa = ' '.join(''.join(p) for p in self.phonemes.phonemize('pt-br', part))
            ipa = ipa.replace('g', 'ɡ').replace('ʲ', 'j')
            tokens = [self.vocab[p] for p in ipa if p in self.vocab]
            pos = len(tokens) - 1
            assert 0 <= pos < min(len(self.voices[base]), len(self.voices[layered]))
            style = self.voices[base][pos] * (1 - mix) + self.voices[layered][pos] * mix
            speed = SECOND.get(character, pace) if index else pace * (1.018 if rival else 1)
            audio = self.net.run(None, {
                self.token_key: np.array([[0, *tokens, 0]], dtype=np.int64),
                'style': style.astype(np.float32),
                'speed': np.array([speed], dtype=self.speed_type),
            })[0].flatten()
            assert np.isfinite(audio).all()
            audible = np.flatnonzero(np.abs(audio) > .007)
            if not len(audible):
                raise ValueError(f'{character} produced silence')
            clip = audio[max(0, audible[0] - int(.052*RATE)):audible[-1]+int(.065*RATE)].copy()
            # Very short ends keep consonants and model-produced breaths intact.
            n = min(clip.size//5, int(.013*RATE))
            clip[:n] *= np.linspace(0, 1, n)
            clip[-n:] *= np.linspace(1, 0, n)
            if batch:
                batch.append(np.zeros(round(pause*RATE/1000),dtype=np.float32))
            batch.append(clip)
        speech = np.concatenate(batch)
        # Measure before adding head/tail padding; do not compress the acting.
        active = speech[np.abs(speech)>.008]
        rms = np.sqrt(np.mean(active**2))
        gain = min(10**(-4.3/20)/np.max(np.abs(speech)),10**(-19.2/20)/rms)
        return np.pad(speech*gain,(int(.035*RATE),int(.085*RATE)))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--model',type=Path,required=True); parser.add_argument('--styles',type=Path,required=True)
    parser.add_argument('--vocab',type=Path,required=True); parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--only',nargs='*')
    a=parser.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    actor=Actor(a.model,a.styles,a.vocab)
    stats={}
    with tempfile.TemporaryDirectory() as temp:
        for cue, character, text in lines():
            if a.only and cue not in a.only: continue
            if not text.strip():
                raise ValueError(cue)
            wav=Path(temp)/'speak.wav'
            audio=actor.line(text,character,cue.endswith('-rival'))
            write_wav(wav,audio,RATE)
            path=a.out/f'{cue}.mp3'
            tempo=max(1,len(audio)/RATE/4.05)
            chain='highpass=f=48,lowpass=f=10800'
            if tempo > 1: chain+=f',atempo={tempo:.5f}'
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-af',chain,'-ar','44100',
                            '-c:a','libmp3lame','-b:a','64k',str(path)],check=True)
            raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-f','f32le','-'])
            y=np.frombuffer(raw,dtype='<f4')
            peak=20*math.log10(np.max(np.abs(y))); duration=len(y)/44100
            assert .45 < duration < 4.5 and peak < -1.5,(cue,duration,peak)
            stats[cue]={'text':text,'actor':character,'profile':CAST[character],
                        'duration':round(duration,3),'peak_dbfs':round(peak,1),
                        'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
            print(cue,round(duration,3),round(peak,1),flush=True)
    name='render-preview-manifest.json' if a.only else 'render-manifest.json'
    (a.out.parent/name).write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n')

if __name__=='__main__':
    main()
