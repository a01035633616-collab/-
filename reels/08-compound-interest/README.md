# #08 매달 50만 원이 7억 원이 된다고? (복리 30년) — REALTY VAULT 프리미엄 릴스

## 파이프라인
1. `python3 calc.py` — 연금 미래가치 공식과 월별 시뮬레이션으로 모든 수치를 이중 검증 → `data.json` / `data.js`
2. `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 narrate.py` — 남성 내레이션(ko-KR-InJoonNeural), 실제 길이 측정 후 배치 → `timeline.js`, `out/narration.wav`(48kHz), `out/subtitles.srt`
3. `python3 bgm.py` — 자체 합성 스코어(피아노·앰비언트 패드·저음, 7억 구간 고조) → `out/bgm.wav`
4. 실사 클립을 `footage/`에 넣고 `footage.json`에 지정 (Pexels/Pixabay)
5. `node render.js` — 실사 트랙(커버 크롭·느린 카메라 드리프트·통일 그레이딩·디졸브, 24~30p 소스는 모션 보간) +
   투명 모션그래픽 레이어(120fps 렌더 → 2프레임 블렌드 → 60fps) 합성 → H.264 High, yuv420p, 20Mbps, BT.709, AAC 48kHz, faststart
   - `out/REALTY_VAULT_compound_reel.mp4` (내레이션+음악), `out/REALTY_VAULT_compound_reel_no_narration.mp4`
6. `node thumbnail.js "$PWD"` → `out/thumbnail.jpg`

## 계산 조건
매월 말 50만 원 · 연 8% 명목 · 월복리(8%/12) · 수익 재투자 · 세금·수수료 제외
FV = 500,000 × ((1+0.08/12)^n − 1) / (0.08/12)

| 기간 | 총액 | 원금 | 수익 |
|---|---|---|---|
| 5년 | 36,738,428원 (약 3,674만) | 3,000만 | 674만 |
| 10년 | 91,473,018원 (약 9,147만) | 6,000만 | 3,147만 |
| 20년 | 294,510,208원 (약 2억 9,451만) | 1억 2,000만 | 1억 7,451만 |
| 30년 | 745,179,724원 (약 7억 4,518만) | 1억 8,000만 | 5억 6,518만 |

브리프의 수치는 모두 정확 (오차 없음). 30년 총액은 원금의 약 4.14배.

## 기술 선택
Remotion 대신 기존 시리즈와 같은 HTML/SVG + Playwright + FFmpeg 파이프라인을 썼습니다. 모든 애니메이션이 `seek(t)`의 순수 함수라
프레임 단위로 정확하고, 실사 합성·그레이딩·모션 보간을 FFmpeg에서 한 번에 처리할 수 있습니다.
