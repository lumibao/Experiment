"""Generates the dithered pixel skies used by Our Little Universe.

Original artwork made from code: each sky is a short column of colour bands with
ordered (Bayer) dithering at the band edges, plus a few single-pixel stars.
Run from the repository root:  python3 scripts/universe/make_sky.py
"""
import random
from pathlib import Path
from PIL import Image

W, H = 60, 120
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
OUT = Path(__file__).resolve().parents[2] / "src" / "universe" / "sky"

def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

SKIES = {
    # bands run from the top row to the bottom row
    "dawn":   (["#0E0A1F", "#140E2E", "#2B1B4A", "#3F2860", "#5B3A6E"], 0),
    "dusk":   (["#07050E", "#0E0A1F", "#1C1338", "#2E1C48", "#3E2456"], 1),
    "amber":  (["#0B0712", "#2E1C2A", "#4A2C36", "#6A3E2C", "#7A4B2E"], 0),
    "garden": (["#07100D", "#13251F", "#1F3F34", "#2E5A4C"], 0),
    "space":  (["#2A2A6B", "#1F1F55", "#101134", "#08081A", "#05050F"], 1),
    "plum":   (["#09050F", "#22112E", "#3A1C4C", "#5A2D5E"], 0),
    "aurora": (["#1B1446", "#4B2C72", "#8A4D7E", "#2A1A4A"], 0),
}
STAR = hexrgb("#FFF8EC")

def build(name, bands, stars_on):
    rnd = random.Random(sum(map(ord, name)))
    cols = [hexrgb(c) for c in bands]
    n = len(cols)
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        t = (y / (H - 1)) * (n - 1)
        lo = min(int(t), n - 2)
        frac = t - lo
        for x in range(W):
            # ordered dither between the two nearest bands
            pick = lo + 1 if frac * 16 > BAYER[y % 4][x % 4] else lo
            px[x, y] = cols[pick]
    if stars_on:
        for _ in range(70):
            x, y = rnd.randrange(W), rnd.randrange(int(H * 0.7))
            px[x, y] = STAR
        for _ in range(5):
            x, y = rnd.randrange(3, W - 3), rnd.randrange(4, int(H * 0.5))
            px[x, y] = STAR
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                px[x + dx, y + dy] = hexrgb("#C9A8F0")
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f"sky-{name}.png", optimize=True)

for name, (bands, stars) in SKIES.items():
    build(name, bands, bool(stars))
print("wrote", len(SKIES), "skies to", OUT)
