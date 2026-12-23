"""#08 대법원장 탄핵 · 대학생 시국선언 — Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-InJoonNeural")
RATE = os.environ.get("RATE", "+24%")
PITCH = os.environ.get("PITCH", "-2Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    # scene 1 — hook
    ("s1a", "이천이십육년 십이월 십일.", "*2026. 12. 10.*"),
    ("s1b", "헌정사상 처음으로, 대법원장이 탄핵소추됐습니다.", "헌정사 *최초* 대법원장 탄핵소추"),
    # scene 2 — what happened
    ("s2a", "직무는 바로 정지. 이제 결정은 헌법재판소로.", "직무 *정지* → 결정은 *헌법재판소*로"),
    # scene 3 — students
    ("s3a", "그리고 십이월 이십삼일, 신촌.", "*12. 23.* 신촌"),
    ("s3b", "삼십여 개 대학 총학생회가 함께 일어섰습니다.", "*30여 개 대학* 총학생회가 일어섰다"),
    # scene 4 — their words
    ("s4a", "이들은 이번 탄핵을, 사법부에 대한 정치 보복이라고 했습니다.", "\"사법부에 대한 *정치 보복*\""),
    ("s4b", "조희대 개인을 옹호하는 게 아니라고 분명히 했습니다.", "\"조희대 *옹호가 아니다*\""),
    # scene 5 — demands
    ("s5a", "국회는 사법부 압박을 멈추고,", "국회는 사법부 *압박 중단*"),
    ("s5b", "헌법재판소는 신속하고 공정하게.", "헌재는 *신속·공정*하게"),
    # scene 6 — CTA
    ("s6a", "판사가 흔들리면, 내 재판도 흔들립니다.", "판사가 흔들리면 *내 재판*도 흔들린다"),
    ("s6b", "침묵하지 마세요. 당신의 생각을, 댓글로.", "침묵하지 말자 · *댓글*로 목소리를"),
]
GAP = 0.1         # pause between lines in a scene
SCENE_GAP = 0.35   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 1.3         # hold after the last line
HOLD = {"s1a": .25, "s1b": .45, "s3a": .2, "s3b": .4, "s4a": .3, "s5b": .2, "s6a": .35}  # extra beat after punchlines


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
        scene = cid[:2]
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
    sfx += [(0.0, "boom"), (0.02, "stamp"), (cue["s1b"] + 1.3, "gavel"), (end["s1b"] + .05, "gavel"),
            (cue["s2a"] + .2, "tick"), (cue["s2a"] + .9, "buzz"), (cue["s2a"] + 1.7, "tick"),
            (cue["s3a"], "boom"), (cue["s3a"] + .55, "heart"), (cue["s3a"] + 1.25, "heart"),
            (cue["s3b"], "rise"), (end["s3b"] - .2, "stamp"),
            (cue["s4a"] + 1.4, "stamp"), (cue["s4b"] + .2, "tick"),
            (cue["s5a"], "tick"), (cue["s5b"], "tick"), (end["s5b"] - .1, "stamp"),
            (cue["s6a"], "boom"), (cue["s6b"] + .1, "gavel")]
    synth = {
        "gavel":  "aevalsrc='0.9*sin(2*PI*(220-140*t)*t)*exp(-18*t)+0.5*random(0)*exp(-60*t)+0.3*sin(2*PI*900*t)*exp(-40*t)':d=0.4",
        "heart":  "aevalsrc='0.9*sin(2*PI*55*t)*exp(-14*t)+0.7*sin(2*PI*50*(t-0.18))*exp(-14*(t-0.18))*gte(t,0.18)':d=0.55",
        "rise":   "anoisesrc=d=1.6:c=pink:a=0.5,highpass=f=300,afade=t=in:d=1.4,afade=t=out:st=1.4:d=0.2",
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
