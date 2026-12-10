"""Suoni delle notifiche Android, sintetizzati (nessun file di terzi, nessuna licenza).

Android non permette a un'app di regolare il volume di una notifica: si può solo scegliere il suono.
Per questo ogni suono esiste in tre intensità (basso, medio, alto). Uso: python scripts/build-sounds.py
"""

import math
import os
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'app', 'src', 'main', 'res', 'raw')


def tone(buf, freq, start, dur, shape):
    first, n = int(start * RATE), int(dur * RATE)
    attack = int(0.012 * RATE)
    for i in range(n):
        # attacco breve e coda che sfuma: niente schiocchi
        env = min(1.0, i / attack) * math.exp(-3.5 * i / n) * min(1.0, (n - i) / attack)
        s = math.sin(2 * math.pi * freq * i / RATE)
        if shape == 'beep':
            # quasi quadra ma più morbida: si sente anche in palestra
            s = (s + math.sin(6 * math.pi * freq * i / RATE) / 3) * 1.06
        buf[first + i] += s * env


def save(name, notes, shape, level, length):
    buf = [0.0] * int(length * RATE)
    for freq, start, dur in notes:
        tone(buf, freq, start, dur, shape)
    peak = max(abs(v) for v in buf) or 1
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(v / peak * level * 32767)) for v in buf))


os.makedirs(OUT, exist_ok=True)
# fine recupero: i tre bip dell'app
for i, level in enumerate((0.09, 0.28, 0.95), 1):
    save(f'flex_rest_{i}', [(880, 0, 0.16), (880, 0.22, 0.16), (1175, 0.44, 0.32)], 'beep', level, 0.8)
# promemoria e obiettivi: due note morbide
for i, level in enumerate((0.09, 0.28, 0.9), 1):
    save(f'flex_note_{i}', [(784, 0, 0.2), (1047, 0.12, 0.36)], 'soft', level, 0.5)
print('suoni scritti in', os.path.normpath(OUT))
