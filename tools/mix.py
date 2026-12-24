import sys, json, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, find_peaks, fftconvolve

src, out = sys.argv[1:3]
C = json.load(open(f'{src}/cues.json'))
T = C['time']
R = 48000
N = int(round(T['end'] * R))
rng = np.random.default_rng(7)
t = np.arange(N) / R
ear = np.array(C['ear'])
et = np.arange(len(ear)) / C['rate']
ex, ey, ez, yaw = [np.interp(t, et, ear[:, k]) for k in range(4)]
D, P, S, G, H, B, L, F, O = [
    T[k] for k in ('dark', 'power', 'spark', 'ignite', 'reach', 'boom', 'lost', 'last', 'out')
]


def load(n, pace=1):
    return (
        np.frombuffer(
            subprocess.run(
                [
                    'ffmpeg',
                    '-v',
                    'error',
                    '-i',
                    f'{src}/{n}.mp3',
                    '-af',
                    f'atempo={pace}',
                    '-f',
                    'f32le',
                    '-ac',
                    '2',
                    '-ar',
                    str(R),
                    '-',
                ],
                capture_output=True,
                check=True,
            ).stdout,
            np.float32,
        )
        .reshape(-1, 2)
        .astype(float)
    )


mono = lambda a: a.mean(1)


def rms(a, k=0.05):
    m = a if a.ndim == 1 else a.mean(1)
    w = int(k * R)
    e = np.sqrt(np.add.reduceat(m**2, np.arange(0, len(m), w)) / w)
    return np.sqrt((e[e > 0.18 * e.max()] ** 2).mean())


def level(a, db):
    return a * 10 ** (db / 20) / max(1e-09, rms(a))


def peak(a, p=1.0):
    return a * p / max(1e-09, np.abs(a).max())


def filt(a, f, kind='low', o=2):
    return sosfilt(butter(o, f, kind, fs=R, output='sos'), a, axis=0)


def env(*p):
    return np.interp(t, [a for a, _ in p], [b for _, b in p])


def onset(a, k=0.12):
    e = np.abs(a if a.ndim == 1 else a.max(1))
    w = int(0.004 * R)
    e = np.maximum.reduceat(e, np.arange(0, len(e), w))
    return int(np.argmax(e > k * e.max())) * w


def fade(a, i=0.008, o=0.05):
    a = a.copy()
    i, o = (int(i * R), int(o * R))
    r = np.linspace(0, 1, i)
    q = np.linspace(1, 0, o)
    if a.ndim > 1:
        r, q = (r[:, None], q[:, None])
    a[:i] *= r
    a[-o:] *= q
    return a


def put(a, at, cue=0):
    b = np.zeros((N,) + a.shape[1:])
    i = int(at * R) - cue
    a = a[max(0, -i) :]
    i = max(0, i)
    n = min(len(a), N - i)
    if n > 0:
        b[i : i + n] = a[:n]
    return b


def loop(a, x=0.8):
    a = a[int(0.08 * R) : -int(0.08 * R)]
    f = int(x * R)
    r = np.sin(np.linspace(0, np.pi / 2, f))
    r = r if a.ndim == 1 else r[:, None]
    o = np.zeros((N + len(a),) + a.shape[1:])
    i = 0
    while i < N:
        s = a.copy()
        if i:
            s[:f] *= r
        s[-f:] *= r[::-1]
        o[i : i + len(s)] += s
        i += len(s) - f
    return o[:N]


W = lambda e: np.asarray(e)[:, None]


def place(a, x, y, z, ref=2.0, roll=1.0, width=0.75):
    dx, dz = (x - ex, z - ez)
    d = np.sqrt(dx * dx + (y - ey) ** 2 + dz * dz)
    g = (ref / np.maximum(ref, d)) ** roll
    s = (dx * np.cos(yaw) - dz * np.sin(yaw)) / np.maximum(0.6, d)
    p = np.clip(s, -1, 1) * width
    return np.stack([a * g * np.sqrt((1 - p) / 2), a * g * np.sqrt((1 + p) / 2)], 1) * 1.414


