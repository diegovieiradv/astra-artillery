#!/usr/bin/env python3
"""Original, deterministic Astra instrumentals. Python + NumPy + FFmpeg only."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import math
import re
import subprocess
import wave
import io

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public/audio/music'
RATE = 24000
# Tempo, root (MIDI), mode, 16 half-bar roots, and additive voice timbre.
MAJOR = (0, 2, 4, 5, 7, 9, 11)
LYDIAN = (0, 2, 4, 6, 7, 9, 11)
MINOR = (0, 2, 3, 5, 7, 8, 10)
DORIAN = (0, 2, 3, 5, 7, 9, 10)
HARMONIC = (0, 2, 3, 5, 7, 8, 11)
REGIONS = {
    'menu':           (110, 60, MAJOR,    (0, 4, 5, 2, 3, 0, 1, 4), (.23, .12, .018)),
    'green_valley':   (124, 62, MAJOR,    (0, 3, 1, 4, 0, 5, 3, 4), (.29, .15, .025)),
    'crystal_desert': (128, 57, HARMONIC, (0, 2, 5, 4, 0, 3, 1, 4), (.39, .12, .027)),
    'frozen_peaks':   (119, 65, LYDIAN,   (0, 2, 1, 4, 0, 5, 2, 4), (.11, .09, .058)),
    'ember_lands':    (133, 64, MINOR,    (0, 5, 3, 4, 0, 2, 6, 4), (.33, .19, .033)),
    'sky_kingdom':    (123, 60, MAJOR,    (0, 4, 2, 5, 1, 3, 5, 4), (.18, .14, .028)),
    'dark_citadel':   (118, 59, DORIAN,   (0, 5, 2, 4, 0, 3, 5, 4), (.25, .21, .039)),
}
# Each venue uses a different progression variant, lead motif, syncopation and cadence.
MOTIFS = (
    (0, 2, 4, 2, 5, 4, 1, 0),
    (4, 3, 1, 2, 6, 7, 4, 2),
    (2, 5, 3, 0, 2, 4, 6, 4),
    (0, 4, 5, 6, 4, 2, 3, 1),
    (7, 4, 2, 1, 5, 2, 3, 4),
)
RHYTHMS = (
    (0, .75, 1.5, 2.5, 3.25),
    (0, .50, 1.25, 2, 3.5),
    (0, 1.25, 1.75, 2.75, 3.5),
    (0, .75, 1.75, 2.75, 3.25),
    (0, .50, 1.5, 2.25, 3.125, 3.625),
)

def synthesize(entry):
    venue, region, variant = entry
    tempo, root, mode, progression, partials = REGIONS[region]
    menu = venue == 'menu'
    boss = venue.startswith('boss_')
    tempo += variant * 3 + (8 if boss else 0)
    root += (0, 2, 0, -2, 1)[variant]
    beat = 60 / tempo
    length = round(32 * beat * RATE)
    audio = np.zeros(length, dtype=np.float64)
    rng = np.random.default_rng(sum(ord(c) * (i + 17) for i, c in enumerate(venue)))

    def note(degree, octave=0):
        return root + mode[degree % 7] + 12 * (degree // 7 + octave)

    def place(signal, when):
        start = round(when * beat * RATE) % length
        room = min(len(signal), length - start)
        audio[start:start + room] += signal[:room]
        if room < len(signal):
            audio[:len(signal) - room] += signal[room:]

    def tone(pitch, when, duration, gain, voice='pluck'):
        t = np.arange(round(duration * beat * RATE), dtype=np.float64) / RATE
        frequency = 440 * 2 ** ((pitch - 69) / 12)
        phase = 2 * np.pi * frequency * t
        if voice == 'pad':
            signal = (.7 * np.sin(phase) + .27 * np.sin(phase * 2.002)) * (.85 + .15 * np.sin(2*np.pi*.5*t))
            attack, release, decay = .15, .19, 1
        elif voice == 'bass':
            signal = np.sin(phase) + .165*np.sin(phase*2)
            attack, release, decay = .025, .13, 3.4
        else:
            h2, h3, h4 = partials
            signal = np.sin(phase) + h2*np.sin(phase*2) + h3*np.sin(phase*3) + h4*np.sin(phase*4.006)
            attack, release, decay = (.012 if voice == 'lead' else .02), .082, (4.4 if voice == 'lead' else 6.6)
        ramp_in = np.minimum(1, t/attack)
        ramp_out = np.minimum(1, np.maximum(0, ((len(t)-1)/RATE-t)/release))
        place(signal * ramp_in**2 * ramp_out**2 * np.exp(-decay*t) * gain, when)

    def pulse(when, gain):
        t = np.arange(round(.086 * RATE), dtype=np.float64) / RATE
        signal = np.sin(2*np.pi*(71*t + .737*(1-np.exp(-36*t)))) + .08*rng.normal(size=len(t))
        place(signal*np.minimum(1,t/.011)**2*(1-t/.086)**2 * gain, when)

    motif = MOTIFS[variant]
    rhythms = RHYTHMS[variant]
    for bar, chord in enumerate(progression):
        # Leave the same broad regional color, but vary intermediate bars by venue.
        if bar in (1, 5) and variant:
            chord = (chord + variant) % 7
        if boss and bar in (3, 6):
            chord = (4, 6)[bar == 6]
        start = 4 * bar
        for degree in (0, 2, 4):
            tone(note(chord + degree), start, 4.09, .062 if menu else .058, 'pad')
        for pos, degree in ((0, 0), (2.125 if boss else 2, 4)):
            tone(note(chord + degree, -1), start + pos, 1.9, .165, 'bass')
        for arpeggio, degree in enumerate((0, 2, 4, 2)):
            tone(note(chord + degree, 1), start + arpeggio + .30, 1.17, .052, 'pluck')
        for index, pos in enumerate(rhythms):
            jump = motif[(bar*2 + index) % len(motif)]
            degree = chord + jump if index % 3 else chord + (0, 2, 4)[(bar + index + variant) % 3]
            if bar == 7 and index == len(rhythms)-1:
                degree = 0
            pitch = note(degree, 1 if degree < 7 else 0)
            tone(pitch, start + pos, .75 + .17*(index % 2), .105 if menu else .116, 'lead')
            tone(pitch, start + pos + .55, .61, .015, 'pluck')  # soft echo, wraps at endpoint
        if not menu and (region in ('ember_lands', 'dark_citadel', 'crystal_desert') or boss):
            for pos in ((0, 1.5, 2.5) if boss else (0, 2)):
                pulse(start + pos, .048 if boss else .027)

    # Circular delay and a tiny taper suppress a click at the encoded loop boundary.
    audio += .107 * np.roll(audio, round(.146 * RATE)) + .052 * np.roll(audio, round(.281 * RATE))
    audio -= audio.mean()
    width = round(.007 * RATE)
    taper = np.sin(np.linspace(0, math.pi / 2, width)) ** 2
    audio[:width] *= taper
    audio[-width:] *= taper[::-1]
    audio *= .62 / max(abs(audio))
    wav_data = io.BytesIO()
    with wave.open(wav_data, 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        wav.writeframes((np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes())
    target = DEST / f'{venue}.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'pipe:0', '-map_metadata',
                    '-1', '-c:a', 'libmp3lame', '-b:a', '24k', '-write_xing', '1', str(target)],
                   input=wav_data.getvalue(), check=True)
    return f'{venue}: {length / RATE:.2f}s · {tempo} BPM · {target.stat().st_size} bytes'

def main():
    src = (ROOT / 'src/game/data/levels.ts').read_text(encoding='utf-8')
    campaign = re.findall(r"id: \d+,\s*regionId: '([^']+)',\s*name: '[^']+',\s*arenaId: '([^']+)'", src)
    if len(campaign) != 30 or len({venue for _, venue in campaign}) != 30:
        raise ValueError('Expected all 30 unique campaign arenas')
    entries = [('menu', 'menu', 0)]
    for index, (region, venue) in enumerate(campaign):
        entries.append((venue, region, index % 5))
    DEST.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        for info in pool.map(synthesize, entries):
            print(info)

if __name__ == '__main__':
    main()
