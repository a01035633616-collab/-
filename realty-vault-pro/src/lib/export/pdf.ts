import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Project } from "../projects";
import { buildReport } from "../report";
import type { AreaUnit } from "../units";
import { download, fileName } from "./download";
import { ARTIFACT } from "../platform";

const INK: [number, number, number] = [24, 32, 48];
const SUB: [number, number, number] = [95, 105, 122];
const GOLD: [number, number, number] = [160, 118, 30];
const M = 16;
type Last = { lastAutoTable?: { finalY: number } };

/** fonts: 한글을 포함한 TTF의 base64 */
export function buildPdf(p: Project, area: AreaUnit, fonts: { regular: string; bold: string }): jsPDF {
  const r = buildReport(p, area);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  for (const [file, data, style] of [["r.ttf", fonts.regular, "normal"], ["b.ttf", fonts.bold, "bold"]] as const) { doc.addFileToVFS(file, data); doc.addFont(file, "P", style); }
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), cw = W - M * 2;
  let y = 22;
  const room = (h: number) => { if (y + h > H - 20) { doc.addPage(); y = 20; } };
  const write = (t: string, size: number, o: { bold?: boolean; color?: [number, number, number]; lh?: number; indent?: number } = {}) => {
    doc.setFont("P", o.bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...(o.color ?? INK));
    const lh = o.lh ?? size * 0.55;
    for (const line of doc.splitTextToSize(t, cw - (o.indent ?? 0)) as string[]) { room(lh); doc.text(line, M + (o.indent ?? 0), y); y += lh; }
  };
  write(r.title, 20, { bold: true, lh: 9 });
  write(`${r.type}   |   작성일 ${r.date}`, 10, { color: SUB, lh: 6 });
  if (r.sample) write("예시·연습용 데이터로 작성한 보고서입니다. 실제 투자 판단에 사용할 수 없습니다.", 10, { bold: true, color: [176, 60, 40], lh: 6 });
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.6); doc.line(M, y, W - M, y); y += 9;
  const styles = { font: "P", fontSize: 9, textColor: INK, lineColor: [218, 222, 230] as [number, number, number], lineWidth: 0.1, cellPadding: 1.8, overflow: "linebreak" as const };
  const isNum = (s: string) => /^[−\-+]?[\d,.]+/.test(s) || s === "—";
  for (const s of r.sections) {
    room(26);
    write(s.heading, 13, { bold: true, lh: 7 });
    for (const t of s.text ?? []) { write(t, 10, { lh: 5.4 }); y += 1; }
    if (s.kv) {
      const rows: string[][] = [];
      for (let i = 0; i < s.kv.length; i += 2) rows.push([...s.kv[i], ...(s.kv[i + 1] ?? ["", ""])]);
      autoTable(doc, { startY: y - 2, margin: { left: M, right: M, top: 18, bottom: 18 }, body: rows, theme: "grid", styles, columnStyles: { 0: { cellWidth: 38, textColor: SUB }, 1: { cellWidth: cw / 2 - 38, fontStyle: "bold" }, 2: { cellWidth: 38, textColor: SUB }, 3: { fontStyle: "bold" } } });
      y = (doc as unknown as Last).lastAutoTable!.finalY + 6;
    }
    if (s.table) {
      const { head, rows } = s.table;
      const size = head.length > 14 ? 5 : head.length > 9 ? 6.5 : head.length > 6 ? 7.5 : 8.5;
      const right = new Set(head.map((_, c) => c).filter((c) => c > 0 && rows.length > 0 && rows.every((x) => isNum(x[c] ?? "—"))));
      autoTable(doc, { startY: y - 2, margin: { left: M, right: M, top: 18, bottom: 18 }, head: [head], body: rows, theme: "grid", styles: { ...styles, fontSize: size, cellPadding: head.length > 9 ? 1 : 1.8 }, headStyles: { fillColor: [236, 239, 245], textColor: INK, fontStyle: "bold" }, rowPageBreak: "avoid",
        didParseCell: (d) => { if (right.has(d.column.index)) d.cell.styles.halign = "right"; } });
      y = (doc as unknown as Last).lastAutoTable!.finalY + 6;
    }
    if (s.bars?.length) {
      const max = Math.max(...s.bars.map((b) => Math.abs(b.value)), 1);
      for (const b of s.bars) {
        room(7);
        doc.setFont("P", "normal"); doc.setFontSize(9); doc.setTextColor(...SUB); doc.text(b.label, M, y);
        const fill: [number, number, number] = b.value < 0 ? [90, 120, 170] : GOLD;
        doc.setFillColor(...fill); doc.rect(M + 40, y - 3.2, Math.max(0.3, (Math.abs(b.value) / max) * (cw - 90)), 4, "F");
        doc.setTextColor(...INK); doc.text(b.display, W - M, y, { align: "right" }); y += 6.5;
      }
      y += 2;
    }
    y += 3;
  }
  y += 2; write(r.disclaimer, 8.5, { color: SUB, lh: 4.6 });
  const n = doc.getNumberOfPages();
  for (let k = 1; k <= n; k++) {
    doc.setPage(k); doc.setFont("P", "normal"); doc.setFontSize(8); doc.setTextColor(...SUB);
    doc.text(`REALTY VAULT PRO${r.sample ? " · 예시 데이터" : ""}`, M, H - 10); doc.text(`${k} / ${n}`, W - M, H - 10, { align: "right" });
  }
  doc.setProperties({ title: r.title, subject: r.type, creator: "REALTY VAULT PRO" });
  return doc;
}

const FONTS = ARTIFACT ? "fonts/" : "/fonts/";
let cache: Promise<{ regular: string; bold: string }> | null = null;
async function fontData(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("글꼴을 불러오지 못했습니다.");
  const b = new Uint8Array(await res.arrayBuffer());
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function exportPdf(p: Project, area: AreaUnit) {
  cache ??= Promise.all([fontData(`${FONTS}Pretendard-Regular.ttf`), fontData(`${FONTS}Pretendard-Bold.ttf`)]).then(([regular, bold]) => ({ regular, bold }));
  let fonts;
  try { fonts = await cache; } catch (e) { cache = null; throw e; }
  await download(buildPdf(p, area, fonts).output("blob"), fileName(p.name, "pdf"));
}
