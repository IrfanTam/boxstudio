"""Membuat src/fogra39.js dari profil FOGRA39L_coated.icc (paket colord-data, lisensi CC0).
Pakai: python3 build/profil-warna.py FOGRA39L_coated.icc"""
import base64, sys, zlib
from PIL import Image, ImageCms as C
F = sys.argv[1]
cmyk, rgb = C.getOpenProfile(F), C.createProfile('sRGB')
flags = C.Flags.BLACKPOINTCOMPENSATION | C.Flags.HIGHRESPRECALC  # kolorimetri relatif
to = C.buildTransform(rgb, cmyk, 'RGB', 'CMYK', 1, flags)
back = C.buildTransform(cmyk, rgb, 'CMYK', 'RGB', 1, flags)
def run(t, data, mode):
    im = Image.frombytes(mode, (len(data) // len(mode), 1), bytes(data))
    return C.applyTransform(im, t).tobytes()
def grid(n):
    s = [round(i * 255 / (n - 1)) for i in range(n)]
    return [v for r in s for g in s for b in s for v in (r, g, b)]
gray = run(back, [v for k in range(256) for v in (0, 0, 0, k)], 'CMYK')[1::3]
b64 = lambda b: base64.b64encode(b).decode()
black = bytes(255 if v <= gray[255] else min(range(256), key=lambda k: abs(gray[k] - v)) for v in range(256))
with open('src/fogra39.js', 'w') as f:
    f.write('// Dibuat oleh build/profil-warna.py dari FOGRA39L_coated.icc (CC0). Jangan diubah dengan tangan.\n')
    f.write(f"export const TO_CMYK = '{b64(run(to, grid(33), 'RGB'))}';\n")
    f.write(f"export const PRINTED = '{b64(run(back, run(to, grid(17), 'RGB'), 'CMYK'))}';\n")
    f.write(f"export const BLACK = '{b64(black)}';\n")
    f.write(f"export const PROFILE = '{b64(zlib.compress(open(F, 'rb').read(), 9))}';\n")
