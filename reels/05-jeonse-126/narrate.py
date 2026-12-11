"""Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-SunHiNeural")
RATE = os.environ.get("RATE", "+40%")
PITCH = os.environ.get("PITCH", "+6Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    # scene 1 — hook
    ("s1a", "잠깐! 전세 구해?", "잠깐! [[전세]] 구해? ✋"),
    ("s1b", "돈 지키는 꿀팁 네 개! 저장부터!", "돈 지키는 [[꿀팁 4개]], 저장부터 📌"),
    # scene 2 — tip 1: 126%
    ("s2a", "첫째! 공시가격 곱하기 백이십육 퍼센트.", "① 공시가격 × [[126%]]"),
    ("s2b", "전세금이 이거 넘으면 보증보험 거절!", "넘으면 [[보증보험 거절]] 🚫"),
    ("s2c", "공시가 일억 이천 빌라에 전세 이억? 헐, 탈락!", "공시가 [[1억 2천]]에 전세 [[2억]]? 탈락 ❌"),
    # scene 3 — tip 2: brokerage fee
    ("s3a", "둘째! 전세 이억 복비,", "② 전세 [[2억]] 복비"),
    ("s3b", "최대 육십만 원! 넘게 받으면 불법!", "최대 [[60만 원]]! 넘게 받으면 불법 🙅"),
    # scene 4 — tip 3: move-in day
    ("s4a", "셋째! 이사 당일 전입신고랑 확정일자!", "③ 이사 당일 [[전입신고 + 확정일자]]"),
    ("s4b", "효력은 다음 날 0시부터예요.", "효력은 [[다음 날 0시]]부터 ⏰"),
    # scene 5 — tip 4: tax
    ("s5a", "넷째! 전세대출 갚은 돈, 사십 퍼센트 소득공제!", "④ 전세대출 상환액 [[40% 소득공제]]"),
    ("s5b", "연말정산 때 꼭 챙겨!", "[[연말정산]] 때 꼭 챙기기 💰"),
    # scene 6 — CTA
    ("s6a", "전세 구하는 친구한테 공유하고,", "전세 구하는 친구한테 [[공유]]하고"),
    ("s6c", "팔로우하면 매일 하나씩 알려줄게!", "팔로우하면 [[매일 1개]]씩 📌"),
]
GAP = 0.05         # pause between lines in a scene
SCENE_GAP = 0.12   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 0.7         # hold after the last line
HOLD = {"s1b": .2, "s2c": .3, "s3b": .25, "s4b": .25, "s5b": .25}  # extra beat after punchlines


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
    sfx += [(0.0, "siren"), (0.05, "boom"), (cue["s1b"] + .5, "stamp"),
            (cue["s2a"], "pop"), (cue["s2b"], "stamp"), (cue["s2c"] + 2.0, "buzz"), (cue["s2c"] + 2.0, "stamp"),
            (cue["s3a"], "pop"), (cue["s3b"], "cash"), (cue["s3b"] + 1.4, "stamp"),
            (cue["s4a"], "pop"), (cue["s4a"] + .9, "tick"), (cue["s4a"] + 1.3, "tick"), (cue["s4b"], "boom"),
            (cue["s5a"], "pop"), (cue["s5a"] + 1.4, "cash"), (cue["s5b"], "stamp"),
            (cue["s6a"], "pop"), (cue["s6c"], "pop")]
    synth = {
        "pop":    "aevalsrc='0.5*sin(2*PI*(500+3000*t)*t)*exp(-30*t)':d=0.12",
        "tick":   "aevalsrc='0.35*sin(2*PI*1600*t)*exp(-40*t)+0.25*sin(2*PI*2400*t)*exp(-50*t)':d=0.12",
        "whoosh": "anoisesrc=d=0.35:c=pink:a=0.5,bandpass=f=1800:w=1500,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.17",
        "boom":   "aevalsrc='0.9*sin(2*PI*(120-80*t)*t)*exp(-6*t)':d=0.5",
        "stamp":  "aevalsrc='0.8*sin(2*PI*(180-120*t)*t)*exp(-14*t)+0.25*random(0)*exp(-35*t)':d=0.3",
        "cash":   "aevalsrc='0.35*sin(2*PI*1318*t)*exp(-5*t)+0.3*sin(2*PI*1760*t)*exp(-4*t)*gte(t,0.09)':d=0.9",
        "siren":  "aevalsrc='0.3*sin(2*PI*(900+350*sin(2*PI*5*t))*t)*(1-t/0.9)':d=0.9",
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
