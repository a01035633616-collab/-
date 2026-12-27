import type { LandFacts, SourceStatus } from "./engine/land";
/** 기능 확인용 가상 필지입니다. 실재하는 주소나 계획이 아닙니다. */
const d = <T,>(value: T, source = "데모(가상값)") => ({ value, status: "demo" as SourceStatus, source, asOf: "2026-01-01" });
export const LAND_DEMOS: { name: string; facts: LandFacts }[] = [
  { name: "역세권 상업지", facts: {
    address: "[데모] 가상시 중앙구 예시동 100-1", zone: d("일반상업지역"), greenbelt: d(false), bcr: d(60), far: d(800), stationDistance: d(210), roadWidth: d(25), buildingAge: d(34), landUse: d("저층 상가 3동"), officialPrice: d(12_000_000),
    deals: d(Array.from({ length: 7 }, (_, i) => ({ date: `2025-${String(12 - i).padStart(2, "0")}-15`, area: 300 + i * 20, price: 24_000_000 + i * 700_000, kind: "가상 거래" }))),
    regulations: d(["가로구역별 높이제한"]), shape: d("good"), terrain: d("flat"), neighbor: d("fit"), infra: d("planned"), studies: d("study"), plans: d([{ name: "가상 역세권 활성화 구역 지정", status: "confirmed", source: "데모 고시 제0000-1호", date: "2025-09-01" }, { name: "가상 신규 노선 연장", status: "reported", source: "데모 보도", date: "2025-11-20" }]) } },
  { name: "외곽 개발제한구역", facts: {
    address: "[데모] 가상시 외곽구 예시리 산 25", zone: d("자연녹지지역"), greenbelt: d(true), stationDistance: d(2800), roadWidth: d(3), buildingAge: d(0), landUse: d("임야"), officialPrice: d(180_000),
    regulations: d(["상수원보호구역", "생태·자연도 2등급"]), shape: d("poor"), terrain: d("steep"), plans: d([{ name: "가상 해제 검토설", status: "unverified", source: "데모 온라인 게시글", date: "2025-08-10" }]) } },
];
