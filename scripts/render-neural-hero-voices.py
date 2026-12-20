"""Render the 26 original Astra lines locally; see docs/voice-production.md."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
import tempfile
import wave

import numpy as np
import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.phonemize_espeak import EspeakPhonemizer

REPO = Path(__file__).resolve().parents[1]
# Voice, delivery speed, small pitch adjustment (semitones). Voice and phrasing
# supply most of the contrast; process with preserved formants for subtle color.
CAST = {
    'kai': ('cadu', 1.05, 0),
    'luna': ('pf_dora', .97, -.5),
    'torn': ('jeff', .92, -1),
    'zephyr': ('pm_alex', 1.09, .5),
    'pyra': ('pf_dora', 1.09, .6),
    'bolt': ('faber', 1.09, .2),
    'mira': ('pf_dora', 1.02, 0),
    'rook': ('pm_santa', .95, -1),
    'nova': ('pf_dora', 1.12, 1.4),
    'drax': ('pf_dora', .94, -1.2),
    'verdant_guardian': ('pm_santa', .88, -1.7),
    'crystal_titan': ('jeff', .92, -1.55),
    'frost_wyrm': ('pf_dora', .88, -.75),
    'magma_lord': ('faber', .91, -1.1),
    'storm_sovereign': ('cadu', .97, -.8),
    'void_archon': ('pm_alex', .88, -1.25),
}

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

def read_wav(path):
    with wave.open(str(path), 'rb') as f:
        assert f.getnchannels() == 1 and f.getsampwidth() == 2
        return np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype(np.float32) / 32768., f.getframerate()

class KokoroLocal:
    def __init__(self, model_dir):
        cfg = onnxruntime.SessionOptions()
        cfg.intra_op_num_threads = 2
        cfg.inter_op_num_threads = 1
        cfg.enable_cpu_mem_arena = False
        self.net = onnxruntime.InferenceSession(str(model_dir/'model_quantized.onnx'), sess_options=cfg,
                                               providers=['CPUExecutionProvider'])
        self.vocab = json.loads((model_dir/'tokenizer.json').read_text())['model']['vocab']
        self.voices = {k: np.fromfile(model_dir/f'{k}.bin', dtype='<f4').reshape(-1, 1, 256)
                       for k in ('pf_dora', 'pm_alex', 'pm_santa')}
        self.phonemes = EspeakPhonemizer()
        self.token_key = 'input_ids' if any(i.name=='input_ids' for i in self.net.get_inputs()) else 'tokens'
        self.speed_type = np.int32 if any(i.name=='speed' and i.type=='tensor(int32)' for i in self.net.get_inputs()) else np.float32

    def synthesize(self, text, name, speed):
        # Host phoneme library produces pronunciation only; Kokoro synthesizes the sound.
        phones = ' '.join(''.join(p) for p in self.phonemes.phonemize('pt-br', text))
        phones = phones.replace('g', 'ɡ').replace('ʲ', 'j')
        ids = [self.vocab[p] for p in phones if p in self.vocab]
        assert ids and len(ids) < len(self.voices[name])
        data = self.net.run(None, {
            self.token_key: np.array([[0, *ids, 0]], dtype=np.int64),
            'style': self.voices[name][len(ids)-1],
            'speed': np.array([speed], dtype=self.speed_type),
        })[0].flatten()
        assert np.isfinite(data).all()
        return data, 24000

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--piper-models', type=Path, required=True)
    parser.add_argument('--kokoro-models', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=REPO/'public/audio/voices')
    args=parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    ko=KokoroLocal(args.kokoro_models)
    pv={}
    manifest={}
    with tempfile.TemporaryDirectory() as directory:
        interim=Path(directory)
        wav=interim/'in.wav'
        mixed=interim/'processed.wav'
        for cue, speaker, text in lines():
            name, speed, semitones=CAST[speaker]
            if name in ko.voices:
                samples,sr=ko.synthesize(text,name,speed)
            else:
                if name not in pv:
                    pv[name]=PiperVoice.load(args.piper_models/f'pt_BR-{name}-medium.onnx')
                with wave.open(str(wav),'wb') as w:
                    pv[name].synthesize_wav(text,w,SynthesisConfig(length_scale=1/speed, noise_scale=.51,
                                                                   noise_w_scale=.39, sentence_silence=.13))
                samples,sr=read_wav(wav)
            assert len(samples) > sr//4
            energetic=np.flatnonzero(np.abs(samples)>.013)
            lo, hi=max(0,energetic[0]-int(.055*sr)), min(len(samples),energetic[-1]+int(.09*sr))
            samples=samples[lo:hi].copy()
            # Keep all shot entrance cues inside the existing dialogue overlay window.
            rate=max(1,float(len(samples))/sr/3.85)
            attack=min(len(samples)//3,int(.014*sr))
            samples[:attack] *= np.linspace(0,1,attack)
            samples[-attack:] *= np.linspace(1,0,attack)
            write_wav(wav,samples,sr)
            eq='highpass=f=55,lowpass=f=10500'
            if abs(semitones)>1e-4 or rate>1:
                eq+=f',rubberband=pitch={2**(semitones/12):.5f}:tempo={rate:.5f}:formant=preserved:pitchq=quality'
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-af',eq,'-ar','44100',str(mixed)],check=True)
            samples,sr=read_wav(mixed)
            peak=np.max(np.abs(samples))
            active=samples[np.abs(samples)>.008]
            rms=np.sqrt(np.mean(active**2))
            gain=min(10**(-4/20)/peak,10**(-19/20)/rms)
            samples*=gain
            samples=np.pad(samples,(int(.045*sr),int(.075*sr)))
            write_wav(wav,samples,sr)
            path=args.out/f'{cue}.mp3'
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','64k',str(path)],check=True)
            raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-f','f32le','-'])
            decoded=np.frombuffer(raw,dtype='<f4')
            peak_db=20*math.log10(np.max(np.abs(decoded)))
            assert .5 < len(decoded)/sr < 4.5 and peak_db < -1.5
            manifest[cue]={'text':text,'voice':name,'duration':round(len(decoded)/sr,3),
                           'peak_dbfs':round(peak_db,1),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
            print(cue,manifest[cue]['duration'],peak_db,flush=True)
    (args.out.parent/'render-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    main()
