# #13 계약기간이 남았는데 집주인 허락 없이 이사할 수 있다고? (묵시적 갱신 후 해지, 3D)

- Built on the #11 three.js moving-day set (boxes, door and keys, desk, laptop, wall calendar, window). No character.
- `narrate.py`: edge-tts Hyunsu, +22%. `bgm.py`: original score and SFX made in code.
- `scene.html`: `?thumb` renders the cover. `render.js`: 60fps, parallel segments.
- Length 55.7s, 1080×1920, 60fps.

## Scenes
1. Phone messages: tenant "이직하게 돼서 다음 달에 이사하려고 합니다" → landlord "아직 계약기간 남았잖아요 / 새로운 세입자 구하기 전에는 못 나갑니다". The music cuts.
2. Window and wall calendar time-lapse D-180 → D-60 ("통지 없음") → "자동 갱신". Contract close-up with the 계약기간 highlighted.
3. Laptop shows 제6조의2. Floating law panels for ① and ②.
4. 3D month cards: 1월 10일 (통보 도달) → 2월 → 3월 → 4월 (3개월 경과), with a gold timeline.
5. Landlord message → it dims, then compare panels: 법정 해지 vs 최초 계약기간 중 중도해지.
6. Desk: the termination notice sent on the phone, a 내용증명 letter and a deposit return schedule, plus a 3-item checklist and a warning not to move out the registered address.
7. Morning sun → navy → closing text.

## Limits
- No character, because there is no rigged character asset or GPU here.
- No GI or DOF; 1080p render. Same as #11 and #12.

## Legal check (주택임대차보호법, 국가법령정보센터)
- **제6조 ①:** if the 임대인 gives no 갱신거절 or 조건 변경 notice between 6 and 2 months before the end, it renews on the same terms. The same applies if the 임차인 gives no notice by 2 months before the end.
- **제6조 ②:** the renewed term is 2 years.
- **제6조 ③:** it does not apply if 차임 is 2기 in arrears or there is a 현저한 의무 위반.
- **제6조의2 ①:** after an implied renewal, the 임차인 may give notice of termination at any time.
- **제6조의2 ②:** termination takes effect 3 months after the 임대인 receives the notice. Receipt (도달) is what counts.
- **제6조의3 ④:** 제6조의2 also applies to a renewal made by 계약갱신요구권.
  - 대법원 2024. 1. 11. 선고 2023다258672: if the notice is given before the renewed term starts, it still takes effect 3 months after the notice.
- **최초 계약기간 중 중도해지:** no statutory right to terminate. In principle it is a matter of agreement with the landlord, such as 중개수수료 or finding a new tenant.
- **효력 vs 보증금:** termination taking effect and the deposit being returned are separate. 보증금 반환 and 주택 인도 are 동시이행.
  - If the deposit is not returned, consider an 임차권등기명령.
  - Do not move out or change the registered address before the registration is complete.
- **Not stated:** that every lease can be ended at any time. Every on-screen claim is limited to "묵시적 갱신이 성립한 경우".

Sources:
- 국가법령정보센터, 주택임대차보호법 제6조, 제6조의2, 제6조의3
- [법률신문: 대법원 2023다258672](https://www.lawtimes.co.kr/news/articleViewAmp.html?idxno=195820)
- [로톡: 묵시적 갱신 해지](https://www.lawtalk.co.kr/posts/28756)
- [로톡: 묵시적 갱신·계약갱신요구 정리](https://www.lawtalk.co.kr/posts/117647)
