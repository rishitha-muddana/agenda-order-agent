"""Original score and sound effects for the film, synthesised here so there is nothing to license.
Times come from film/timeline.json, the same file the picture uses.
Usage: python film/score.py film/out/score.wav"""
import json, sys, wave
from pathlib import Path
import numpy as np
T = json.loads((Path(__file__).parent / 'timeline.json').read_text())
R, LEN = 48000, T['length']
mix = np.zeros((int(LEN * R) + R, 2))
rng = np.random.default_rng(11)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(t, sound, gain=1.0, pan=0.0):
    i = int(t * R)
    if i >= len(mix): return
    s = sound[: len(mix) - i] * gain
    a = (pan + 1) * np.pi / 4
    mix[i : i + len(s), 0] += s * np.cos(a) * 1.414
    mix[i : i + len(s), 1] += s * np.sin(a) * 1.414
def ts(d): return np.arange(int(d * R)) / R
def fade(s, a=.004, b=.03):
    n, m = int(a * R), int(b * R)
    s = s.copy(); s[:n] *= np.linspace(0, 1, n); s[-m:] *= np.linspace(1, 0, m); return s
def air(d, lo, hi):
    n = int(d * R); f = np.fft.rfftfreq(n, 1 / R); x = np.fft.rfft(rng.standard_normal(n))
    x *= np.exp(-((np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / np.log(hi / lo) * 1.7) ** 4)); y = np.fft.irfft(x, n)
    return y / np.abs(y).max()
def mallet(m, d=1.8):
    t, f = ts(d), hz(m)
    return fade(np.sin(2*np.pi*f*t)*np.exp(-t*3.4) + .22*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*13) + .05*np.sin(2*np.pi*f*9.2*t)*np.exp(-t*40))
def bass(m, d=1.1):
    t, f = ts(d), hz(m)
    return fade((np.sin(2*np.pi*f*t) + .22*np.sin(4*np.pi*f*t))*np.exp(-t*1.9), .012, .15)
def pad(notes, d):
    t = ts(d); s = sum(np.sin(2*np.pi*hz(n)*t*k + n) / k**2.2 for n in notes for k in (1, 1.0025, 2, 3))
    return s / len(notes) * np.minimum(1, t / 1.1) * np.minimum(1, (d - t) / 1.1)
def bell(m, d=2.4):
    t, f = ts(d), hz(m); return fade(sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*q) for r, a, q in ((1,1,1.9),(2.76,.3,4),(5.4,.1,8))), .002, .2)
pop = lambda f=460: fade(np.sin(2*np.pi*(f*ts(.16) + 500*ts(.16)**2))*np.exp(-ts(.16)*26))
tap = lambda: fade(np.sin(2*np.pi*(95*ts(.3) + 5*(1-np.exp(-ts(.3)*30))))*np.exp(-ts(.3)*15) + .08*air(.3, 300, 1500)*np.exp(-ts(.3)*45))
soft = lambda: air(.09, 4000, 9000) * np.exp(-ts(.09)*48)
def sweep(d=.95): 
    s = air(d, 250, 1800); return s * np.sin(np.pi * np.linspace(0, 1, len(s))) ** 2

# A hundred and four beats a minute, four chords of eight quavers each, with room left for reading.
STEP = 60 / 104 / 2
CHORDS = [(48, 64, 67, 71, 74), (45, 64, 67, 72, 76), (41, 65, 69, 72, 76), (43, 62, 67, 71, 74)]
PATTERN = (1, None, 3, 2, None, 4, 2, None)
bar, t0 = 8 * STEP, .1
n = 0
while (start := t0 + n * bar) < T['close'] - .2:
    chord = CHORDS[n % 4]
    quiet = T['name'] - 1 < start < T['example'] - bar / 2
    trouble = T['cancel'] - .4 < start < T['swap'] - .3
    put(start, pad([x if not trouble else x - 1 for x in chord[1:4]], bar + 1), .045)
    if not trouble:
        put(start, bass(chord[0] - 12 if chord[0] > 44 else chord[0]), .26); 
        if not quiet: put(start + 5 * STEP, bass(chord[0] - 12 if chord[0] > 44 else chord[0], .8), .16)
        for q, i in enumerate(PATTERN):
            if i and start + q*STEP < T['close'] - .4: put(start + q * STEP, mallet(chord[i] + (12 if n % 8 > 3 and q == 5 else 0)), .10 if quiet else .125, (-.35, 0, .3, -.15, 0, .4, -.3, 0)[q])
        if not quiet:
            for q in range(8): put(start + q * STEP, soft(), .030 if q % 2 else .016, .25)
    n += 1
