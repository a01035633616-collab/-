"""부동산 링 고정 캐릭터: 심판 (referee). Reusable across episodes.

draw_referee(fr, t, pose, x, foot_y, scale) -- poses: idle, whistle, call, hands_up, cheer
speech(fr, txt, x, y, a) -- speech bubble
"""
import math
from PIL import Image, ImageDraw
from lib3 import font, paste, text_img, INK, WHITE, RED, SS

SKIN = (255, 222, 190)
_cache = {}


def _sprite(pose, phase=0):
    key = (pose, phase)
    if key in _cache:
        return _cache[key]
    s = SS
    Wc, Hc = 340 * s, 440 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx = 170

    def R(*v):
        return tuple(int(x * s) for x in v)

    # legs + shoes
    for lx in (-26, 26):
        d.rounded_rectangle(R(cx + lx - 16, 330, cx + lx + 16, 410), 8 * s, fill=(35, 35, 45), outline=INK, width=3 * s)
        d.ellipse(R(cx + lx - 30, 396, cx + lx + 26, 426), fill=(20, 20, 25), outline=INK, width=3 * s)
    # arms (behind body when down)
    def arm(side, up, wave=0):
        sx = cx + side * 70
        if up:
            ex, ey = sx + side * (18 + wave), 95
        else:
            ex, ey = sx + side * 26, 300
        d.line(R(sx, 205, ex, ey), fill=(240, 240, 240), width=26 * s)
        d.line(R(sx, 205, ex, ey), fill=INK, width=3 * s)
        d.ellipse(R(ex - 17, ey - 17, ex + 17, ey + 17), fill=SKIN, outline=INK, width=4 * s)
    left_up = pose in ("hands_up", "cheer")
    right_up = pose in ("call", "hands_up", "cheer")
    wv = (8 if phase else -8) if pose == "cheer" else 0
    arm(-1, left_up, wv)
    arm(1, right_up, -wv)
    # striped shirt body
    body = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    bd.rounded_rectangle(R(cx - 78, 190, cx + 78, 340), 26 * s, fill=WHITE)
    for k in range(-60, 70, 30):
        bd.rectangle(R(cx + k - 7, 190, cx + k + 7, 340), fill=(25, 25, 30))
    mask = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(mask).rounded_rectangle(R(cx - 78, 190, cx + 78, 340), 26 * s, fill=255)
    body.putalpha(mask)
    im.alpha_composite(body)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 78, 190, cx + 78, 340), 26 * s, outline=INK, width=6 * s)
    # name tag
    d.rounded_rectangle(R(cx - 40, 268, cx + 40, 302), 8 * s, fill=(255, 215, 70), outline=INK, width=3 * s)
    d.text((cx * s, 285 * s), "심판", font=font(24 * s), fill=INK, anchor="mm")
    # bow tie
    d.polygon(R(cx, 196, cx - 24, 184, cx - 24, 210), fill=(200, 30, 40), outline=INK)
    d.polygon(R(cx, 196, cx + 24, 184, cx + 24, 210), fill=(200, 30, 40), outline=INK)
    # head
    d.ellipse(R(cx - 58, 70, cx + 58, 190), fill=SKIN, outline=INK, width=6 * s)
    # cap
    d.chord(R(cx - 58, 58, cx + 58, 150), 180, 360, fill=(25, 25, 30), outline=INK, width=5 * s)
    d.rounded_rectangle(R(cx - 10, 96, cx + 78, 112), 8 * s, fill=(25, 25, 30), outline=INK, width=3 * s)
    d.text((cx * s, 84 * s), "REF", font=font(18 * s), fill=(255, 215, 70), anchor="mm")
    # face
    for ex in (-22, 22):
        if pose in ("hands_up", "cheer"):
            d.arc(R(cx + ex - 12, 122, cx + ex + 12, 142), 200, 340, fill=INK, width=6 * s)
        else:
            d.ellipse(R(cx + ex - 7, 124, cx + ex + 7, 140), fill=INK)
    for ex in (-38, 38):
        d.ellipse(R(cx + ex - 11, 148, cx + ex + 11, 160), fill=(255, 150, 150))
    if pose in ("whistle", "call"):
        d.ellipse(R(cx - 10, 152, cx + 10, 172), fill=(120, 40, 40), outline=INK, width=3 * s)
        d.rounded_rectangle(R(cx + 2, 154, cx + 40, 172), 6 * s, fill=(200, 200, 210), outline=INK, width=3 * s)
        d.line(R(cx + 30, 172, cx + 10, 196), fill=(220, 40, 40), width=3 * s)
    elif pose in ("hands_up", "cheer"):
        d.chord(R(cx - 24, 146, cx + 24, 180), 0, 180, fill=(140, 30, 40), outline=INK, width=4 * s)
    else:
        d.arc(R(cx - 20, 146, cx + 20, 172), 20, 160, fill=INK, width=5 * s)
    im = im.resize((340, 440), Image.LANCZOS)
    _cache[key] = im
    return im


def draw_referee(fr, t, pose="idle", x=540, foot_y=1440, scale=1.0, alpha=1.0):
    phase = int(t * 6) % 2 if pose == "cheer" else 0
    bob = 6 * math.sin(t * 6) if pose == "idle" else (10 * abs(math.sin(t * 10)) if pose == "cheer" else 0)
    sp = _sprite(pose, phase)
    paste(fr, sp, x, foot_y - 220 * scale - bob, scale, alpha)
    if pose in ("whistle", "call"):   # whistle sound lines
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
        dd = ImageDraw.Draw(lay)
        hx, hy = x + 45 * scale, foot_y - 270 * scale
        for i in range(3):
            r = 20 + i * 16 + 10 * ((t * 8) % 1)
            dd.arc((hx - r, hy - r, hx + r, hy + r), -40, 40, fill=(255, 255, 255, 200), width=5)
        fr.alpha_composite(lay)


def speech(fr, txt, x, y, a=1.0, size=62, col=RED):
    if a <= 0:
        return
    im = text_img(txt, size, fill=col, shadow=False)
    w, h = im.width - size * 0.4 + 30, size * 1.25 + 26
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
    dd = ImageDraw.Draw(lay)
    dd.rounded_rectangle((x - w / 2, y - h / 2, x + w / 2, y + h / 2), 24, fill=(255, 255, 255, int(245 * a)), outline=(20, 18, 26, int(255 * a)), width=5)
    dd.polygon([(x - 18, y + h / 2 - 2), (x + 18, y + h / 2 - 2), (x, y + h / 2 + 26)], fill=(255, 255, 255, int(245 * a)))
    fr.alpha_composite(lay)
    paste(fr, im, x, y, 1, a)
