"""#09 대법원장 탄핵소추 · 시사 다큐 (60s) — Generate Korean narration (edge-tts) + SFX and write timeline.js for index.html.

Usage: SSL_CERT_FILE=... python3 narrate.py
Each LINE = (cue id, text spoken, subtitle shown). Scenes start at their first line.
"""
import asyncio, json, os, subprocess, sys
import edge_tts

VOICE = os.environ.get("VOICE", "ko-KR-InJoonNeural")
RATE = os.environ.get("RATE", "+22%")
PITCH = os.environ.get("PITCH", "-4Hz")
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, "out", "audio")

LINES = [
    ("s1a", "전국의 대학생들이 거리로 나왔습니다.", "전국의 대학생들이 거리로 나왔다"),
    ("s1b", "그 중심에는 대법원장 탄핵소추 사태가 있었습니다.", "그 중심엔 *대법원장 탄핵소추*"),
    ("s2a", "지난 12월 10일, 국회는 찬성 169표로", "12월 10일, 국회 *찬성 169표*"),
    ("s2b", "헌정사상 처음으로 대법원장 탄핵소추안을 가결했습니다.", "헌정사상 *최초* 대법원장 탄핵소추안 가결"),
    ("s3a", "민주당은 재판 절차와 계엄 당시 대응 등을 문제 삼았습니다.", "민주당: *재판 절차·계엄 당시 대응* 문제 제기"),
    ("s3b", "반면 조희대 대법원장 측은, 탄핵소추권 남용이자 사법부 독립에 대한 침해라고 반박했습니다.", "조희대 측: *소추권 남용*·*사법부 독립 침해*"),
    ("s4a", "반발은 대학가로 확산됐습니다.", "반발은 *대학가*로 확산"),
    ("s4b", "서울대 학생총회에서는 2,310명이 탄핵소추 규탄 결의에 찬성했고,", "서울대 학생총회 *2,410명 중 2,310명* 찬성"),
    ("s4c", "전국 32개 대학 총학생회가 공동 시국선언문에 동의했습니다.", "*32개 대학* 총학생회 공동 시국선언 동의"),
    ("s5a", "12월 23일, 신촌.", "*12월 23일*, 신촌"),
    ("s5b", "24개 대학이 참여를 확정한 총궐기 집회에, 대학생과 시민 약 5천 명이 모였습니다.", "*24개 대학* 참여 · 대학생·시민 *약 5,000명*(주최 측)"),
    ("s5c", "이들은 사법부 독립과 헌정질서 수호를 요구하며, 서강대교를 건너 국회로 향했습니다.", "신촌 → 서강대교 → *국회*"),
    ("s6a", "이제 판단은 헌법재판소의 몫입니다.", "이제 판단은 *헌법재판소*로"),
    ("s6b", "첫 변론준비기일은 12월 29일. 조희대 대법원장의 파면 여부는 아직 결정되지 않았습니다.", "*12/29* 첫 변론준비기일 · 파면 여부 *미정*"),
    ("s7a", "헌정사상 최초의 대법원장 탄핵심판.", "헌정사상 최초의 대법원장 탄핵심판"),
    ("s7b", "여러분은 이번 사태를 어떻게 보고 계십니까?", "여러분은 어떻게 보십니까?"),
]
GAP = 0.15         # pause between lines in a scene
SCENE_GAP = 0.45   # extra pause when the scene changes
LEAD = 0.15        # silence before the first line
TAIL = 1.8         # hold after the last line
HOLD = {"s1b": .5, "s2b": .6, "s3b": .5, "s4c": .4, "s5b": .5, "s5c": .8, "s6b": .6, "s7a": .4}  # extra beat after punchlines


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
    sfx = [(s - 0.25, "whoosh") for s in scene_starts[1:]]
    sfx += [(0.0, "boom"), (cue["s2a"] + 1.4, "boom"), (end["s2b"] - .1, "stamp"),
            (cue["s4b"] + 1.0, "tick"), (cue["s4c"] + .4, "tick"),
            (cue["s5b"] + .2, "tick"), (cue["s5b"] + 2.0, "tick"), (cue["s5c"] + 3.0, "stamp"),
            (cue["s6b"] + .3, "tick"), (cue["s7a"], "boom")]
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
            [(os.path.join(TMP, f"sfx_{n}.wav"), max(0, s), 0.35) for s, n in sfx]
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