put(T['close'] + .2, pad((48, 55, 64, 67, 71), 3.4), .11); put(T['close'] + .2, bass(36, 3), .3)
for i, m in enumerate((60, 67, 71, 74, 79)): put(T['close'] + .3 + i * .16, mallet(m, 3), .15, i * .2 - .4)

# One quiet sound per thing that appears, at the moment it settles.
for i, x in enumerate(T['bubbles']): put(x + .1, pop(400 + 35 * i), .13, (-.5, .5, -.5, .5, -.5)[i])
put(T['zoom'], sweep(.9), .10)
for i, x in enumerate(T['questions']): put(x + .2, tap(), .26, i * .4 - .4)
put(T['merge'], sweep(1.1), .09); put(T['name'] + .5, bell(79), .07)
put(T['example'] + .35, pop(480), .15)
for i, x in enumerate(T['facts']): put(x + .2, mallet(76 + (0, 3, 7)[i], 1), .10, i * .4 - .4)
for x in ('oven', 'rest', 'choose', 'reply', 'cancel', 'paid'): put(T[x], sweep(), .085)
put(T['friday'] + .55, tap(), .4, -.3); put(T['saturday'] + .8, tap(), .4); put(T['saturday'] + 1.2, bell(83, 1.6), .055, .3)
for i, x in enumerate(T['restCards']): put(x + .2, tap(), .24, i * .6 - .3)
for i, x in enumerate(T['rows']): put(x + .2, pop(380 + 30 * i), .08)
put(T['pick'] + .3, bell(79, 1.8), .07)
put(T['typing'] + .1, pop(360), .08, -.4); put(T['offer'] + .1, pop(520), .15, -.4)
put(T['click'], fade(air(.03, 1500, 5000), .001, .01), .16, -.3); put(T['click'] + .3, bell(84, 1.8), .075, -.2)
put(T['stamp'] + .15, tap(), .6); put(T['stamp'] + .15, bell(50, 1.4), .06)
put(T['swap'] + .4, pop(500), .14, .3); put(T['limit'] + 1.1, bell(79, 1.6), .055)
put(T['ask'] + .7, pop(560), .16, .3)
for i in range(3): put(T['paid'] + .5 + i * .25, tap(), .2)
put(T['paid'] + 1.4, bell(84, 2.4), .08); put(T['paid'] + 1.52, bell(88, 2.4), .07)

# A small room ties the dry parts together.
m = int(1.3 * R); ir = rng.standard_normal((m, 2)) * np.exp(-np.arange(m) / R * 4.8)[:, None]; ir[: int(.015*R)] = 0
size = len(mix) + m
wet = np.fft.irfft(np.fft.rfft(mix, size, axis=0) * np.fft.rfft(ir, size, axis=0), size, axis=0)[: len(mix)]
mix += wet * (.38 * np.sqrt((mix**2).mean() / (wet**2).mean()))
mix = mix[: int(LEN * R)]; mix[-int(.7*R):] *= np.linspace(1, 0, int(.7*R))[:, None] ** 1.5
mix = np.tanh(mix / np.abs(mix).max() * 1.6) / np.tanh(1.6) * .8
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((mix * 32767).astype('<i2').tobytes())
