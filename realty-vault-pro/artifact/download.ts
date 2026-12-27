import { errCode, use } from "./claude";
export const fileName = (name: string, ext: string) => `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 80) || "보고서"}.${ext}`;
export class DownloadError extends Error {}
export async function download(blob: Blob, name: string): Promise<void> {
  const d = await use("downloads");
  if (!d) throw new DownloadError("이 화면에서는 파일을 저장할 수 없습니다. claude.ai에 로그인한 상태로 여세요.");
  try { await d.save({ filename: name, data: blob }); } catch (e) {
    const c = errCode(e);
    throw new DownloadError(c === "declined" ? "파일 저장을 취소했습니다." : c === "rate_limited" ? "저장 확인 창이 이미 열려 있거나 요청이 많습니다. 잠시 뒤 다시 시도하세요." : c === "host_unavailable" ? "이 앱에서는 파일을 저장할 수 없습니다. 웹 브라우저에서 링크를 열어 저장하세요." : "이 화면에서는 파일을 저장할 수 없습니다.");
  }
}
