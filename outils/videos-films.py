#!/usr/bin/env python3
"""Films COOLESTKIDZ (9:16) : photos fixes, fond accordé à chaque photo, fondus enchaînés.
Usage : python3 videos-films.py <dossier travail : img/, fonts/, meta.json, subs_full.json> <sortie media/> <logo.png>
"""
import json, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

BASE, OUT, LOGO = sys.argv[1], sys.argv[2], sys.argv[3]
W, H, FPS = 720, 1280, 30
FADE = 0.35  # durée des fondus (s)

INK = (11, 11, 11); LOGO_BG = (12, 8, 9); RED = (200, 20, 28); WHITE = (255, 255, 255)
F = lambda n, s: ImageFont.truetype(f"{BASE}/fonts/{n}.ttf", s)
ARCH, ARCH6, INTER6 = "archivo-latin-800-normal", "archivo-latin-600-normal", "inter-latin-600-normal"

meta = {p["id"]: p for p in json.load(open(f"{BASE}/meta.json"))}
subs = {s["id"]: s for s in json.load(open(f"{BASE}/subs_full.json"))}
logo = Image.open(LOGO).convert("RGBA")

def clean(t):
    return re.sub(r"[^\x20-\x7E\u00A0-\u017F’–—…]", "", t or "").strip()

def price(n):
    return f"{int(n):,}".replace(",", " ") + " FCFA"

def tracked(d, xy, text, font, fill, track=0):
    widths = [d.textlength(c, font=font) for c in text]
    x = xy[0] - (sum(widths) + track * (len(text) - 1)) / 2
    for c, w in zip(text, widths):
        d.text((x, xy[1]), c, font=font, fill=fill, anchor="lm"); x += w + track

