import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import cmaps from "virtual:korean-cmaps";
import PdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker";

// 한글 글꼴 표(CMap)는 파일로 두지 않고 묶음에 넣어 외부 요청 없이 읽습니다.
class Maps {
  async fetch({ filename }: { filename: string }) {
    const data = cmaps[filename];
    if (!data) throw new Error(`no data: ${filename}`);
    return Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  }
}
const LIMIT = 150_000; // UTF-8 바이트
/** PDF에서 쪽 번호와 함께 글자를 뽑습니다. cut은 길어서 잘렸을 때 읽은 마지막 쪽입니다. */
export async function pdfText(file: File): Promise<{ text: string; cut: number; pages: number }> {
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  let pdf;
  try {
    pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: Maps, cMapUrl: "x/", cMapPacked: true, useWorkerFetch: false, disableFontFace: true, isEvalSupported: false } as Parameters<typeof getDocument>[0]).promise;
  } catch (e) { throw new Error((e as Error).name === "PasswordException" ? "암호가 걸린 PDF는 읽을 수 없습니다." : "PDF를 읽지 못했습니다. 파일이 손상되지 않았는지 확인하세요."); }
  const pages = pdf.numPages;
  let text = "", size = 0, cut = 0, chars = 0;
  for (let i = 1; i <= pages; i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    const body = c.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : "") : "")).join("").trim();
    const part = `[${i}쪽]\n${body}\n\n`;
    size += new TextEncoder().encode(part).length;
    if (size > LIMIT) { cut = i - 1; break; }
    text += part; chars += body.length;
  }
  await pdf.loadingTask.destroy();
  if (cut === 0 && size > LIMIT) throw new Error("한 쪽의 글자가 너무 많아 읽을 수 없습니다.");
  if (chars < 20) throw new Error("이 PDF에서 글자를 찾지 못했습니다. 스캔한 이미지 문서는 읽을 수 없습니다.");
  return { text, cut, pages };
}