def room(a, sec, wet, bright=4200, pre=0.006):
    n = int(sec * R * 1.3)
    k = np.arange(n) / R
    h = rng.standard_normal((n, 2)) * np.exp(-6.9 * k / sec)[:, None]
    h = filt(h, bright)
    h = np.vstack([np.zeros((int(pre * R), 2)), h])
    h /= np.sqrt((h**2).sum(0))
    s = a if a.ndim > 1 else np.stack([a, a], 1)
    return s + wet * np.stack([fftconvolve(s[:, c], h[:, c])[: len(s)] for c in (0, 1)], 1)


inside = np.clip((-ez - 9.6) / 2.0, 0, 1) * (t < T['run'] + 1.4) * (ex > -8.6)
inside = np.convolve(inside, np.ones(4800) / 4800, 'same')
outside = 1 - inside


def walls(a, cut=900, keep=0.42):
    return a * W(1 - inside) + filt(a, cut) * W(inside) * keep


live = t < B
h = lambda n: np.sin(n * 127.1 + 311.7) * 43758.5453 % 1
f30 = np.floor(t * 30)
power = (
    np.where(
        t < D - 0.9,
        1.0,
        np.where(
            t < D,
            np.where(h(f30 + 3) > 0.5, 0.15, 1.12),
            np.where(
                t < P,
                0.0,
                np.where(
                    t < P + 0.25,
                    np.where(h(f30 + 5) > 0.45, 1.25, 0.1),
                    np.where(h(f30 + 3) > 0.82, 0.35, 1.12),
                ),
            ),
        ),
    )
    * live
)
power = np.convolve(power, np.ones(192) / 192, 'same')
X = {}

X['dusk'] = level(filt(loop(load('dusk')), 110, 'high'), -37) * W(
    (outside * 0.85 + 0.15)
    * env((0, 0), (0.55, 0), (0.75, 1), (D, 0.8), (D + 0.3, 0.5), (P, 0.6), (G, 0.5), (B, 0.2), (B + 0.01, 0))
)
tubes = level(mono(loop(load('tubes'))), -31)
X['tubes'] = walls(place(tubes * power, -1.2, 4.3, 0, 2.4, 0.85))
bad = load('badlight')
bad = level(loop(mono(bad)[int(0.7 * R) : int(7.2 * R)]), -18.5)
X['bad light'] = walls(
    place(
        bad
        * power
        * env(
            (0, 0.5),
            (9.5, 0.8),
            (11.6, 1.1),
            (14, 0.9),
            (55, 0.9),
            (55.2, 1.3),
            (66, 1.2),
            (P, 1.5),
            (B, 1.5),
        ),
        -0.95,
        4.4,
        0,
        1.6,
        1.05,
    )
)
buzz = fade(peak(mono(load('buzz'))[: int(3.5 * R)], 1), 0.05, 1.5)
X['buzz'] = walls(
    place(put(level(buzz, -19), 54.95, onset(buzz)), -0.95, 4.4, 0, 6.0, 0.6), 1800, 0.8
) + place(
    put(level(fade(buzz[: int(1.6 * R)], 0.02, 0.9), -21), P + 0.02, onset(buzz)), -0.95, 4.4, 0, 4.0, 0.7
)
fr = level(mono(loop(load('fridge'))), -31)
X['shop hum'] = np.stack([fr, np.roll(fr, int(0.011 * R))], 1) * W(inside**1.4 * power)
dz = level(mono(loop(load('diesel'))), -19)
X['diesel'] = walls(
    place(
        dz
        * live
        * env((0, 1), (D - 0.05, 1), (D + 0.35, 0.13), (P - 0.1, 0.13), (P + 0.2, 0.45), (G, 0.8), (B, 1)),
        11.4,
        1.3,
        -5.6,
        3.2,
        1.15,
    ),
    420,
    0.55,
)
lk = level(mono(loop(load('leak'))), -24)
X['leak'] = walls(
    place(lk * live * env((0, 1), (D, 1), (D + 0.4, 2.2), (G, 1.2), (B, 1)), 10.95, 0.5, -1.55, 1.7, 1.2),
    700,
    0.3,
)
ch = mono(load('chime'))
i = onset(ch, 0.2)
ding = fade(ch[i : i + int(1.15 * R)], 0.002, 0.3)
ding = level(ding, -20)
c = np.zeros(N)
for k in range(int(B / 0.92)):
    c += put(ding, 0.2 + k * 0.92)
