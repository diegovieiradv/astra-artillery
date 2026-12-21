#!/usr/bin/env python3
"""Original stereo Astra score. Render with Python + NumPy + SciPy + FFmpeg.

No recordings, samples, SoundFonts, paid libraries, or external melodies.
Instrument bodies, strings, drums and location ambience are synthesized here.
"""
from concurrent.futures import ThreadPoolExecutor
import io
from pathlib import Path
import re
import subprocess
import wave

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public/audio/music'
RATE = 32000
MAJOR = (0, 2, 4, 5, 7, 9, 11)
LYDIAN = (0, 2, 4, 6, 7, 9, 11)
MINOR = (0, 2, 3, 5, 7, 8, 10)
DORIAN = (0, 2, 3, 5, 7, 9, 10)
HARMONIC = (0, 2, 3, 5, 7, 8, 11)
# BPM / tonic / scale / A and B progressions / lead, accompaniment and rhythm.
REGIONS = {
    'menu': (150, 52, MINOR, (0, 0, 5, 6, 0, 2, 3, 4), (5, 6, 0, 2, 5, 3, 4, 4),
             'electric', 'electric', 'rock'),
    'green_valley': (111, 62, MAJOR, (0, 3, 1, 4, 0, 5, 3, 4), (5, 3, 0, 4, 1, 3, 4, 4),
                     'flute', 'nylon', 'wood'),
    'crystal_desert': (119, 57, HARMONIC, (0, 2, 5, 4, 0, 3, 1, 4), (5, 4, 0, 2, 3, 1, 4, 4),
                       'nylon', 'mallet', 'frame'),
    'frozen_peaks': (98, 65, LYDIAN, (0, 2, 1, 4, 0, 5, 2, 4), (0, 4, 1, 2, 5, 1, 4, 4),
                     'glass', 'cello', 'sparse'),
    'ember_lands': (132, 52, MINOR, (0, 5, 3, 4, 0, 2, 6, 4), (5, 6, 0, 4, 3, 5, 4, 4),
                    'cello', 'electric', 'war'),
    'sky_kingdom': (120, 60, MAJOR, (0, 4, 2, 5, 1, 3, 5, 4), (3, 4, 5, 2, 1, 3, 4, 4),
                    'horn', 'nylon', 'march'),
    'dark_citadel': (108, 59, DORIAN, (0, 5, 2, 4, 0, 3, 5, 4), (3, 5, 0, 2, 1, 6, 4, 4),
                     'cello', 'mallet', 'sparse'),
}
# Distinct landscape beds and lead color variations; each arena has its own tempo offset,
# motif, accompaniment figure and separate score, not a shared/faster regional recording.
VENUES = {
    'menu': ('none', 'electric', 0),
    'arena_1': ('meadow', 'flute', 3),
    'arena_2': ('canopy', 'nylon', -9),
    'arena_3': ('gust', 'flute', 9),
    'arena_4': ('chimes', 'glass', -3),
    'boss_1': ('roots', 'horn', 17),
    'arena_5': ('sand', 'nylon', 0),
    'arena_6': ('water', 'flute', -12),
    'arena_7': ('chimes', 'mallet', 4),
    'arena_8': ('sandstorm', 'nylon', 11),
    'boss_2': ('chimes', 'horn', 16),
    'arena_9': ('ice', 'glass', 4),
    'arena_10': ('gust', 'flute', 8),
    'arena_11': ('cave', 'glass', -5),
    'arena_12': ('aurora', 'flute', 0),
    'boss_3': ('ice', 'horn', 18),
    'arena_13': ('ash', 'cello', -7),
    'arena_14': ('lava', 'electric', 0),
    'arena_15': ('hammer', 'horn', 2),
    'arena_16': ('lava', 'cello', 6),
    'boss_4': ('eruption', 'electric', 12),
    'arena_17': ('breeze', 'flute', -10),
    'arena_18': ('storm', 'horn', 8),
    'arena_19': ('breeze', 'nylon', -2),
    'arena_20': ('gust', 'horn', 4),
    'boss_5': ('storm', 'horn', 16),
    'arena_21': ('roots', 'cello', 0),
    'arena_22': ('cave', 'cello', -4),
    'arena_23': ('hammer', 'mallet', 8),
    'arena_24': ('void', 'cello', -8),
    'boss_6': ('void', 'horn', 18),
}
MOTIFS = (
    ((0, 0, .83), (1, 2, .55), (1.75, 3, .7), (2.67, 2, 1.22)),
    ((.4, 4, .65), (1.24, 2, 1.25), (2.75, 1, .36), (3.25, 2, .92)),
    ((0, 0, .65), (.75, 4, .34), (1.2, 4, .62), (2.25, 6, .49), (3, 4, 1.17)),
    ((0, 2, 1), (1.5, 1, .48), (2.15, 0, .62), (3.05, 2, .95)),
    ((0, 0, .42), (.54, 3, .45), (1.23, 4, 1.21), (2.68, 5, .5), (3.33, 4, .84)),
)
TAU = 2 * np.pi


