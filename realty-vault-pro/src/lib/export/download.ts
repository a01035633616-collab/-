export const fileName = (name: string, ext: string) => `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 80) || "보고서"}.${ext}`;
/** 아티팩트 빌드에서는 artifact/download.ts로 대체됩니다. 실패 사유는 message에 담습니다. */
export class DownloadError extends Error {}
export async function download(blob: Blob, name: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
