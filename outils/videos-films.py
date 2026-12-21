#!/usr/bin/env python3
"""Vidéos publicitaires COOLESTKIDZ (9:16) à partir des photos des articles."""
# Usage : python3 outils/videos-pub.py <dossier avec img/, fonts/ (TTF Archivo/Inter), meta.json> media logo.png
import json, re, subprocess, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageChops

BASE = sys.argv[1]           # dossier de travail (img/, fonts/, meta.json)
OUT = sys.argv[2]            # dossier de sortie (media/ du site)
LOGO = sys.argv[3]           # logo.png
W, H, FPS = 720, 1280, 30

INK = (11, 11, 11); LOGO_BG = (12, 8, 9); BONE = (244, 242, 238); RED = (200, 20, 28); WHITE = (255, 255, 255); MUTE = (110, 106, 100)
F = lambda n, s: ImageFont.truetype(f"{BASE}/fonts/{n}.ttf", s)
ARCH = "archivo-latin-800-normal"; ARCH6 = "archivo-latin-600-normal"; INTER = "inter-latin-500-normal"; INTER6 = "inter-latin-600-normal"

meta = {p["id"]: p for p in json.load(open(f"{BASE}/meta.json"))}
logo = Image.open(LOGO).convert("RGBA")

def clean(t):
    return re.sub(r"[^\x20-\x7E\u00A0-\u017F’–—…]", "", t or "").strip()

def price(n):
    return f"{int(n):,}".replace(",", " ") + " FCFA"

def ease(t):  # easeOutCubic
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3

def tracked(draw, xy, text, font, fill, track=0, anchor="mm"):
    """Texte avec espacement des lettres, centré sur xy."""
    widths = [draw.textlength(c, font=font) for c in text]
    total = sum(widths) + track * (len(text) - 1)
    x = xy[0] - total / 2 if anchor[0] == "m" else xy[0]
    for c, w in zip(text, widths):
        draw.text((x, xy[1]), c, font=font, fill=fill, anchor="l" + anchor[1])
        x += w + track

def wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def alpha_img(im, a):
    if a >= 1: return im
    im = im.copy(); r, g, b, al = im.split(); im.putalpha(al.point(lambda v: int(v * a))); return im

# ---- Pré-calcul des visuels produit : photo fondue sur fond os (effet « multiply ») ----
BOX_W, BOX_H = 620, 760
def product_layer(pid):
    im = Image.open(f"{BASE}/img/{pid}.jpg").convert("RGB")
    im.thumbnail((BOX_W * 1.12, BOX_H * 1.12), Image.LANCZOS)
    bone = Image.new("RGB", im.size, BONE)
    out = ImageChops.multiply(im, bone)
    # Bords adoucis : la photo se fond dans le fond os (pas de rectangle visible)
    from PIL import ImageFilter
    m = Image.new("L", im.size, 0); feather = 44
    ImageDraw.Draw(m).rectangle((feather, feather, im.width - feather, im.height - feather), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(feather / 2))
    base = Image.new("RGB", im.size, BONE); base.paste(out, (0, 0), m)
    return base

