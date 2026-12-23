# The film's soundtrack, made here from scratch: a quiet piano, a soft pad and bass at 88 beats a minute,
# and a small real-world sound for everything that happens. Times come from events.json, which film.html wrote.
import json, sys, time as clock, wave, functools, numpy as np
E = json.load(open('events.json')); B = E['beat']; END = E['end']; SR = 48000; L = int(END * SR) + 1
rs = np.random.default_rng(7); hz = lambda m: 440 * 2 ** ((m - 69) / 12); time = lambda d: np.arange(int(d * SR)) / SR
bus = {k: np.zeros((L, 2), np.float32) for k in ('dry', 'room')}

def add(sig, at, gain=1.0, pan=0.0, wet=0.35):
    i = int(round(at * SR)); n = min(len(sig), L - i)
    if i < 0 or n <= 0: return
    s = sig[:n] if sig.ndim == 2 else np.stack([sig[:n] * np.cos((pan + 1) * np.pi / 4), sig[:n] * np.sin((pan + 1) * np.pi / 4)], 1) * 1.3
    bus['dry'][i:i + n] += s * gain; bus['room'][i:i + n] += s * gain * wet
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * np.exp(-(np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / (np.log(hi / lo) / 2)) ** 4), len(x)).astype(np.float32)
noise = lambda d: rs.standard_normal(int(d * SR)).astype(np.float32)

@functools.lru_cache(None)
def piano(m, d=3.0, v=0.6): # hammers wrapped in felt: few overtones, a soft knock, two strings a hair apart
    f = hz(m); t = time(d); out = []
    for det in (-0.35, 0.35):
        y = np.zeros(len(t))
        for n in range(1, 13):
            fn = f * n * np.sqrt(1 + 0.00035 * n * n) * 2 ** (det * (1 + 0.2 * n) / 1200 * 2)
            if fn > 10000: break
            a = n ** -1.15 * np.exp(-(n - 1) * (0.62 - 0.52 * v)); k = (0.55 + 0.0011 * f) * (1 + 0.30 * (n - 1))
            y += a * np.sin(2 * np.pi * fn * t + rs.uniform(0, 0.6)) * (0.72 * np.exp(-t * k * 1.9) + 0.28 * np.exp(-t * k * 0.45))
        out.append(y)
    knock = band(noise(d), 120, 700) * np.exp(-t * 70) * 0.10
    e = np.minimum(1, t / (0.007 - 0.003 * v)) * np.minimum(1, (d - t) / 0.25)
    return np.stack([out[0] + 0.35 * out[1] + knock, out[1] + 0.35 * out[0] + knock], 1).astype(np.float32) * e[:, None]
def pad(notes, d): # slow strings-like chord under everything
    t = time(d); e = np.minimum(1, t / 0.9) ** 1.5 * np.minimum(1, (d - t) / 0.9) ** 1.5; y = np.zeros((len(t), 2))
    for m in notes:
        for side in (0, 1):
            for c in (-5, 0, 6):
                f = hz(m) * 2 ** ((c + rs.uniform(-1.5, 1.5)) / 1200); ph = rs.uniform(0, 6.28, 3); wob = 1 + 0.12 * np.sin(2 * np.pi * rs.uniform(0.11, 0.23) * t + ph[2])
                y[:, side] += wob * (np.sin(2 * np.pi * f * t + ph[0]) + 0.26 * np.sin(4 * np.pi * f * t + ph[1]) + 0.07 * np.sin(6 * np.pi * f * t))
    return (y / len(notes) / 3 * e[:, None]).astype(np.float32)
def bass(m, d): t = time(d); f = hz(m); return (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t)) * np.minimum(1, t / 0.03) * np.exp(-t * 0.55) * np.minimum(1, (d - t) / 0.12)
def kick(): t = time(0.34); return np.sin(2 * np.pi * (46 * t + 44 * (1 - np.exp(-t * 30)) / 30)) * np.exp(-t * 11) * np.minimum(1, t / 0.003)
def brush(d=0.09): t = time(d); return band(noise(d), 3200, 9000) * np.sin(np.pi * np.minimum(1, t / d)) ** 2
def bell(m, d=2.6): t = time(d); f = hz(m); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 1.7), (2.0, 0.30, 2.8), (3.01, 0.10, 4.5))) * np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / 0.2)
def setdown(p, ring): # a full glass jar put down on a firm mat
    t = time(0.5); y = np.sin(2 * np.pi * (p * t - p * 0.25 * t * t)) * np.exp(-t * 32) + 0.30 * band(noise(0.5), 250, 1400) * np.exp(-t * 70)
    return y + sum(a * np.sin(2 * np.pi * ring * r * t) * np.exp(-t * k) for r, a, k in ((1, 0.085, 26), (1.62, 0.05, 34), (2.41, 0.03, 45)))
