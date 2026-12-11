"""Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-SunHiNeural")
RATE = os.environ.get("RATE", "+38%")
PITCH = os.environ.get("PITCH", "+6Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    # scene 1 — hook (VS quiz)
    ("s1a", "스크롤 멈춰!", "스크롤 멈춰! ✋"),
    ("s1b", "전세 이억짜리 빌라 두 채.", "전세 [[2억]] 빌라 두 채"),
    ("s1c", "한 곳은 보증보험도 안 돼요. 어디게?", "한 곳은 [[보증보험 ❌]] 어디게?"),
    # scene 2 — formula
    ("s2a", "공식 딱 하나!", "공식 딱 하나!"),
    ("s2b", "공시가격 곱하기 백이십육 퍼센트.", "공시가격 × [[126%]]"),
    ("s2c", "넘으면 보증보험 거절!", "넘으면 [[보증보험 거절]] 🚫"),
    # scene 3 — villa A
    ("s3a", "에이 빌라, 공시가격 일억 이천.", "A빌라 공시가격 [[1억 2천]]"),
    ("s3b", "한도 일억 오천백이십만 원!", "한도 [[1억 5,120만 원]]"),
    ("s3c", "전세 이억? 헐, 탈락!", "전세 [[2억]]? 헐, 탈락 ❌"),
    # scene 4 — villa B
    ("s4a", "비 빌라, 공시가격 일억 팔천.", "B빌라 공시가격 [[1억 8천]]"),
    ("s4b", "한도 이억 이천육백팔십만 원. 통과!", "한도 [[2억 2,680만 원]] → 통과 ✅"),
    # scene 5 — caution
    ("s5a", "잠깐! 집주인 대출도 더해서 계산!", "잠깐! [[집주인 대출]]도 더해서 계산!"),
    ("s5b", "등기부등본도 꼭 확인!", "[[등기부등본]]도 꼭 확인 📄"),
    # scene 6 — CTA
    ("s6a", "공시가격 알리미에서 무료 조회!", "[[부동산공시가격알리미]]에서 무료 조회 🔍"),
    ("s6c", "저장하고 팔로우 꾹!", "📌 저장 + 팔로우 꾹!"),
]
GAP = 0.05         # pause between lines in a scene
SCENE_GAP = 0.12   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 0.7         # hold after the last line
HOLD = {"s1c": .25, "s2c": .15, "s3c": .35, "s4b": .3, "s5b": .1}  # extra beat after punchlines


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
    sfx += [(0.0, "siren"), (0.05, "boom"), (cue["s1c"], "buzz"), (cue["s2b"], "pop"), (cue["s2c"], "stamp"),
            (cue["s3a"], "pop"), (cue["s3b"], "cash"), (cue["s3c"] + 1.0, "buzz"), (cue["s3c"] + 1.0, "stamp"),
            (cue["s4a"], "pop"), (cue["s4b"] + 1.3, "cash"), (cue["s5a"], "boom"), (cue["s5b"], "tick"),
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
