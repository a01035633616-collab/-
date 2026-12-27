/** 강의에 표시하는 산식(+ − × ÷ ^ 괄호)을 계산합니다. */
export function evalExpr(src: string): number {
  const t = src.replace(/−/g, "-").replace(/,/g, "").match(/\d+(?:\.\d+)?|[-+×÷*/^()]/g) ?? [];
  if (t.join("") !== src.replace(/−/g, "-").replace(/[,\s]/g, "")) throw new Error(`허용되지 않은 식: ${src}`);
  let i = 0;
  const atom = (): number => { const x = t[i++]; if (x === "(") { const v = sum(); if (t[i++] !== ")") throw new Error("괄호가 맞지 않습니다."); return v; } if (x === "-") return -power(); const v = Number(x); if (x === undefined || Number.isNaN(v)) throw new Error(`잘못된 식: ${src}`); return v; };
  const power = (): number => { const b = atom(); if (t[i] === "^") { i++; return b ** power(); } return b; };
  const product = (): number => { let v = power(); while (t[i] === "×" || t[i] === "*" || t[i] === "÷" || t[i] === "/") v = /[×*]/.test(t[i++]) ? v * power() : v / power(); return v; };
  const sum = (): number => { let v = product(); while (t[i] === "+" || t[i] === "-") v = t[i++] === "+" ? v + product() : v - product(); return v; };
  const v = sum();
  if (i !== t.length) throw new Error(`잘못된 식: ${src}`);
  return v;
}