X['chime'] = walls(
    place(c * live * env((0, 1), (D, 1), (D + 0.3, 1.4), (B, 1.2)), 6.9, 1.1, -7.0, 1.7, 1.25), 1300, 0.3
)


def cuts(n, least, length):
    a = mono(load(n))
    e = np.abs(a)
    e = sosfiltfilt(butter(2, 28, 'low', fs=R, output='sos'), e)
    p, _ = find_peaks(e, height=0.22 * e.max(), distance=int(least * R))
    r = []
    for q in p:
        i = max(0, q - int(0.06 * R))
        s = a[i : i + int(length * R)]
        if len(s) == int(length * R):
            r.append(peak(fade(s, 0.01, 0.12)))
    return r


bank = [cuts('stepsout', 0.42, 0.4), cuts('stepsout', 0.42, 0.4), cuts('stepsin', 0.4, 0.38)]
run = cuts('stepsrun', 0.22, 0.3)
print('step takes', [len(b) for b in bank], len(run), 'footfalls', len(C['feet']))
st = np.zeros((N, 2))
last = -1
for k, (at, v, where) in enumerate(C['feet']):
    if at < 0.6:
        continue
    b = run if v > 2.9 else bank[where]
    j = int(rng.integers(len(b)))
    j = (j + 1) % len(b) if j == last else j
    last = j
    s = b[j] * (0.62 if v > 2.9 else 0.12 + 0.055 * min(v, 2)) * (0.8 + 0.4 * rng.random())
    p = 0.16 * (-1) ** k
    st += put(np.stack([s * (1 - p), s * (1 + p)], 1), at, int(0.06 * R))
X['steps'] = st * W(outside) + room(st * W(inside), 0.34, 0.3)
pant = level(filt(mono(load('panting')), 160, 'high'), -24)[int(1.7 * R) : int(5.4 * R)]
calm = level(filt(mono(load('breath')), 200, 'high'), -34)
br = (
    loop(calm)
    * env(
        (0, 0),
        (0.6, 0),
        (1, 0.55),
        (20, 0.5),
        (30, 0.8),
        (34, 0.5),
        (50, 0.9),
        (56, 0.6),
        (61, 1.3),
        (65, 1),
        (67, 0),
    )
    + put(fade(pant, 0.3, 0.2), 67.3) * env((0, 0.8), (D, 0.8), (D + 0.3, 0.62), (P, 0.62), (71.3, 0.7))
    + put(fade(pant, 0.02, 0.02), 71.45) * env((0, 1.4), (B, 1.4), (B + 0.01, 0))
)
hurt = level(filt(mono(load('hurt')), 150, 'high'), -24)
br += put(hurt[: int((L - 75.6) * R)], 75.6) * env((0, 0), (75.6, 0), (76.4, 1), (L, 1))
X['breath'] = np.stack([br, br], 1)


def cue(n, at, db, x, y, z, ref=4.0, roll=0.7, k=0.12, head=None, cut=None):
    a = mono(load(n))
    a = a[: int(cut * R)] if cut else a
    a = fade(peak(a, 10 ** (db / 20)), 0.002, 0.15)
    return place(put(a, at, onset(a, k) if head is None else int(head * R)), x, y, z, ref, roll)


