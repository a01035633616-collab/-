export type TrackId = "basic" | "finance" | "invest" | "dev" | "ampm" | "reit" | "account" | "market" | "ai";
export type Level = "기초" | "중급" | "고급";
/** expr은 사칙연산·괄호·^만 사용하며, 테스트가 다시 계산해 result와 대조합니다. */
export interface Step { label: string; expr: string; result: number; unit: string; source?: string }
export interface Quiz { id: string; q: string; choices: [string, string, string, string]; answer: number; explain: string; level: Level }
export interface Practice { id: string; q: string; answer: number; unit: string; tolerance: number; steps: Step[]; explain: string; level: Level }
export interface Lesson {
  id: string; track: TrackId; title: string; level: Level; minutes: number;
  concept: string[]; formulas: { name: string; expr: string; note?: string }[]; usecase: string;
  example: { title: string; given: { label: string; value: string; source: string }[]; steps: Step[]; conclusion: string };
  quiz: Quiz[]; practice: Practice; basis?: string;
}
/** 강의마다 붙는 쉬운 설명, 공식의 의미(formulas와 같은 순서), 면접 질문 */
export interface LessonExtra {
  plain: string; meaning: string[]; interview: { q: string; a: string }[];
}
export const TRACKS: { id: TrackId; name: string; short: string; desc: string }[] = [
  { id: "basic", name: "부동산 기초 및 법률", short: "기초·법률", desc: "면적, 공부서류, 용도지역, 임대차, 실사" },
  { id: "market", name: "상업용 부동산 시장분석", short: "시장분석", desc: "시장지표, 공급·수요, 비교사례, 전망" },
  { id: "finance", name: "부동산 금융 및 PF", short: "금융·PF", desc: "대출지표, PF 구조, 레버리지" },
  { id: "invest", name: "투자분석 및 재무 모델링", short: "투자분석", desc: "NOI, Cap Rate, DCF·IRR" },
  { id: "dev", name: "개발사업 실무", short: "개발사업", desc: "사업 흐름, 수지분석, 자금수지, 인허가" },
  { id: "ampm", name: "AM·PM 실무", short: "AM·PM", desc: "렌트롤, 실효임대료, 자산가치 제고" },
  { id: "reit", name: "리츠 및 부동산 펀드", short: "리츠·펀드", desc: "간접투자, 운용구조, FFO, 배당" },
  { id: "account", name: "회계 및 재무제표", short: "회계", desc: "재무 3표, 이익과 현금, 재무비율" },
  { id: "ai", name: "부동산 AI 및 데이터 분석", short: "AI·데이터", desc: "프롬프트, 검증, 자동화, 가격모형" },
];
export const LEVELS: Level[] = ["기초", "중급", "고급"];
