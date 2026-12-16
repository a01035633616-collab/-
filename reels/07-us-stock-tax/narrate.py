"""Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-SunHiNeural")
RATE = os.environ.get("RATE", "+36%")
PITCH = os.environ.get("PITCH", "+6Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    # scene 1 — quiz
    ("s1a", "미국주식 이백오십 수익 중이면?", "미국주식 *+250만* 수익 중"),
    ("s1b", "팔고 다시 사면 세금은? 찍어!", "팔고 바로 다시 사면 세금? *댓글로!* ✍️"),
    # scene 2 — reveal
    ("s2a", "정답 일 번, 영 원!", "정답 ① 세금 *0원*!!"),
    ("s2b", "공제 이백오십, 안 쓰면 소멸!", "250만 공제, *안 쓰면 소멸* 🔥"),
    # scene 3 — why
    ("s3a", "주식은 그대로, 매수가만 올라가서", "주식은 그대로, *매수가만 ↑*"),
    ("s3b", "나중 세금 최대 오십오만 줄어! 헐!", "나중 세금 *최대 55만 원 ↓* 🤯"),
    # scene 4 — bonus + rules
    ("c1", "손실 종목도 팔았다 다시 사면 퉁!", "손실 종목도 *팔았다 다시 사기* → 퉁!"),
    ("c2", "이십팔일 전에!", "*12/28* 전 매도"),
    # scene 5 — CTA
    ("w1", "매년 반복! 저장 꾹!", "*매년 반복* · 저장 📌"),
]
GAP = 0.08         # pause between lines in a scene
SCENE_GAP = 0.22   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 0.8         # hold after the last line
HOLD = {"s1b": .65, "s2a": .3, "s2b": .2, "s3b": .3, "c2": .2}  # extra beat after punchlines


def dur(path):
    return float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).decode())


async def tts(text, path):
    c = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, proxy=os.environ.get("HTTPS_PROXY"))
    await c.save(path)


def trim(src, dst):
    # cut leading/trailing silence so lines snap together
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af",
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse",
        "-ar", "44100", "-ac", "1", dst])


async def main():
    os.makedirs(TMP, exist_ok=True)
    await asyncio.gather(*[tts(t, os.path.join(TMP, f"{i}.mp3")) for i, t, _ in LINES])
    t, prev_scene, lines, inputs, delays = LEAD, None, [], [], []
    for k, (cid, _, sub) in enumerate(LINES):
        wav = os.path.join(TMP, f"{cid}.wav")
        trim(os.path.join(TMP, f"{cid}.mp3"), wav)
        scene = cid[:2] if cid.startswith("s") else {"c": "s4", "w": "s5"}[cid[0]]
        if prev_scene and scene != prev_scene:
            t += SCENE_GAP
        d = dur(wav)
        lines.append({"id": cid, "scene": scene, "start": round(t, 3), "end": round(t + d, 3), "sub": sub})
        inputs.append(wav); delays.append(t)
        t += d + GAP + HOLD.get(cid, 0)
        prev_scene = scene
    total = round(t - GAP + TAIL, 2)

    # SFX events: (time, kind)
    cue = {l["id"]: l["start"] for l in lines}
    scene_starts = sorted({l["scene"]: l["start"] for l in reversed(lines)}.values())
    sfx = [(s - 0.12, "whoosh") for s in scene_starts[1:]]
    end = {l["id"]: l["end"] for l in lines}
    sfx += [(0.0, "pop"), (end["s1b"] - .6, "tick"), (end["s1b"] - .35, "tick"), (end["s1b"] - .1, "tick"),
            (end["s1b"] + .3, "stamp"), (cue["s2a"] + .9, "cash"), (cue["s2b"] + .3, "buzz"),
            (cue["s3a"] + .3, "tick"), (cue["s3a"] + .9, "tick"), (cue["s3b"], "boom"), (cue["s3b"] + .9, "stamp"),
            (cue["c1"], "tick"), (cue["c2"], "buzz"), (end["c2"] + .1, "tick"), (end["c2"] + .35, "tick"),
            (cue["w1"], "pop"), (end["w1"] - .3, "stamp")]
    synth = {
        "siren":  "aevalsrc='0.45*sin(2*PI*(900+400*gte(mod(t,0.3),0.15))*t)*(1-t/0.9)':d=0.9",
        "pop":    "aevalsrc='0.5*sin(2*PI*(500+3000*t)*t)*exp(-30*t)':d=0.12",
        "tick":   "aevalsrc='0.35*sin(2*PI*1600*t)*exp(-40*t)+0.25*sin(2*PI*2400*t)*exp(-50*t)':d=0.12",
        "whoosh": "anoisesrc=d=0.35:c=pink:a=0.5,bandpass=f=1800:w=1500,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.17",
        "boom":   "aevalsrc='0.9*sin(2*PI*(120-80*t)*t)*exp(-6*t)':d=0.5",
        "stamp":  "aevalsrc='0.8*sin(2*PI*(180-120*t)*t)*exp(-14*t)+0.25*random(0)*exp(-35*t)':d=0.3",
        "cash":   "aevalsrc='0.35*sin(2*PI*1318*t)*exp(-5*t)+0.3*sin(2*PI*1760*t)*exp(-4*t)*gte(t,0.09)':d=0.9",
        "buzz":   "aevalsrc='0.35*(2*gte(sin(2*PI*140*t),0)-1)*exp(-4*t)':d=0.35",
    }
    for name, src in synth.items():
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", src, "-ar", "44100", "-ac", "1",
                               os.path.join(TMP, f"sfx_{name}.wav")])

    args, parts = ["ffmpeg", "-y", "-loglevel", "error"], []
    allin = [(p, d, 1.0) for p, d in zip(inputs, delays)] + \
            [(os.path.join(TMP, f"sfx_{n}.wav"), max(0, s), 0.55) for s, n in sfx]
    for k, (p, d, vol) in enumerate(allin):
        args += ["-i", p]
        ms = int(d * 1000)
        parts.append(f"[{k}]adelay={ms}|{ms},volume={vol}[a{k}]")
    mix = "".join(f"[a{k}]" for k in range(len(allin)))
    parts.append(f"{mix}amix=inputs={len(allin)}:normalize=0,apad=whole_dur={total},"
                 f"acompressor=threshold=0.5:ratio=3,alimiter=limit=0.95,atrim=0:{total}[out]")
    args += ["-filter_complex", ";".join(parts), "-map", "[out]", "-ar", "44100", "-ac", "2",
             os.path.join(HERE, "out", "narration.wav")]
    subprocess.check_call(args)

    with open(os.path.join(HERE, "timeline.js"), "w") as f:
        f.write("// generated by narrate.py\nwindow.TL = " + json.dumps({"duration": total, "lines": lines}, ensure_ascii=False, indent=1) + ";\n")
    print(f"total {total}s")
    for l in lines:
        print(f"{l['start']:6.2f}-{l['end']:6.2f} {l['id']:4} {l['sub']}")


asyncio.run(main())
