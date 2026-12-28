# #12 12월 31일 전에 확인하세요: 연금저축·IRP 세액공제 (3D)

- `scene.html`: three.js 3D scene, no character. Seoul apartment on a winter night (28 Dec 2026): snow falling over the city outside the window, tree, sofa, tear-off wall calendar and clock, phone, payslip, laptop, tea steam, glass/brushed-metal account objects, gold data columns, stair graph, padlock.
  `?thumb` renders the cover.
- `narrate.py`: edge-tts Hyunsu, +18% (natural range). Length is set by trimming the script, not by speeding up the audio.
- `bgm.py`: original score and SFX synthesized in code, free for commercial use.
  - Score: warm piano → montage pulse → glassy strings → accelerating strings into a restrained orchestral reveal → serious low piano → ticking strings → hopeful piano + strings.
  - SFX: winter wind, clock ticks, notification, typing, glass chimes, digital assembly, impacts, lock clunk, calendar flips.
- `render.js`: 60fps, parallel segments (`SEGS=4 SEG=i`, then `--concat`).
- `thumb.js`: renders `out/thumbnail.jpg`.
- Output: 67.0s, 1080×1920, 60fps, H.264.

## Limits (reported, not faked)
- **Character:** none. A rigged, face-rigged 28-year-old character with hair and cloth simulation, plus animation or mocap, needs a licensed asset and a GPU machine running Blender. Neither is available here. The brief says not to substitute low-quality shapes, so the story is told through the space and objects.
- **Resolution:** rendered at 1080×1920. 2160×3840 is about 4× slower on the CPU renderer here (SwiftShader).
- **Effects not implemented:** global illumination, depth of field and cloth/hair simulation. The look comes from PBR, ACES tone mapping, soft shadows and fog.

## Fact check (2026 귀속)
- 소득세법 제59조의3:
  - 연금저축 세액공제 대상 한도 연 600만 원.
  - 퇴직연금계좌(IRP 등) 합산 연 900만 원.
  - 공제율 12%, 또는 15% when 총급여 5,500만 원 이하 (근로소득만 있는 경우) or 종합소득금액 4,500만 원 이하.
  - Including 지방소득세: 13.2% / 16.5%.
- Calculations:
  - 900만 × 16.5% = 1,485,000.
  - 900만 × 13.2% = 1,188,000.
  - 100만 → 165,000; 300만 → 495,000; 600만 → 990,000.
- The credit cannot exceed 결정세액, so the actual refund varies by person. The video says "최대", "조건에 따라" and "결정세액·다른 공제 등 개인 상황에 따라 달라집니다".
- The 900만 원 tax-credit limit is not the same as the 연 1,800만 원 contribution limit. The video notes this.
- Withdrawals:
  - Taking out credited contributions or investment returns other than as a pension → 기타소득세 15% (16.5% including local tax).
  - IRP partial withdrawal is limited to statutory reasons (e.g. 무주택자 주택 구입, 6개월 이상 요양, 회생·파산). Otherwise the account has to be closed.
- Year-end deadline: only contributions made in the year count. Processing cut-off times differ by financial company.
- Excluded: the extra credit limit for transferring matured ISA funds.

Sources:
- 국가법령정보센터 소득세법 제59조의3
- 국세청 연말정산 안내
- 금융감독원 금융소비자 정보포털 (연금저축·IRP)
- Secondary sources checked:
  - [토스뱅크](https://www.tossbank.com/articles/year-end-pension-savings)
  - [TILNOTE 2026](https://tilnote.io/en/pages/6aefbc475f81b6d13c63a8cd)
  - [make2t 2026](https://www.make2t.kr/2026/12/pension-irp-tax-credit-calculation-2026.html)

Assets: all modeled and textured in code. three.js (MIT), Pretendard (OFL).
