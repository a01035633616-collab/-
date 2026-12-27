import type { VaultData } from "@/lib/store";
const newer = <T,>(a: Record<string, T>, b: Record<string, T>, at: (x: T) => string) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!(k in out) || at(v) > at(out[k])) out[k] = v;
  return out;
};
const union = <T,>(a: T[], b: T[], key: (x: T) => string, better: (x: T, old: T) => boolean = () => false) => {
  const m = new Map(a.map((x) => [key(x), x]));
  for (const x of b) { const old = m.get(key(x)); if (!old || better(x, old)) m.set(key(x), x); }
  return [...m.values()];
};
/** 두 기기에서 따로 바뀐 데이터를 합칩니다. 같은 항목은 나중에 고친 쪽을 남기며, 한쪽에서만 지운 항목은 되살아날 수 있습니다. */
export function mergeVault(local: VaultData, remote: VaultData): VaultData {
  const byTime = <T extends { at: string }>(x: T[]) => x.sort((p, q) => p.at.localeCompare(q.at));
  const lastChat = (c: VaultData["chat"]) => c.at(-1)?.at ?? "";
  return {
    settings: local.settings,
    lessonsDone: { ...remote.lessonsDone, ...local.lessonsDone },
    terms: newer(local.terms, remote.terms, (t) => t.at),
    attempts: byTime(union(local.attempts, remote.attempts, (a) => `${a.qid}|${a.at}`)).slice(-3000),
    exams: byTime(union(local.exams, remote.exams, (e) => e.id)).slice(-200),
    wrong: newer(local.wrong, remote.wrong, (w) => w.lastAt),
    projects: union(local.projects, remote.projects, (p) => p.id, (x, o) => x.updatedAt > o.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    regions: [...new Set([...local.regions, ...remote.regions])],
    notices: union(local.notices, remote.notices, (n) => n.id, (x, o) => x.lastSeen > o.lastSeen).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    chat: lastChat(remote.chat) > lastChat(local.chat) ? remote.chat : local.chat,
  };
}
