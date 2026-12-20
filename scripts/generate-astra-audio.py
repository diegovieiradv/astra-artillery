#!/usr/bin/env python3
"""Deterministically synthesize the original Astra Artillery sound pack.
Usage: python generate_astra_audio.py [output-dir] (NumPy + FFmpeg).
"""
from pathlib import Path
from subprocess import run
import sys
import numpy as np

RATE = 32000
TAU = 2 * np.pi
RNG = np.random.default_rng(309522)

def time(duration):
    return np.arange(round(duration * RATE)) / RATE

def midi(n):
    return 440 * 2 ** ((n - 69) / 12)

def sine(f, t):
    return np.sin(TAU * f * t)

def slide(f0, f1, t):
    return np.sin(TAU * (f0 * t + (f1 - f0) * t * t / (2 * (t[-1] + 1/RATE))))

def env(t, attack=.009, release=.025, decay=0):
    end = t[-1] + 1/RATE
    return np.minimum(t / attack, 1) * np.minimum((end - t) / release, 1) * np.exp(-t * decay)

def noise(t, low, high, periodic=False):
    freqs = np.fft.rfftfreq(t.size, 1 / RATE)
    result = np.fft.rfft(RNG.uniform(-1, 1, t.size))
    shape = (1 - np.exp(-freqs**2 / max(low, 1)**2)) * np.exp(-freqs**2 / high**2)
    data = np.fft.irfft(result * shape, n=t.size)
    return data / max(.01, np.max(np.abs(data)))

def toy(note, dur, voice):
    t = time(dur)
    f = midi(note)
    if voice == 'bell':
        return (.69*sine(f,t) + .15*sine(f*2.007,t)*np.exp(-8*t) + .12*sine(f*3.995,t)*np.exp(-12*t) + .04*sine(f*6.1,t)*np.exp(-28*t)) * env(t, .009, .11, 5)
    if voice == 'pluck':
        return (.74*sine(f,t)+.15*sine(2*f,t)+.07*sine(3*f,t)*np.exp(-7*t)) * env(t, .008, .10, 6)
    if voice == 'pad':
        return (.65*sine(f,t)+.19*sine(f*2,t)+.08*sine(f*3,t)) * env(t, .14, .26)
    return (.85*sine(f,t)+.12*sine(f*2,t))*env(t,.016,.12,5)

def add(dst, src, seconds, gain=1, loop=False):
    indices = np.arange(len(src)) + round(seconds * RATE)
    if loop:
        np.add.at(dst, indices % len(dst), src * gain)
    else:
        valid = (indices >= 0) & (indices < len(dst))
        dst[indices[valid]] += src[valid] * gain

def music(battle):
    beat = 60 / (124 if battle else 100)
    data = np.zeros(round(8*4*beat*RATE))
    if battle:
        chords = [(50,57,62,65,69), (46,53,58,62,65), (55,62,67,70,74), (45,52,57,60,64),
                  (50,57,62,65,69), (48,55,60,64,67), (46,53,58,62,65), (45,52,57,61,64)]
        motifs = [(0,69),(0.75,74),(1.5,72),(2.5,65),(3.5,69)]
        offset = [0,-2,1,-5,0,2,-4,-7]
    else:
        chords = [(50,57,62,66,69), (55,62,67,71,74), (47,54,59,62,66), (45,52,57,62,64),
                  (50,57,62,66,69), (52,59,64,67,71), (55,62,67,71,74), (45,52,57,61,64)]
        motifs = [(0.5,74),(1.5,78),(2.5,81),(3,76)]
        offset = [0,-3,-5,-7,0,2,-2,-9]
    for measure, chord in enumerate(chords):
        start = measure*4*beat
        for j, n in enumerate(chord[2:]):
            add(data, toy(n,4.45*beat,'pad'),start, .020 if battle else .027, True)
        for sub, voice in [(0,0),(1,1),(2,0),(3,2),(3.5,1)]:
            add(data,toy(chord[voice],beat*.94,'bass' if sub in (0,2) else 'pluck'),start+sub*beat,.11 if battle else .075, True)
        for sub, n in motifs:
            if (measure,sub) in ((2,1.5),(5,2.5),(7,3.5)): continue
            at = start+sub*beat
            note = toy(n+offset[measure], beat*1.43, 'bell' if not battle else 'pluck')
            add(data,note,at,.115,True)
            add(data,note,at+.31*beat,.016,True)
        for sub in ([.5,1,1.5,2.5,3.0] if battle else [1.5,3.5]):
            tt=time(.073)
            tick=(.78*noise(tt,1600,5000)+.2*sine(455,tt))*env(tt,.004,.019,38)
            add(data,tick,start+sub*beat,.022 if battle else .008,True)
    return np.tanh(data*1.15)

def effects():
    click=np.zeros(len(time(.22)))
    add(click,toy(80,.13,'bell'),0,.41)
    add(click,toy(87,.14,'bell'),.047,.23)
    t=time(.43)
    shot=(.48*slide(1100,260,t)+.22*noise(t,650,5200) + .15*slide(1800,620,t))*env(t, .008,.08,10)
    t=time(.18)
    hit=(.5*slide(230,95,t)+.23*noise(t,920,5100))*env(t,.006,.046,13)
    t=time(.62)
    explosion=(.45*slide(145,36,t)+.45*noise(t,90,1660)+.15*noise(t,2000,4600)*np.exp(-15*t))*env(t,.01,.12,6.5)
    ability=np.zeros(len(time(.86)))
    for delay,n,g in [(0,74,.31),(.077,78,.27),(.16,81,.23),(.30,90,.17)]:
        add(ability,toy(n,.5,'bell'),delay,g)
    t=time(1.6)
    charge=(.126*sine(150,t)+.095*sine(200,t)+.055*sine(300,t))*(.74+.26*np.cos(TAU*(1/1.6)*t))
    t=time(1.6)
    wind=noise(t,65,1000,True)*(.63+.20*np.cos(TAU*t/1.6))*.19
    return {'sfx_ui_click':click,'sfx_shot':shot,'sfx_hit':hit,'sfx_explosion':explosion,
            'sfx_ability':ability,'sfx_power_charge':charge,'sfx_wind':wind}

def write(name, array, directory):
    pcm = np.int16(np.clip(array,-.93,.93)*32767)
    run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0',
         '-map_metadata','-1','-c:a','libvorbis','-q:a','3',str(directory / (name+'.ogg'))], input=pcm.tobytes(), check=True)
    run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(directory / (name+'.ogg')),
         '-c:a','libmp3lame','-q:a','6',str(directory / (name+'.mp3'))], check=True)

dest=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1] / 'public/audio'
dest.mkdir(parents=True,exist_ok=True)
for name, arr in {'bgm_menu':music(False),'bgm_battle':music(True),**effects()}.items():
    write(name, arr, dest)
