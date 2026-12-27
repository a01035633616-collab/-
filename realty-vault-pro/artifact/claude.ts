/** claude.ai가 페이지에 제공하는 기능의 타입(사용하는 부분만). 쓸 수 없는 화면에서는 use()가 null을 돌려줍니다. */
export interface Snap { exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } }
export interface DocRef { get(): Promise<Snap>; set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
export interface Db { doc(path: string): DocRef }
export interface SampleTool { name: string; description: string; inputSchema?: object; execute(input: Record<string, unknown>): unknown }
export interface SampleOptions { onText?: (u: { text: string; delta: string }) => void; signal?: AbortSignal; tools?: SampleTool[]; cache?: boolean; webSearch?: boolean }
export interface Sample {
  (input: string | { role: "user" | "assistant"; content: string }[], o?: SampleOptions): Promise<{ text: string; truncated: boolean; sources?: { url: string; title: string }[] }>;
  limits(): Promise<{ maxPromptBytes: number; tools?: { maxCount: number }; webSearch?: { maxSearches: number } }>;
}
interface Caps { db: Db; user: { id(): Promise<string | null> }; sample: Sample; downloads: { save(r: { filename: string; data: Blob }): Promise<unknown> } }
declare global { interface Window { claude?: { use(name: string): Promise<unknown> } } }
export const use = async <K extends keyof Caps>(name: K): Promise<Caps[K] | null> => {
  try { return ((await window.claude?.use(name)) as Caps[K] | null | undefined) ?? null; } catch { return null; }
};
export const errCode = (e: unknown) => String((e as { code?: unknown })?.code ?? "");
/** Claude 호출 오류를 사용자 문구로 바꿉니다. */
export function sampleError(e: unknown): string {
  switch (errCode(e)) {
    case "not_granted": return "Claude 사용을 허용하지 않아 답변할 수 없습니다. 화면을 새로 열면 다시 허용할 수 있습니다.";
    case "sampling_disabled": case "not_declared": case "capability_disabled": case "capability_removed": return "이 계정이나 화면에서는 Claude를 쓸 수 없습니다.";
    case "rate_limited": return "Claude 사용 한도에 도달했거나 요청이 너무 잦습니다. 잠시 뒤 다시 시도하세요.";
    case "session_expired": return "로그인이 만료되었습니다. claude.ai에 다시 로그인하세요.";
    case "refused": return "Claude가 이 요청에 답하지 않았습니다. 질문을 바꿔 다시 시도하세요.";
    case "prompt_too_large": return "질문이나 첨부가 너무 깁니다. 내용을 줄여 다시 시도하세요.";
    case "web_search_unavailable": return "이 계정에서는 웹 검색을 쓸 수 없습니다.";
    case "empty_completion": return "답변이 비어 있습니다. 질문을 바꿔 다시 시도하세요.";
    default: return "답변을 받는 중 오류가 발생했습니다. 다시 시도하세요.";
  }
}