def frame_intro(t, title, dur):
    img = Image.new("RGB", (W, H), LOGO_BG); d = ImageDraw.Draw(img)
    a = ease(t / 0.6)
    s = 0.86 + 0.14 * a
    lg = logo.resize((int(250 * s), int(250 * 539 / 459 * s)), Image.LANCZOS)
    img.paste(alpha_img(lg, a), ((W - lg.width) // 2, 430 - lg.height // 2), alpha_img(lg, a))
    a2 = ease((t - 0.35) / 0.5)
    if a2 > 0:
        tracked(d, (W / 2, 640 + 20 * (1 - a2)), "COOLESTKIDZ", F(ARCH, 54), tuple(int(c * a2) for c in WHITE), track=10)
    a3 = ease((t - 0.7) / 0.5)
    if a3 > 0:
        col = tuple(int(LOGO_BG[i] + (RED[i] - LOGO_BG[i]) * a3) for i in range(3))
        tracked(d, (W / 2, 720), title.upper(), F(INTER6, 24), col, track=6)
    return img

def frame_product(t, p, idx, n, prev_layer, layer, dur):
    img = Image.new("RGB", (W, H), BONE); d = ImageDraw.Draw(img)
    # Bandeau haut
    tracked(d, (W / 2, 70), "COOLESTKIDZ", F(ARCH, 26), INK, track=6)
    d.text((W - 48, 70), f"{idx + 1:02d} / {n:02d}", font=F(INTER6, 18), fill=MUTE, anchor="rm")
    # Photo : entrée depuis la droite + zoom lent
    enter = ease(t / 0.45)
    zoom = 1.0 + 0.06 * (t / dur)
    def place(lay, z, xoff):
        w, h = int(lay.width * z / 1.12), int(lay.height * z / 1.12)
        im = lay.resize((w, h), Image.BILINEAR)
        img.paste(im, (int((W - w) / 2 + xoff), int(560 - h / 2)))
    if prev_layer is not None and enter < 1:
        place(prev_layer, 1.06, -W * 0.35 * enter)
        # léger voile pendant la transition
    place(layer, zoom, W * (1 - enter))
    # Texte
    at = ease((t - 0.25) / 0.45)
    if at > 0:
        dy = 26 * (1 - at)
        col = lambda c: tuple(int(BONE[i] + (c[i] - BONE[i]) * at) for i in range(3))
        tracked(d, (W / 2, 1000 + dy), clean(p["brand"]).upper() or "COOLESTKIDZ", F(INTER6, 21), col(RED), track=5)
        lines = wrap(d, clean(p["name"]).upper(), F(ARCH, 50), W - 110)[:2]
        y = 1052 + dy
        for ln in lines:
            d.text((W / 2, y), ln, font=F(ARCH, 50), fill=col(INK), anchor="mm"); y += 54
        d.text((W / 2, y + 10), price(p["price"]), font=F(INTER6, 30), fill=col(INK), anchor="mm")
    # Bande rouge bas
    d.rectangle((0, H - 66, W, H), fill=RED)
    tracked(d, (W / 2, H - 33), "COMMANDE SUR WHATSAPP · +237 690 100 325", F(INTER6, 19), WHITE, track=3)
    return img

def frame_outro(t, dur):
    img = Image.new("RGB", (W, H), LOGO_BG); d = ImageDraw.Draw(img)
    a = ease(t / 0.5)
    lg = logo.resize((190, int(190 * 539 / 459)), Image.LANCZOS)
    img.paste(alpha_img(lg, a), ((W - lg.width) // 2, 300), alpha_img(lg, a))
    fade = lambda c, k: tuple(int(LOGO_BG[i] + (c[i] - LOGO_BG[i]) * ease((t - k) / 0.5)) for i in range(3))
    d.text((W / 2, 610), "WEAR YOUR", font=F(ARCH, 74), fill=fade(WHITE, 0.15), anchor="mm")
    d.text((W / 2, 690), "CULTURE.", font=F(ARCH, 74), fill=fade(RED, 0.3), anchor="mm")
    tracked(d, (W / 2, 820), "COMMANDE SUR WHATSAPP", F(INTER6, 22), fade((190, 186, 180), 0.5), track=5)
    d.text((W / 2, 872), "+237 690 100 325", font=F(ARCH6, 44), fill=fade(WHITE, 0.55), anchor="mm")
    tracked(d, (W / 2, 1120), "COOLESTKIDZ.VERCEL.APP", F(INTER6, 20), fade((150, 146, 140), 0.7), track=4)
    return img

def render(name, title, ids, slide=1.8, intro=1.6, outro=2.6):
    layers = [product_layer(i) for i in ids]
    total = intro + slide * len(ids) + outro
    nframes = int(total * FPS)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p",
           "-profile:v", "main", "-movflags", "+faststart", "-an", f"{OUT}/{name}.mp4"]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    poster = None
    for f in range(nframes):
        t = f / FPS
        if t < intro:
            im = frame_intro(t, title, intro)
        elif t < intro + slide * len(ids):
            k = int((t - intro) // slide); tt = t - intro - k * slide
            im = frame_product(tt, meta[ids[k]], k, len(ids), layers[k - 1] if k else None, layers[k], slide)
            if k == 0 and poster is None and tt > 1.0: poster = im
        else:
            im = frame_outro(t - intro - slide * len(ids), outro)
        ff.stdin.write(im.tobytes())
    ff.stdin.close(); ff.wait()
    poster.save(f"{OUT}/{name}-poster.jpg", quality=86)
    print(name, f"{total:.1f}s", nframes, "images")

VIDEOS = [
    ("film-mon-poison", "Mon Poison · Nouveautés", [37, 35, 34, 33, 32, 31]),
    ("film-signature", "Signature Coolestkidz", [7, 13, 14, 15, 18, 30]),
    ("film-essentiels", "Les essentiels", [36, 19, 17, 16, 10, 23]),
]
only = sys.argv[4:] or [v[0] for v in VIDEOS]
for n, t, ids in VIDEOS:
    if n in only: render(n, t, ids)
