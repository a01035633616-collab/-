# #09 월세 사는 사람, 144만 원 아끼는 법 (계약갱신요구권 5%) — REALTY VAULT 프리미엄 릴스

## 파이프라인 (#08과 동일 구조)
1. `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 narrate.py` — 남성 내레이션(ko-KR-HyunsuMultilingualNeural), 실측 길이로 배치 → `timeline.js`, `out/narration.wav`, `out/subtitles.srt`
2. `python3 bgm.py` — 자체 합성 경제 다큐 스코어(첫 프레임 저음 임팩트, 144만 원에서 클라이맥스) → `out/bgm.wav`
3. `node render.js` — `graphics.html`을 120fps 렌더 → 2프레임 블렌드 → 60fps H.264(20Mbps, BT.709, faststart) + AAC 48kHz
4. `node thumbnail.js "$PWD"` → `out/thumbnail.jpg` · `out/previews/` 장면별 미리보기

## 사실 검증 (주택임대차보호법)
- 제6조의3 ①: 임대차기간 끝나기 **6개월 전부터 2개월 전까지** 갱신 요구 → 정당한 사유 없이 거절 불가. 단서 각 호(2기 차임 연체, 임대인·직계존비속 실거주 등)는 거절 가능
- 제6조의3 ②: 갱신요구권은 **1회**, 갱신 기간 2년 · 갱신 후 임차인은 언제든 해지 통지 가능(3개월 후 효력)
- 제7조 ②: 증액은 약정 차임·보증금의 **20분의 1(5%)** 초과 불가, 시·도 조례로 더 낮게 정할 수 있음 · 증액 후 1년 내 재증액 불가
- 계산: 80만 × 1.05 = 84만 / 90만 − 84만 = 6만 / 6만 × 24 = 144만 (보증금 동일 가정, 가상 사례)
- 신규 계약에는 5% 상한이 일률 적용되지 않음 → 화면·캡션에 표기

## 소스·라이선스
- 실사 영상: 미사용 (Pexels/Pixabay API 키 미확보 → 브리프 지침대로 타이포그래피·모션그래픽 중심 제작)
- 폰트 Pretendard (OFL 1.1) · 음악·효과음 자체 합성 · 그래픽 자체 제작
- 내레이션: Microsoft Edge TTS — 광고 집행용이면 Azure AI Speech로 재생성 권장