def time(seconds):
    return np.arange(max(32, round(seconds * RATE)), dtype=np.float64) / RATE


def band(data, low, high=None):
    if high is None:
        return sosfilt(butter(2, low, 'lowpass', fs=RATE, output='sos'), data)
    return sosfilt(butter(2, (low, high), 'bandpass', fs=RATE, output='sos'), data)


def envelope(t, attack, release, hold):
    return np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - hold) / release) \
        * np.clip((t[-1] - t) / .032, 0, 1)


def harmonic(phase, amplitudes, t, decay=.03):
    return sum(a * np.sin(phase * (k + 1) + .09 * k) * np.exp(-decay * k * t)
               for k, a in enumerate(amplitudes))


def instrument(voice, pitch, seconds, strength, rng):
    # Small variation in pitch, timing and excitation imitates a performed note.
    frequency = 440 * 2 ** ((pitch - 69 + rng.normal(0, .033)) / 12)
    attack_drift = .27 * np.exp(-time(seconds + .32) * 21)
    t = time(seconds + .32)
    decay = .13
    vibrato = (0.004 if voice in ('flute', 'cello', 'horn') else .001) * np.sin(TAU * (4.2 + rng.random()) * t)
    phase = TAU * frequency * np.cumsum(1 + .01 * attack_drift + vibrato) / RATE
    plectrum = rng.normal(0, 1, len(t))
    if voice in ('electric', 'nylon', 'bass'):
        # A plucked string's comb response plus a body/cabinet resonator.
        harmonics = (.88, .46, .28, .26, .18, .13, .11, .06) if voice != 'bass' else (1, .23, .19, .06)
        body = harmonic(phase, harmonics, t, 1.35 if voice == 'nylon' else .75)
        pick = band(plectrum, 820, 4250) * np.exp(-t * (104 if voice == 'bass' else 83))
        if voice == 'electric':
            drive = np.tanh((body + .24 * pick) * (2.4 + strength * 1.6))
            body = .73 * band(drive, 81, 4190) + .24 * band(drive, 400, 2250)
        elif voice == 'nylon':
            body = .9 * body + .18 * band(body, 185, 820)
        return (body + .12 * pick) * envelope(t, .008, .09, seconds * .81) * np.exp(-t * (1.55 if voice == 'nylon' else .70))
    if voice in ('glass', 'mallet'):
        intervals = (1, 2.004, 2.76, 4.04, 6.12) if voice == 'glass' else (1, 3.98, 8.94)
        levels = (1, .31, .14, .10, .035) if voice == 'glass' else (1, .23, .06)
        signal = sum(level * np.sin(phase * interval) * np.exp(-t * ((1.6 if voice == 'glass' else 4.0) + index * 4))
                     for index, (interval, level) in enumerate(zip(intervals, levels)) if interval * frequency < RATE * .43)
        return (signal + .08 * band(plectrum, 650, 3600) * np.exp(-t * 122)) * envelope(t, .006, .16, seconds)
    if voice == 'flute':
        sound = harmonic(phase, (1, .12, .095, .034), t) + band(plectrum, 620, 4200) * (.042 + .16 * np.exp(-t * 13))
        attack = .052
    elif voice == 'cello':
        sound = harmonic(phase, (.78, .59, .39, .28, .14, .09, .05), t)
        sound = .79 * sound + .32 * band(sound, 195, 530) + .14 * band(plectrum, 410, 1880)
        attack = .106
    else:  # horn: lip buzz with initial swell and warmer sustained harmonics
        signal = harmonic(phase, (1, .45, .32, .19, .10, .075, .045), t)
        sound = .77 * signal + .37 * band(signal, 570, 1910)
        sound += .11 * band(plectrum, 330, 1300) * np.exp(-t * 15)
        attack = .065
    return sound * envelope(t, attack, decay, seconds * .78)