X['zap 1'] = cue('arc', 11.62, -15, -0.95, 4.4, 0, 3, cut=1.4)
X['power'] = walls(cue('powerdown', D, -7, -3, 2.2, -9.2, 6), 6000, 1.0)
X['sparks'] = cue('arc', S, -5, -0.95, 4.4, 0, 6) + cue('arc', S + 0.42, -8, -0.95, 4.4, 0, 6)
X['ignite'] = cue('whoosh', G, -4, 2.5, 0.3, -0.6, 8)
fire = loop(load('fire'))
rr = loop(load('roar'))
e = env(
    (0, 0), (G, 0), (G + 0.5, 0.35), (H, 0.8), (B, 1), (B + 0.4, 1.5), (77, 1.15), (L - 0.01, 1.05), (L, 0)
)
X['fire'] = (level(fire, -21) + 0.7 * level(rr, -23)) * W(e)
bm = load('boom')
X['boom'] = put(peak(fade(bm, 0.0005, 0.5), 1.25), B + 0.03, onset(bm, 0.25))
q = np.maximum(0, t - B - 0.03)
sub = np.sin(2 * np.pi * (33 * q + 10 * (1 - np.exp(-6 * q)))) * np.exp(-2.0 * q) * (q > 0) * 0.62
X['sub'] = np.stack([sub, sub], 1)
X['glass'] = cue('glass', B + 0.07, -3, -3, 1.6, -9.0, 8)
X['fall'] = put(peak(load('fall'), 0.85), B + 0.78, onset(load('fall'), 0.3))
db = load('debris')
X['debris'] = put(peak(fade(db, 0.05, 0.6), 0.42), B + 1.35, onset(db, 0.2)) + put(
    peak(fade(db[int(0.4 * R) : int(3 * R)], 0.02, 0.8), 0.16), 79.05
)


def line(n, db, squeeze=0.22, pace=1, take=None):
    a = mono(load('voice/' + n, pace))
    k = int(0.02 * R)
    e = np.sqrt(np.add.reduceat(a**2, np.arange(0, len(a), k)) / k)
    on = np.flatnonzero(e > 0.045 * e.max())
    seg = []
    s = p = on[0]
    for z in on[1:]:
        if z - p > 7:
            seg.append((s, p))
            s = z
        p = z
    seg.append((s, p))
    seg = [x for x in seg if x[1] - x[0] > 5][:take]
    o = []
    end = None
    for j, (s, p) in enumerate(seg):
        gap = (
            0
            if end is None
            else min((s - end) * 0.02, squeeze if not isinstance(squeeze, list) else squeeze[j - 1])
        )
        if end is not None:
            o.append(np.zeros(int(max(0, gap - 0.05) * R)))
        o.append(fade(a[max(0, s * k - int(0.03 * R)) : p * k + int(0.09 * R)], 0.012, 0.07))
        end = p
    a = np.concatenate(o)
    a = filt(a, 85, 'high')
    a = level(a, -20)
    m = 0.3
    a = np.tanh(a / m * 1.15) * m
    return level(a, db)


def radio(a, noise=0.012, lo=420, hi=2900, drive=3.2):
    n = len(a)
    a = filt(filt(a, lo, 'high', 4), hi, 'low', 4)
    a = np.tanh(peak(a) * drive)
    a = a + noise * 8 * filt(filt(rng.standard_normal(n), 700, 'high'), 3000) * 0.35
    return a


sq = mono(load('squelch'))
sq = fade(sq[int(0.72 * R) : int(0.98 * R)], 0.003, 0.04)


def call(n, at, db, **k):
    a = level(radio(line(n, -20, **k)), db)
    s = level(sq, db - 7)
    g = int(0.03 * R)
    a = np.concatenate([s, a, s[: int(0.13 * R)]])
    print(f'{n} {at:.2f}-{at + len(a) / R:.2f}')
    return put(np.stack([a * 0.92, a * 1.06], 1), at - len(s) / R)


def say(n, at, db, **k):
    a = line(n, db, **k)
    print(f'{n} {at:.2f}-{at + len(a) / R:.2f}')
    return put(np.stack([a, a], 1), at)


