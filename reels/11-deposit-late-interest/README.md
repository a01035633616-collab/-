# #11 집주인이 보증금을 늦게 돌려주면 이자도 받을 수 있다고? (3D)

- `scene.html`: three.js 3D scene (no character), `narrate.py` (edge-tts Hyunsu, +24%), `bgm.py` (score `out/bgm.wav` + SFX `out/sfx.wav`).
- `render.js`: 60fps, parallel segments (`SEGS=3 SEG=i`, then `--concat`).
- Outputs: `REALTY_VAULT_deposit_interest_reel.mp4`, `_no_bgm` (narration + SFX), `_no_narration`.
- 61.3s, 1080×1920, 60fps.

## Not built: the character
There is no GPU, no rigged/face-rigged character asset, and no animator or mocap here. The brief says not to substitute low-quality shapes, so the story is told through the space and objects: phone message, contract, time-lapse, laptop, keys, documents.
To add the character: (1) a commercially licensed rigged character with facial blendshapes (purchased or commissioned), (2) motion capture or an animator, (3) a GPU machine running Blender (Cycles/EEVEE). The camera, set, and timing here can be ported to Blender.

## Fact check
- 민법 제379조: 민사 법정이율 연 5%.
- 민법 제397조: 금전채무 불이행 손해배상액은 법정이율. 법령 제한에 위반하지 않은 약정이율이 있으면 그 이율. 손해 증명은 필요 없음.
- 임대차 종료 시 보증금 반환과 목적물 인도는 동시이행 (민법 제536조, 대법원 1977. 9. 28. 77다1241 전원합의체).
  The landlord is in delay only if the tenant hands over the property or tenders it.
- Recent cases:
  - 2026다201978 (2026. 6. 24.): the guarantee institution likewise owes no delay damages until the tenant hands over or tenders the property.
  - 2024다261989 (via a secondary source, original not checked): once a 임차권등기 is registered, its cancellation is also concurrent with the deposit return, so tendering cancellation of the registration can become an issue too.
- Litigation stage: the rate can differ (소송촉진 등에 관한 특례법). The video only says "달라질 수 있음" and gives no number.
- 임차권등기명령 (주택임대차보호법 제3조의3): once the registration is complete, the tenant keeps 대항력·우선변제권 after moving out. The video says not to move out or change address before the registration is complete.
  It does not say that filing alone creates delay damages.
- Calculation: 200,000,000 × 5% = 10,000,000. ÷ 365 = 27,397.26 per day. × 30 = 821,917.8 → about 82만 원 (assumed case).

Sources: 국가법령정보센터 (민법, 주택임대차보호법), [korea.legal Q&A](https://korea.legal/qa/집주인이-전세금을-제때-돌려주지-않을-때-지연/), [korea.legal wiki: 반환보증 지연손해금](https://korea.legal/wiki/%EC%A0%84%EC%84%B8%EB%B3%B4%EC%A6%9D%EA%B8%88-%EB%B0%98%ED%99%98%EB%B3%B4%EC%A6%9D%EC%9D%80-%EC%A7%91%EC%9D%84-%EB%B9%84%EC%9B%8C-%EC%A3%BC%EA%B8%B0-%EC%A0%84%EC%97%90%EB%8F%84/), [로톡: 동시이행](https://www.lawtalk.co.kr/posts/170810), [대법원 판례](https://law.go.kr/LSW/precInfoP.do?precSeq=622971)

Assets: all modeled and textured in code. three.js (MIT, `vendor/THREE_LICENSE`), Pretendard (OFL). The music and SFX are synthesized in code.