def drums(voice, rng):
    t = time({'cymbal': .69, 'kick': .29, 'tom': .38, 'snare': .24, 'rim': .12, 'hat': .11}[voice])
    noise = rng.normal(0, 1, len(t))
    if voice in ('kick', 'tom'):
        base = 50 if voice == 'kick' else 106
        wave_ = np.sin(TAU * (base * t + .82 * (1 - np.exp(-t * 37))))
        wave_ += .18 * np.sin(TAU * ((base * 1.46) * t + .45 * (1 - np.exp(-t * 40))))
        wave_ += .18 * band(noise, 420, 1490) * np.exp(-t * 51)
        return wave_ * envelope(t, .004, .11, .025) * np.exp(-t * 7.5)
    if voice == 'snare':
        wave_ = .66 * band(noise, 650, 8500) + .19 * np.sin(TAU * 177 * t) + .13 * np.sin(TAU * 246 * t)
        return wave_ * envelope(t, .003, .060, .018) * np.exp(-t * 8)
    if voice == 'rim':
        wave_ = .51 * band(noise, 700, 3490) + .24 * np.sin(TAU * 417 * t)
        return wave_ * envelope(t, .004, .056, .012) * np.exp(-t * 24)
    wave_ = band(noise, 5200, 12400)
    wave_ += .24 * sum(np.sin(TAU * f * t) for f in (3827, 6174, 8081, 10441))
    return wave_ * envelope(t, .004, .30 if voice == 'cymbal' else .052, .035)


def atmosphere(place, color, beat, length, rng):
    t = np.arange(length) / RATE
    if color == 'none':
        return
    # Periodic ramps avoid abrupt transitions in the environmental bed.
    slow = .47 + .19 * np.sin(TAU * t / t[-1] * 3) + .18 * np.sin(TAU * t / t[-1] * 7 + 1.6)
    ranges = {
        'meadow': (130, 1000, .017), 'canopy': (90, 680, .022), 'gust': (105, 1300, .040),
        'chimes': (350, 1600, .009), 'roots': (65, 380, .029), 'sand': (240, 3100, .021),
        'water': (420, 3700, .039), 'sandstorm': (140, 3200, .046), 'ice': (670, 3800, .029),
        'cave': (390, 1450, .016), 'aurora': (310, 1300, .014), 'ash': (420, 2900, .028),
        'lava': (72, 530, .039), 'hammer': (105, 900, .028), 'eruption': (57, 750, .050),
        'breeze': (210, 2100, .024), 'storm': (53, 420, .058), 'void': (44, 290, .049),
    }
    low, high, gain = ranges[color]
    for pan in (-.58, .65):
        noise = band(rng.normal(size=length), low, high)
        noise /= max(.04, np.std(noise))
        place(noise * slow * gain, 0, pan)
    for bar in (1, 4, 8, 11, 14):
        sustain = rng.uniform(.175, .90)
        t2 = time(sustain)
        if color in ('meadow', 'canopy', 'breeze', 'aurora', 'water'):
            f = rng.uniform(620, 1460)
            bend = f + 42 * np.sin(TAU * t2 * (7 if color == 'canopy' else 3))
            signal = np.sin(np.cumsum(bend) * TAU / RATE)
            gain = .016
        elif color in ('chimes', 'ice', 'cave'):
            f = rng.uniform(1300, 2650)
            signal = (.72 * np.sin(TAU * f * t2) + .18 * np.sin(TAU * f * 2.754 * t2)) * np.exp(-t2 * 7)
            gain = .022
        elif color in ('hammer', 'lava', 'eruption', 'storm', 'void'):
            signal = band(rng.normal(size=len(t2)), 46, 320) * np.exp(-t2 * 2) * 2
            if color == 'hammer':
                signal += np.sin(TAU * 613 * t2) * np.exp(-t2 * 18) * .48
            gain = .059
        else:
            signal = band(rng.normal(size=len(t2)), 700, 2900)
            gain = .023
        place(gain * signal * np.sin(np.pi * t2 / t2[-1]) ** 2, bar * 4 + rng.uniform(.2, 1.9), rng.uniform(-.7, .7))