def rustle(d, lo, hi, peak=0.5): t = time(d); u = t / d; return band(noise(d), lo, hi) * np.where(u < peak, u / peak, (1 - u) / (1 - peak)) ** 1.6

# ---- music. Each line: from beat, bass note, chord
CHORDS = [(0, 41, (57, 60, 64, 67)), (4, 45, (55, 60, 64, 71)), (8, 38, (57, 60, 65, 69)), (12, 41, (57, 60, 64, 69)), (16, 40, (55, 60, 64, 67)), (20, 45, (57, 60, 64, 71)),
          (24, 41, (57, 60, 64, 67)), (28, 43, (55, 60, 62, 67)), (32, 36, (55, 60, 64, 67)), (36, 41, (57, 60, 65, 69)), (38, 36, (55, 60, 64, 67))]
LAST = END / B
for i, (b, low, notes) in enumerate(CHORDS):
    to = CHORDS[i + 1][0] if i + 1 < len(CHORDS) else LAST; d = (to - b) * B
    add(pad(notes, d + 1.0), max(0, b * B - 0.35), 0.17, wet=0.5)
    add(bass(low, min(d, 4 * B)), b * B, 0.15 if b < 8 else 0.22, wet=0.05)
    if b >= 8 and to - b >= 4: add(bass(low, 1.4 * B), (b + 2.5) * B, 0.15, wet=0.05)
    for k, m in enumerate(notes): add(piano(m, 3.2, 0.42), b * B + k * 0.016, 0.075, wet=0.45)
chord = lambda b: [c for c in CHORDS if c[0] <= b + 1e-6][-1][2]
for i in range(int(8 * 2), int(31 * 2)): # a light, even figure while the shelf fills up
    b = i / 2; c = chord(b); m = (c[0], c[2], c[1], c[3], c[2], c[3], c[1], c[2])[i % 8] + 12; swell = 0.5 + 0.5 * min(1, (b - 8) / 6)
    add(piano(m, 1.5, 0.35), b * B + rs.uniform(-0.004, 0.004), 0.050 * swell * (1.25 if i % 4 == 0 else 1), 0.25 if i % 2 else -0.25, wet=0.5)
for b, m, v in ((0.5, 76, .55), (2, 79, .5), (3, 76, .45), (5, 72, .5), (6, 74, .5), (7, 71, .45), (9, 72, .5), (10, 77, .5), (11, 76, .45), (24.5, 72, .5), (25.5, 76, .55), (27, 79, .55), (28.5, 79, .5), (29.5, 77, .5), (30.5, 74, .5),
                (32, 79, .62), (33, 84, .62), (34.5, 83, .55), (35.5, 79, .5), (36, 81, .55), (37, 77, .5), (38, 76, .55)): add(piano(m, 3.4, v), b * B, 0.15, 0.08, wet=0.5)
for i in range(12 * 2, 31 * 2): # soft time-keeping
    b = i / 2
    if 20 <= b < 22: continue
    if i % 4 == 0: add(kick(), b * B, 0.20, wet=0.03)
    add(brush(0.10 if i % 4 == 2 else 0.06), b * B, 0.075 if i % 4 == 2 else 0.034, 0.2, wet=0.3)

print('music', round(clock.process_time(), 1), 's', flush=True)
# ---- what you see
t0 = E['cut']['story'][0]; add(rustle(E['stop'] - t0 + 0.1, 500, 3800, 0.78), t0 - 0.05, 0.035, -0.1); add(setdown(92, 900), E['stop'], 0.26, -0.1)
for m, g in ((76, .075), (83, .05)): add(bell(m), E['light'], g, 0.1, wet=0.7)
for i, (t, r) in enumerate(zip(E['land'], E['read'])):
    add(setdown((128, 112, 120, 134, 140)[i], (2100, 1750, 1900, 2350, 2050)[i]), t, 0.26, -0.5 + i * 0.2)
    add(bell((76, 79, 81, 84, 88)[i], 0.9), t + 0.10, 0.045, 0.45, wet=0.6)
for i, (u, d) in enumerate(zip(E['lift'], E['back'])):
    add(rustle(0.22, 900, 5000), u, 0.018, -0.4 + i * 0.2); add(setdown((128, 112, 134, 140)[i], (2100, 1750, 2350, 2050)[i]), d - 0.04, 0.17, (-0.5, -0.3, 0.1, 0.3)[i])