def wrap(d, text, font, maxw):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def border_color(im):
    """Couleur médiane du pourtour de la photo : le fond de la diapositive s'y accorde."""
    w, h = im.size; px = []
    for x in range(0, w, 4): px += [im.getpixel((x, 2)), im.getpixel((x, h - 3))]
    for y in range(0, h, 4): px += [im.getpixel((2, y)), im.getpixel((w - 3, y))]
    return tuple(sorted(p[i] for p in px)[len(px) // 2] for i in range(3))

def is_dark(c):
    return sum(c) / 3 < 110

# ---------- Diapositives (images fixes) ----------
def slide_product(pid, idx, n):
    im = Image.open(f"{BASE}/img/{pid}.jpg").convert("RGB")
    bg = border_color(im)
    im.thumbnail((640, 800), Image.LANCZOS)
    s = Image.new("RGB", (W, H), bg); d = ImageDraw.Draw(s)
    s.paste(im, ((W - im.width) // 2, 560 - im.height // 2))
    p = meta[pid]; fg = WHITE if is_dark(bg) else INK
    tracked(d, (W / 2, 70), "COOLESTKIDZ", F(ARCH, 26), fg, track=6)
    if n: d.text((W - 48, 70), f"{idx + 1:02d} / {n:02d}", font=F(INTER6, 18), fill=fg, anchor="rm")
    tracked(d, (W / 2, 1005), (clean(p["brand"]) or "COOLESTKIDZ").upper(), F(INTER6, 21), RED, track=5)
    y = 1056
    for ln in wrap(d, clean(p["name"]).upper(), F(ARCH, 48), W - 110)[:2]:
        d.text((W / 2, y), ln, font=F(ARCH, 48), fill=fg, anchor="mm"); y += 52
    d.text((W / 2, y + 8), price(p["price"]), font=F(INTER6, 30), fill=fg, anchor="mm")
    d.rectangle((0, H - 66, W, H), fill=RED)
    tracked(d, (W / 2, H - 33), "COMMANDE SUR WHATSAPP · +237 695 149 577", F(INTER6, 19), WHITE, track=3)
    return s

def slide_intro(title):
    s = Image.new("RGB", (W, H), LOGO_BG); d = ImageDraw.Draw(s)
    lg = logo.resize((250, int(250 * 539 / 459)), Image.LANCZOS)
    s.paste(lg, ((W - lg.width) // 2, 430 - lg.height // 2), lg)
    tracked(d, (W / 2, 640), "COOLESTKIDZ", F(ARCH, 54), WHITE, track=10)
    tracked(d, (W / 2, 720), title.upper(), F(INTER6, 24), RED, track=6)
    return s

def slide_subbrand(sid):
    sb = subs[sid]
    s = Image.new("RGB", (W, H), LOGO_BG); d = ImageDraw.Draw(s)
    try:
        im = Image.open(f"{BASE}/img/sb{sid}.jpg").convert("RGB")
        im.thumbnail((520, 640), Image.LANCZOS)
        s.paste(im, ((W - im.width) // 2, 120))
        top = 120 + im.height + 70
    except FileNotFoundError:
        top = 480
    tracked(d, (W / 2, top), "SOUS-MARQUE", F(INTER6, 22), RED, track=6)
    d.text((W / 2, top + 66), clean(sb["name"]).upper(), font=F(ARCH, 76), fill=WHITE, anchor="mm")
    desc = clean(sb.get("description")) or "Une ligne de la maison COOLESTKIDZ."
    desc = desc[0].upper() + desc[1:]
    y = top + 140
    for ln in wrap(d, desc, F(INTER6, 24), W - 140)[:4]:
        d.text((W / 2, y), ln, font=F(INTER6, 24), fill=(205, 200, 194), anchor="mm"); y += 34
    return s

def slide_outro():
    s = Image.new("RGB", (W, H), LOGO_BG); d = ImageDraw.Draw(s)
    lg = logo.resize((190, int(190 * 539 / 459)), Image.LANCZOS)
    s.paste(lg, ((W - lg.width) // 2, 300), lg)
    d.text((W / 2, 610), "WEAR YOUR", font=F(ARCH, 74), fill=WHITE, anchor="mm")
    d.text((W / 2, 690), "CULTURE.", font=F(ARCH, 74), fill=RED, anchor="mm")
    tracked(d, (W / 2, 820), "COMMANDE SUR WHATSAPP", F(INTER6, 22), (190, 186, 180), track=5)
    d.text((W / 2, 872), "+237 695 149 577", font=F(ARCH6, 44), fill=WHITE, anchor="mm")
    tracked(d, (W / 2, 1120), "COOLESTKIDZ.VERCEL.APP", F(INTER6, 20), (150, 146, 140), track=4)
    return s

# ---------- Montage : chaque diapositive reste fixe, fondu enchaîné entre deux ----------
def render(name, slides, poster_index=1):
    """slides : liste de (image, durée en s)."""
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-tune", "stillimage", "-pix_fmt", "yuv420p",
           "-profile:v", "main", "-movflags", "+faststart", "-an", f"{OUT}/{name}.mp4"]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    total = 0
    for i, (img, dur) in enumerate(slides):
        nf = int(round(dur * FPS)); fade = int(FADE * FPS) if i else 0
        prev = slides[i - 1][0] if i else None
        raw = img.tobytes()
        for f in range(nf):
            if f < fade:
                ff.stdin.write(Image.blend(prev, img, (f + 1) / (fade + 1)).tobytes())
            else:
                ff.stdin.write(raw)
        total += dur
    ff.stdin.close(); ff.wait()
    slides[poster_index][0].save(f"{OUT}/{name}-poster.jpg", quality=86)
    print(name, f"{total:.1f}s")

# 1) Collection : une seule vidéo pour les pièces phares
COLL = [37, 34, 31, 33, 35, 7, 13, 14, 18, 15, 36, 17]
render("film-collection",
       [(slide_intro("La collection"), 1.8)]
       + [(slide_product(pid, i, len(COLL)), 1.6) for i, pid in enumerate(COLL)]
       + [(slide_outro(), 2.8)])

# 2) Sous-marques : écran titre puis articles de chaque ligne
SB = [(2, [37, 34, 31], 1.6), (7, [23, 22, 21, 28, 27, 26, 25, 24], 1.3), (3, [10], 1.8)]
sl = [(slide_intro("Les sous-marques"), 1.8)]
for sid, pids, dur in SB:
    sl.append((slide_subbrand(sid), 2.4))
    sl += [(slide_product(pid, i, len(pids)), dur) for i, pid in enumerate(pids)]
sl.append((slide_outro(), 2.8))
render("film-sous-marques", sl)