def render(entry):
    venue, region, variant = entry
    color, lead, offset = VENUES[venue]
    bpm, root, scale, progression_a, progression_b, _, backing, rhythm = REGIONS[region]
    menu = venue == 'menu'
    boss = venue.startswith('boss')
    tempo = bpm + offset
    root += (0, 2, 0, -2, 1)[variant]
    beat = 60 / tempo
    length = round(64 * beat * RATE)
    mix = np.zeros((length, 2), dtype=np.float64)
    rng = np.random.default_rng(sum(ord(c) * (i + 17) for i, c in enumerate(venue)))

    def note(degree, octave=0):
        return root + scale[degree % 7] + 12 * (degree // 7 + octave)

    def place(signal, when, pan):
        start = round(when * beat * RATE) % length
        lr = np.array([np.sqrt((1 - pan) * .5), np.sqrt((1 + pan) * .5)])
        end = min(len(signal), length - start)
        mix[start:start + end] += signal[:end, None] * lr
        if end < len(signal):
            mix[:len(signal) - end] += signal[end:, None] * lr

    def play(voice, pitch, when, duration, gain, pan=0):
        accent = rng.uniform(.83, 1.13)
        signal = instrument(voice, pitch, duration * beat, accent, rng)
        place(signal * gain * accent, when + rng.normal(0, .012), pan)

    def hit(voice, when, gain, pan=0):
        place(drums(voice, rng) * gain * rng.uniform(.75, 1.17), when + rng.normal(0, .011), pan)

    if menu or boss:
        hit('cymbal', 0, .11, -.4)
    atmosphere(place, color, beat, length, rng)
    for bar, chord in enumerate(progression_a + progression_b):
        start = bar * 4
        chorus = bar >= 8
        if menu:
            # Double-tracked power-chord riffs, with a broad lift in the B section.
            entries = (0, .48, .99, 1.72, 2.49, 3.05) if not chorus else (0, .75, 1.47, 2, 2.72, 3.47)
            for pulse, at in enumerate(entries):
                pitch = note(chord, -1) + (7 if pulse in (2, 5) else 0)
                hold = (.48 if pulse in (1, 3, 5) else .35) if not chorus else .60
                for side in (-.71, .70):
                    play('electric', pitch, start + at, hold, .10 if pulse % 2 else .155, side)
                    if pulse % 2 == 0:
                        play('electric', pitch + 7, start + at + .023, hold, .075, side)
        else:
            # Voicing and grouping differ between neighboring arenas.
            patterns = ((0, 1.23, 2.49), (.1, 1.58, 2.91), (0, .74, 2.25, 3.50),
                        (0, 1.75, 2.80), (.12, .72, 1.48, 2.63, 3.28))
            for j, at in enumerate(patterns[variant]):
                degree = (0, 4, 2, 4, 7)[j]
                play(backing, note(chord + degree), start + at, 1.18 if backing == 'cello' else 1.03,
                     .048 if backing == 'cello' else .078, -.42 if j % 2 == 0 else .40)
            pad = 'horn' if (boss and chorus) else 'cello'
            for j, degree in enumerate((0, 2)):
                play(pad, note(chord + degree, -1), start + .07 * j, 3.42, .034, -.58 + j * 1.16)
        pulse = ((0, 0), (1, 0), (1.72, 4), (2.5, 0), (3.28, 4)) if menu else ((0, 0), (1.75, 0), (2.70, 4))
        for at, degree in pulse:
            play('bass', note(chord + degree, -2 if root >= 56 else -1), start + at, .64 if menu else .95,
                 .27 if menu else .15)
        primary = MOTIFS[(variant + (1 if chorus else 0) + (bar % 4 == 2)) % len(MOTIFS)]
        if menu:
            primary = MOTIFS[0 if not chorus else 4]
        for index, (at, degree, duration) in enumerate(primary):
            # Phrases use regional scale and favor chord tones on strong beats.
            degree = (degree + 2 if boss and chorus and index % 2 else degree)
            degree = degree if index or bar in (7, 15) else (0, 2, 4)[(bar + variant) % 3]
            pitch = note(chord + degree, 1)
            if menu and pitch < 64:
                pitch += 12
            if bar == 15 and index == len(primary) - 1:
                pitch = note(0, 1)
            if not chorus and not menu and not boss and bar % 4 == 1 and index == 1 and variant == 1:
                continue  # breathing room in the denser sections
            play(lead, pitch, start + at, duration, (.21 if menu and chorus else .158 if menu else .125), .14)
            if (boss or menu) and chorus and index % 2 == 0:
                play('horn' if boss else 'electric', pitch - 12, start + at + .028, duration, .070, -.46)
        if rhythm == 'rock' or boss:
            for at in ((0, .72, 1.5, 2, 2.72) if menu else (0, 1.5, 2.5)):
                hit('kick', start + at, .31 if menu else .23)
            for at in (1, 3):
                hit('snare', start + at, .29 if menu else .18)
            for j in range(8):
                hit('hat', start + j * .5 + (.031 if j % 2 else 0), .043 + (.022 if j % 2 else 0), .44)
            if bar % 8 == 7:
                for j in range(3):
                    hit('tom', start + 3 + j * .28, .20, -.4 + j * .41)
                hit('cymbal', start + 3.78, .09, -.43)
        elif rhythm == 'war':
            for at in (0, 1.53, 2.23, 3.46):
                hit('tom', start + at, .19 if at == 0 else .12, -.20 if at > 2 else .15)
            hit('rim', start + 3, .12, -.26)
        elif rhythm == 'march':
            hit('kick', start, .16)
            for at in (1, 2.55, 3):
                hit('snare', start + at, .10 if at == 2.55 else .13, -.24)
        elif rhythm == 'frame':
            for at in (0, .73, 1.52, 2.5, 3.27):
                hit('tom' if at in (0, 2.5) else 'rim', start + at, .17 if at == 0 else .11, -.19 if at < 1 else .22)
        else:
            hit('rim' if rhythm == 'wood' else 'tom', start, .12, -.23)
            if bar % 2 or rhythm == 'wood':
                hit('rim', start + 2.75, .092, .28)

    # Stereo early reflections and circular damped room response (continues across the loop).
    dry = mix.copy()
    for milliseconds, decay in ((34, .11), (71, .12), (126, .079), (181, .048), (237, .028)):
        for c in range(2):
            reflection = band(dry[:, 1 - c], 160, 4800)
            mix[:, c] += np.roll(reflection, round(milliseconds * RATE / 1000)) * decay
    mix -= mix.mean(axis=0)
    # Blend a few milliseconds across the exact loop boundary without introducing a gap.
    n = round(.006 * RATE)
    mean = (mix[0] + mix[-1]) / 2
    ramp = np.linspace(0, 1, n)[:, None]
    mix[:n] = mean * (1 - ramp) + ramp * mix[:n]
    mix[-n:] = mean * ramp + (1 - ramp) * mix[-n:]
    rms = np.sqrt(np.mean(mix ** 2))
    mix *= min(.78 / np.max(np.abs(mix)), (.132 if menu else .106) / rms)
    pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
    data = io.BytesIO()
    with wave.open(data, 'wb') as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        wav.writeframes(pcm.tobytes())
    target = DEST / f'{venue}.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'pipe:0', '-map_metadata',
                    '-1', '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '1', str(target)],
                   input=data.getvalue(), check=True)
    return f'{venue:>8}: {length / RATE:5.2f}s | {tempo:3} BPM | {lead:>8} | {color:>9} | {target.stat().st_size:,} B'


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('venues', nargs='*', help='Render only these venue IDs (default: all).')
    args = parser.parse_args()
    src = (ROOT / 'src/game/data/levels.ts').read_text(encoding='utf-8')
    campaign = re.findall(r"id: \d+,\s*regionId: '([^']+)',\s*name: '[^']+',\s*arenaId: '([^']+)'", src)
    if len(campaign) != 30 or set(VENUES) != {'menu', *(venue for _, venue in campaign)}:
        raise ValueError('Expected one arrangement for each of the 30 campaign arenas and the menu')
    if set(args.venues) - set(VENUES):
        parser.error('Unknown venue name')
    entries = [('menu', 'menu', 0)] + [(venue, region, step % 5) for step, (region, venue) in enumerate(campaign)]
    DEST.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as executor:
        for info in executor.map(render, [e for e in entries if not args.venues or e[0] in args.venues]):
            print(info, flush=True)


if __name__ == '__main__':
    main()
