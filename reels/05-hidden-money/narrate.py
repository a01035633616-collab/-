"""Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-SunHiNeural")
RATE = os.environ.get("RATE", "+32%")
PITCH = os.environ.get("PITCH", "+6Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    # scene 1 — hook
    ("s1a", "스크롤 멈춰!", "🚨 스크롤 멈춰!"),
    ("s1b", "주인 없는 돈 십사조 원! 내 돈도 있을 수도?", "주인 없는 돈 *14조 원*, 내 돈도?! 😱"),
    # scene 2 — where
    ("s2a", "헐, 실화?", "헐, 실화? 🫢"),
    ("s2b", "까먹은 통장, 보험금, 카드포인트까지!", "*통장·보험금·카드포인트*까지!"),
    ("s2c", "근데 은행은 안 알려줘요.", "근데 은행은 *먼저 안 알려줌* 🤫"),
    # scene 3 — big number
    ("s3a", "숨은 보험금만 무려 십조 원!", "숨은 보험금만 *10조 원*!! 🤯"),
    # scene 4 — how
    ("s4a", "찾는 법, 일 분 컷!", "찾는 법, *1분 컷*! ⏱️"),
    ("c1", "통장은 어카운트인포,", "통장은 *어카운트인포*"),
    ("c2", "보험금은 내보험찾아줌,", "보험금은 *내보험찾아줌*"),
    ("c3", "카드포인트는 현금 입금!", "카드포인트는 *현금으로 입금*!"),
    # scene 5 — caution
    ("s5a", "수수료 달라면 백 퍼 사기!", "수수료 달라면 *100% 사기* 🚫"),
    # scene 6 — CTA
    ("s6a", "지금 잠자는 내 돈 찾기 검색!", "지금 *'잠자는 내 돈 찾기'* 검색!"),
    ("s6c", "부모님께도 공유 꾹!", "부모님께도 *공유 꾹*! 📌"),
]
GAP = 0.08         # pause between lines in a scene
SCENE_GAP = 0.22   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 0.8         # hold after the last line
HOLD = {"s1b": .2, "s2c": .3, "s3a": 1.1, "c3": .7, "s5a": 1.0}  # extra beat after punchlines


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
    sfx += [(0.0, "siren"), (cue["s1b"] + .75, "boom"), (cue["s2a"], "pop"),
            (cue["s2b"], "tick"), (cue["s2b"] + .7, "tick"), (cue["s2b"] + 1.5, "tick"), (cue["s2c"], "stamp"),
            (cue["s3a"] + 1.1, "cash"), (cue["s4a"], "pop"),
            *[(cue[c], "tick") for c in ("c1", "c2", "c3")], (cue["c3"] + 1.2, "pop"),
            (cue["s5a"], "buzz"), (cue["s6a"], "pop"), (cue["s6c"], "pop")]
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
