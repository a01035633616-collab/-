# 인스타 릴스 "돈 아끼는 꿀팁" 시리즈

- 릴스를 만들거나 수정할 때마다 **인스타 캡션(복붙용)을 항상 같이 줄 것. 해시태그는 최대 5개.** 영상 내용과 맞게 업데이트하고 `caption.txt`로도 저장.
- 폴더: 편마다 `reels/NN-주제/` (index.html, narrate.py, bgm.py, render.js, caption.txt, SCRIPT.md, out/). 새 편은 이전 편을 복사해서 시작.
- 영상 기본 구성: 25초 안팎, 9:16(1080×1920), AI 나레이션(`narrate.py`) + 효과음 + 자막 + 브금(`bgm.py`), `node render.js`로 렌더.
- 매 편 어그로 썸네일(`thumbnail.html` → `out/thumb.jpg`)을 만들어 영상 맨 앞 0.8초에 넣고, 인스타 커버로도 사용. 과장 문구엔 작은 조건 문구 같이.
- 인스타 업로드: 사용자 OK 후 Windsor `create_video_post` (영상·커버는 GitHub raw 주소). 타임아웃 나면 재시도 전에 `get_action_history`로 먼저 확인(중복 게시 방지).
- 브금 있는 버전(`reel.mp4`)과 없는 버전(`reel_no_bgm.mp4`) 둘 다 전달.
- 세금·금융 정보는 최신 기준으로 확인하고, 과장된 문구에는 조건/주의 문구를 붙일 것.