for m, g in ((69, .085), (76, .05), (57, .06)): add(bell(m, 3.4), E['amber'], g, 0, wet=0.8)
add(bell(84, 0.8), E['meals'], 0.035, 0.45, wet=0.6)
for i, t in enumerate(E['kits']): add(bell((72, 76, 79, 84)[i], 1.2), t + 0.1, 0.035, -0.45 + i * 0.3, wet=0.6)
click = lambda: band(noise(0.1), 1200, 4200) * np.exp(-time(0.1) * 120) + 0.5 * np.sin(2 * np.pi * 180 * time(0.1)) * np.exp(-time(0.1) * 60)
add(click(), E['sign'], 0.12, wet=0.5); d = END - E['sign']; t = time(d); add((np.sin(2 * np.pi * 120 * t) + 0.4 * np.sin(2 * np.pi * 240 * t)) * np.minimum(1, t / 0.7), E['sign'], 0.0035, wet=0.2)
add(rustle(0.8, 300, 2600, 0.6), E['band'], 0.022, wet=0.5)

# ---- a medium room around it, then an even, quiet level
n = int(2.2 * SR); tt = np.arange(n) / SR; ir = np.stack([band(rs.standard_normal(n).astype(np.float32), 180, 5200) for _ in (0, 1)], 1) * np.exp(-tt * 3.4)[:, None]; ir[:int(0.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
N = 1 << int(np.ceil(np.log2(L + n))); wet = np.stack([np.fft.irfft(np.fft.rfft(bus['room'][:, c], N) * np.fft.rfft(ir[:, c], N), N)[:L] for c in (0, 1)], 1)
mix = bus['dry'] + wet * 0.55; f = np.fft.rfftfreq(L, 1 / SR); cut = 1 / np.sqrt(1 + (32 / np.maximum(f, 0.1)) ** 6) * (1 - 0.22 * np.exp(-(np.log2(np.maximum(f, 1) / 300) / 0.9) ** 2)) * (1 + 0.75 / (1 + (1900 / np.maximum(f, 1)) ** 2)) # less mud, more air
mix = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c]) * cut, L) for c in (0, 1)], 1)
sweep = lambda x, w: (lambda c: (c[w:] - c[:-w]) / w)(np.cumsum(np.concatenate([[0.0], np.pad(x, (w // 2, w - w // 2 - 1), 'edge')])))
loud = np.sqrt(sweep((mix ** 2).mean(1), int(0.4 * SR)).clip(0)); level = np.sqrt(np.mean(loud[loud > loud.max() * 0.1] ** 2)); mix *= 0.115 / level
peak = np.abs(mix).max(1); need = np.minimum(1, 0.82 / np.maximum(peak, 1e-6)); k = 96; m = np.pad(need, (0, -L % k), constant_values=1).reshape(-1, k).min(1); m = np.minimum.reduce([np.roll(m, s) for s in range(-4, 5)])
need = sweep(np.repeat(m, k)[:L], 3 * k); mix *= need[:, None]
t = np.arange(L) / SR; mix *= (np.minimum(1, t / 0.05) * np.minimum(1, (END - t) / 1.6).clip(0) ** 1.3)[:, None]
w = wave.open('sound.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.clip(-1, 1) * 32767).astype('<i2').tobytes()); w.close()
db = lambda x: 20 * np.log10(max(x, 1e-9)); print('length', round(L / SR, 2), 'peak', round(db(np.abs(mix).max()), 1), 'dB, level', round(db(np.sqrt((mix ** 2).mean())), 1), 'dB, quietest gain', round(float(need.min()), 2))
S = np.abs(np.fft.rfft(mix.mean(1))) ** 2; tot = S.sum(); print({f'{a}-{b} Hz': f'{100 * S[(f >= a) & (f < b)].sum() / tot:.1f}%' for a, b in ((20, 80), (80, 250), (250, 800), (800, 2500), (2500, 6000), (6000, 16000))})
print('level by second', [round(db(np.sqrt((mix[i * SR:(i + 1) * SR] ** 2).mean()))) for i in range(int(END))])

if 'show' in sys.argv: # a picture of the sound: time across, pitch up, one white line for each thing that happens
    from PIL import Image
    H, hop = 4096, int(SR / 60); win = np.hanning(H); m = mix.mean(1); cols = [np.abs(np.fft.rfft(m[i:i + H] * win)) for i in range(0, L - H, hop)]; A = 20 * np.log10(np.array(cols).T + 1e-6)
    rows = np.geomspace(40, 16000, 420) / (SR / H); im = np.stack([A[int(r)] for r in rows])[::-1]; im = ((im + 45) / 75).clip(0, 1) * 255; rgb = np.stack([im, im * 0.75, 255 - im * 0.6], -1) * (im[..., None] / 255) ** 0.6
    for t in [*E['land'], *E['back'], E['stop'], E['light'], E['amber'], E['sign']]: rgb[:26, min(rgb.shape[1] - 1, int(t * 60))] = 255
    Image.fromarray(rgb.astype(np.uint8)).save('sound.png')