X['radio'] = call('dispatch-1', 0.86, -21, squeeze=[0.13, 0.15], pace=1.13) + call(
    'dispatch-2', 5.28, -21, squeeze=0.2, pace=1.06
)
yard = lambda a, w: room(a, 0.9, w, 2600, 0.045)
hot = lambda a: room(a, 0.42, 0.42, 3800, 0.01)
X['voice'] = (
    yard(say('deputy-1-on-my-way', 8.0, -20), 0.05)
    + yard(say('deputy-2-hello', 20.6, -18.5, take=1), 0.07)
    + yard(say('deputy-3-keys', 21.85, -17.5), 0.05)
    + yard(say('deputy-4-leaking', 28.95, -16), 0.2)
    + hot(say('deputy-5-sheriffs-office', 41.0, -16.5))
    + hot(say('deputy-6-coffee', 47.25, -21))
    + hot(say('deputy-7-the-light', 60.7, -20.5))
    + say('deputy-8-send-fire', 64.45, -15)
)


def phone(n, at, db):
    a = level(radio(line(n, -20), 0.02, 520, 3300, 2.2), db)
    print(f'{n} {at:.2f}-{at + len(a) / R:.2f}')
    return place(put(a, at), -8.0, 1.0, -11.9, 1.3, 0.55)


X['phone'] = hot(phone('phone-1', 51.3, -19.5))
p2 = phone('phone-2', 78.75, -15.5)
X['voice after'] = room(p2, 0.5, 0.35, 3000)

