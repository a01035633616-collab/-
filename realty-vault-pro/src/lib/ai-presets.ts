import type { Project, ProjectType } from "./projects";

/** AI 비서의 빠른 요청. need가 project면 분석 자료, pdf면 첨부 문서가 있어야 보냅니다. fill은 바로 보내지 않고 입력칸에 채웁니다. */
export interface Preset { id: string; group: "project" | "study" | "doc"; label: string; prompt: string; types?: ProjectType[]; fill?: boolean }
const VIEW = "수치는 분석 자료와 계산 도구의 값만 쓰고, 자료에 없는 시세나 기준은 만들지 말고 확인할 항목으로 남겨 주세요.";
export const PRESETS: Preset[] = [
  { id: "interpret", group: "project", label: "결과 해석", prompt: `이 분석 결과를 해석해 주세요. 결론을 먼저 말하고, 판단에 가장 중요한 지표 세 개와 그 의미, 결과를 가장 크게 바꾸는 가정, 더 확인할 자료를 정리해 주세요. ${VIEW}` },
  { id: "risk", group: "project", label: "주요 위험", prompt: `이 프로젝트의 주요 위험을 큰 순서대로 뽑아 주세요. 위험마다 근거가 된 수치, 현실이 됐을 때의 영향, 대응방안을 적어 주세요. ${VIEW}` },
  { id: "lender", group: "project", types: ["cre", "dev"], label: "금융기관 관점 대출 검토", prompt: `대출 심사역의 관점에서 검토해 주세요. 상환 재원과 상환 능력, 담보 여력, 만기 상환 가능성, 자기자본 비중을 차례로 보고, 심사에서 나올 질문과 승인 조건으로 요구할 만한 사항을 정리해 주세요. ${VIEW}` },
  { id: "investor", group: "project", types: ["cre", "dev", "land"], label: "투자자 관점 타당성", prompt: `자기자본 투자자의 관점에서 타당성을 검토해 주세요. 요구수익률과 비교한 결과, 수익이 어디에서 나오는지, 손실이 나는 조건, 가격이나 구조를 어떻게 바꾸면 투자할 만한지 정리해 주세요. ${VIEW}` },
  { id: "am", group: "project", types: ["cre", "am", "rent", "site"], label: "AM 관점 가치개선", prompt: `자산관리자(AM)의 관점에서 가치개선 방안을 제안해 주세요. 임대료, 공실, 운영비, CAPEX로 나눠 실행 과제를 제시하고, NOI와 자산가치에 미치는 영향은 계산 도구로 구해 주세요. 계산에 쓴 개선 폭은 가정임을 밝혀 주세요. ${VIEW}` },
  { id: "draft", group: "project", label: "검토보고서 초안", prompt: `이 프로젝트의 검토보고서 초안을 작성해 주세요. 개요, 핵심 지표, 산출 근거, 금융구조와 현금흐름, 민감도, 주요 위험, 검토 의견, 분석의 한계 순서로 써 주세요. ${VIEW}` },
  { id: "problem", group: "study", label: "맞춤 연습문제", prompt: "" },
  { id: "weak", group: "study", label: "취약점과 학습계획", prompt: "" },
  { id: "interview", group: "study", label: "면접 연습 시작", prompt: "부동산 금융·투자·자산관리 직무의 면접관이 되어 주세요. 실무 질문을 하나만 하고 제 답을 기다려 주세요. 제가 답하면 정확성, 논리, 실무 이해, 전달력으로 나눠 피드백하고, 고친 답변 예시를 보여준 뒤 다음 질문을 해 주세요." },
  { id: "answer", group: "study", label: "면접 답변 피드백", fill: true, prompt: "면접 답변을 피드백해 주세요. 틀린 내용, 빠진 내용, 더 설득력 있게 고친 답변을 알려 주세요.\n\n질문: \n내 답변: " },
  { id: "market", group: "doc", label: "시장보고서 분석", prompt: "첨부한 시장보고서를 분석해 주세요. 핵심 주장, 근거 수치(쪽 번호 포함), 공급·수요·임대료·공실률·Cap Rate 흐름, 자료의 기준일과 한계, 투자 판단에 쓸 때 주의할 점을 정리해 주세요." },
  { id: "im", group: "doc", label: "투자설명서 분석", prompt: "첨부한 투자설명서를 검토해 주세요. 거래 구조와 주요 조건(쪽 번호 포함), 매도인·운용사에게 유리하게 쓴 가정, 빠진 정보, 실사에서 요청할 자료를 정리해 주세요. 문서의 숫자로 계산할 수 있는 지표는 계산 도구로 검산해 주세요." },
];
export const presetsFor = (t?: ProjectType) => PRESETS.filter((p) => p.group === "project" && (!t || !p.types || p.types.includes(t)));

/** 분석 화면에서 AI 비서로 넘길 때 쓰는 임시 자리. 저장하지 않은 입력도 그대로 전달합니다. */
let slot: { project: Project; ask: string } | null = null;
export const handOff = (project: Project, ask: string) => { slot = { project, ask }; };
export const peekHandOff = () => slot;
export const clearHandOff = () => { slot = null; };
