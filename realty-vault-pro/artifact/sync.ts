import { clearDrafts } from "@/lib/drafts";
import { parseBackup, pickData, useVault, type VaultData } from "@/lib/store";
import { useSync, type SyncState } from "@/lib/sync-status";
import { errCode, use, type Db } from "./claude";
import { mergeVault } from "./merge";

/**
 * 계정별 비공개 영역(data/users/<id>/)에 전체 데이터를 저장합니다. 문서 하나가 256KiB까지라 나눠 담고,
 * 조각을 모두 쓴 뒤 meta를 바꿔 중간에 끊겨도 이전 저장본이 남습니다.
 */
const KEY = "rvp-sync", CHUNK = 50_000;
interface Meta { rev: string; n: number; at: string }
interface Local { uid: string; rev: string; dirty: boolean }
const readLocal = (): Local | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const writeLocal = (v: Local) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 계정 저장만 사용 */ } };
const set = (state: SyncState, at?: string) => useSync.setState(at ? { state, at } : { state });
const isEmpty = (d: VaultData) => !d.projects.length && !d.attempts.length && !d.exams.length && !d.notices.length && !d.regions.length && !d.chat.length && !Object.keys(d.lessonsDone).length && !Object.keys(d.terms).length;

let db: Db, uid = "", base = "", dirty = false, applying = false, loaded = false, busy = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const doc = (id: string) => db.doc(`data/users/${uid}/${id}`);
const local = () => pickData(useVault.getState());
const apply = (d: VaultData) => { applying = true; try { useVault.getState().replaceAll(d); } finally { applying = false; } };

async function readMeta(): Promise<Meta | null> {
  const s = await doc("meta").get();
  if (!s.exists && s.metadata.fromCache) throw new Error("unconfirmed"); // 서버가 답하지 않은 것과 비어 있는 것을 구분합니다.
  return s.exists ? (s.data() as unknown as Meta) : null;
}
async function readAll(m: Meta): Promise<VaultData> {
  const parts = await Promise.all(Array.from({ length: m.n }, async (_, i) => (await doc(`${m.rev}-${i}`).get()).data()?.t));
  if (parts.some((p) => typeof p !== "string")) throw new Error("chunk missing");
  return parseBackup(JSON.parse(parts.join("")));
}
async function save() {
  if (busy || !dirty) return;
  busy = true; dirty = false; set("saving");
  try {
    const cur = await readMeta();
    if (cur && cur.rev !== base) { apply(mergeVault(local(), await readAll(cur))); base = cur.rev; }
    const text = JSON.stringify(local());
    const rev = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const n = Math.ceil(text.length / CHUNK), at = new Date().toISOString();
    for (let i = 0; i < n; i++) await doc(`${rev}-${i}`).set({ t: text.slice(i * CHUNK, (i + 1) * CHUNK) });
    await doc("meta").set({ rev, n, at });
    base = rev; writeLocal({ uid, rev, dirty });
    set("saved", at);
    if (cur) for (let i = 0; i < cur.n; i++) await doc(`${cur.rev}-${i}`).delete().catch(() => {});
  } catch (e) {
    dirty = true;
    const c = errCode(e);
    set(c === "quota_exceeded" ? "full" : c === "invalid_argument" || c === "revoked" || c === "not_granted" ? "local" : "error");
    if (c === "invalid_argument" || c === "revoked" || c === "not_granted") loaded = false; // 읽기 전용이거나 접근이 끊긴 화면
    return;
  } finally { busy = false; }
  if (dirty) schedule();
}
const schedule = (ms = 1500) => { clearTimeout(timer); timer = setTimeout(() => void save(), ms); };

async function load() {
  const prev = readLocal();
  if (prev && prev.uid !== uid) { useVault.getState().reset(); clearDrafts(); } // 같은 브라우저를 쓰는 다른 사람의 데이터
  const mine = prev?.uid === uid;
  const m = await readMeta();
  if (!m) { base = ""; dirty ||= !isEmpty(local()); }
  else if (mine && prev!.rev === m.rev) { base = m.rev; dirty ||= prev!.dirty; }
  else {
    const remote = await readAll(m).catch(async () => { const again = await readMeta(); if (!again) throw new Error("gone"); m.rev = again.rev; return readAll(again); });
    const keep = dirty || (mine ? prev!.dirty : !prev && !isEmpty(local()));
    apply(keep ? mergeVault(local(), remote) : remote);
    base = m.rev; dirty = keep;
  }
  loaded = true;
  writeLocal({ uid, rev: base, dirty });
  if (dirty) schedule(0); else set("saved", m?.at);
}
export async function startSync() {
  useVault.subscribe((s, p) => {
    if (applying || JSON.stringify(pickData(s)) === JSON.stringify(pickData(p))) return;
    dirty = true;
    if (!uid) return;
    writeLocal({ uid, rev: base, dirty });
    if (loaded) schedule(); else if (useSync.getState().state === "error") void tryLoad();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && loaded && dirty) { clearTimeout(timer); void save(); } });
  const [d, u] = await Promise.all([use("db"), use("user")]);
  const id = d && u ? await u.id().catch(() => null) : null;
  if (!d || !id) return set("local");
  db = d; uid = id;
  await tryLoad();
}
async function tryLoad() {
  set("loading");
  try { await load(); } catch (e) { set(["invalid_argument", "revoked", "not_granted"].includes(errCode(e)) ? "local" : "error"); }
}