stems = {k: v for k, v in X.items()}
bed = sum((v for k, v in X.items() if k not in ('voice', 'radio', 'phone', 'voice after')))
talk = X['voice'] + X['radio'] + X['phone']
v = np.abs(talk).max(1)
v = np.sqrt(sosfiltfilt(butter(1, 3, 'low', fs=R, output='sos'), v**2).clip(0))
duck = 1 - 0.5 * np.clip(v / 0.05, 0, 1)
duck = np.where(t < T['run'] + 3.4, duck, 1)
mix = bed * W(duck) + talk
b = B + 0.1
u = np.clip((t - b) / 5.0, 0, 1)
dull = filt(mix, 430) * 1.2
half = filt(mix, 1700)
a = np.clip(u * 2.2, 0, 1)
wide = np.clip((u - 0.4) / 0.6, 0, 1)
deaf = (dull * W(1 - a) + half * W(a)) * W(1 - 0.8 * wide) + mix * W(0.8 * wide)
w = np.clip((t - b) / 0.1, 0, 1)
mix = mix * W(1 - w) + deaf * W(w) + X['voice after'] * 0.9
q = np.maximum(0, t - b)
ring = (
    (
        np.sin(2 * np.pi * 4180 * t)
        + 0.6 * np.sin(2 * np.pi * 4196 * t + 1)
        + 0.35 * np.sin(2 * np.pi * 6270 * t)
    )
    * 0.03
    * np.exp(-q * 0.55)
    * np.clip(q * 5, 0, 1)
)
mix += W(ring) * np.array([1, 0.8])
mix = filt(mix, 55, 'high')
drive = env((0, 1.25), (B, 1.25), (B + 0.03, 2.4), (B + 0.8, 1.6), (76.5, 1.3), (L, 1.3))
mix = np.tanh(mix * W(drive) * 1.15) * 0.92
for x, y in [(0.6, 0.72), (75.68, 75.78), (78.3, 78.38), (80.42, 80.54), (81.5, 81.64), (81.95, 82.2)]:
    i = int(x * R)
    while i < y * R:
        n = int(rng.uniform(0.012, 0.04) * R)
        k = rng.random()
        s = mix[i : i + n]
        if k < 0.4:
            mix[i : i + n] = 0
        elif k < 0.75:
            g = max(1, n // 4)
            mix[i : i + n] = np.tile(s[:g], (5, 1))[:n]
        else:
            mix[i : i + n] = np.round(s * 6) / 6 * 0.8
        i += n
mix[: int(0.58 * R)] = 0
mix[int(L * R) :] = 0
bp = load('beep')
mix += put(peak(bp[: int(1.3 * R)], 0.2), 0.12, onset(bp, 0.3))

Y = {}
k = env((0, 0), (F - 0.02, 0), (F + 1.6, 0.8), (F + 7, 1), (O - 0.02, 0.85), (O, 0))
Y['fire'] = level(fire[::-1] * 0 + np.roll(fire, int(7 * R), 0), -27) * W(k)
dr = load('drone')[int(0.5 * R) : int(14 * R)]
e = np.sqrt(
    sosfiltfilt(butter(1, 0.5, 'low', fs=R, output='sos'), np.pad((dr**2).mean(1), R, 'edge'))[R:-R].clip(
        1e-09
    )
)
Y['drone'] = level(dr / W(e), -20)
n = len(Y['drone'])
Y['drone'] = put(Y['drone'], F + 0.1) * W(
    env(
        (0, 0),
        (F, 0),
        (F + 2, 0.32),
        (86.0, 0.45),
        (86.3, 0.34),
        (89.3, 0.38),
        (90.5, 0.7),
        (93.6, 1.05),
        (93.72, 0.55),
        (O - 0.02, 1.7),
        (O, 0),
    )
)
Y['low'] = np.stack(
    [np.sin(2 * np.pi * 41 * t) * 0.05 * env((0, 0), (F + 5, 0), (O - 0.05, 1.3), (O, 0))] * 2, 1
)
Y['radio'] = room(filt(call('dispatch-3', 86.25, -16.5, squeeze=0.75), 3400), 0.5, 0.18, 2600)
sv = fade(mono(load('servo'))[int(0.35 * R) : int(3.6 * R)], 0.5, 0.7)
sv = level(sv, -26) * np.interp(np.arange(int(3.25 * R)) / R, [0, 1.55, 3.2], [0.7, 1.15, 0.7])
p = env((0, -0.35), (F + 6.2, -0.35), (F + 9.3, 0.05))
s = put(sv, F + 6.15)
Y['servo'] = np.stack([s * (1 - p), s * (1 + p)], 1)
ck = fade(load('click'), 0.003, 1.1)
ck = level(ck, -29)
Y['click'] = put(ck, 93.72, onset(ck, 0.3))
pc = mono(load('powerdown'))
i = onset(pc, 0.3)
tick = peak(fade(filt(pc[i : i + int(0.05 * R)], 900, 'high'), 0.0005, 0.03), 0.34)
Y['tick'] = put(np.stack([tick, tick], 1), 93.72)
hiss = level(filt(filt(rng.standard_normal((N, 2)), 500, 'high'), 5200), -47)
Y['tape'] = hiss * W(
    env((0, 0), (93.8, 0), (94.3, 1), (O, 1.3), (T['end'] - 0.25, 1.3), (T['end'] - 0.05, 0))
)
stems.update({'last ' + a: b for a, b in Y.items()})
mix += np.tanh(sum(Y.values()) * 1.6) * 0.9
g = int(0.03 * R)
mix[-g:] *= np.linspace(1, 0, g)[:, None]
mix *= 0.89 / np.abs(mix).max()
if len(sys.argv) > 3:
    print('dB each second'.ljust(12), ' '.join((f'{i:3d}' for i in range(0, 98, 3))))
    for k, v in list(stems.items()) + [('MIX', mix)]:
        print(
            k[:12].ljust(12),
            ' '.join(
                (
                    f'{max(-99, 20 * np.log10(np.sqrt((v[i * R:(i + 3) * R] ** 2).mean()) + 1e-09)):3.0f}'
                    for i in range(0, 98, 3)
                )
            ),
        )
subprocess.run(
    [
        'ffmpeg',
        '-y',
        '-v',
        'error',
        '-f',
        'f64le',
        '-ar',
        str(R),
        '-ac',
        '2',
        '-i',
        '-',
        '-c:a',
        'pcm_s24le',
        out,
    ],
    input=mix.astype('<f8').tobytes(),
    check=True,
)
