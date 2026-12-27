/** AI로 보내기 전에 개인정보·식별번호를 가립니다. 금액 표기(1,000,000)는 건드리지 않습니다. */
const RULES: [string, RegExp][] = [
  ["주민등록번호", /(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g],
  ["카드번호", /(?<!\d)\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4}(?!\d)/g],
  ["사업자등록번호", /(?<!\d)\d{3}-\d{2}-\d{5}(?!\d)/g],
  ["전화번호", /(?<!\d)(?:01[016789]|02|0[3-6]\d|070)[-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g],
  ["이메일", /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g],
  ["계좌번호", /(?<!\d)\d{2,6}-\d{2,6}-\d{4,8}(?:-\d{1,3})?(?!\d)/g],
  ["API 키", /\b(?:sk|pk|key)-[A-Za-z0-9_-]{16,}\b/g],
];
export function redact(text: string): { text: string; found: string[] } {
  const found = new Set<string>();
  let t = text;
  for (const [name, re] of RULES)
    t = t.replace(re, () => {
      found.add(name);
      return `[${name} 가림]`;
    });
  return { text: t, found: [...found] };
}
