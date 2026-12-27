import { fileURLToPath } from "node:url";
import { cpSync, readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// Next 앱의 화면을 그대로 쓰고, 서버가 필요한 부분만 이 폴더의 모듈로 바꿔 끼웁니다.
export default defineConfig({
  root: at("."), base: "./", publicDir: false,
  define: { "process.env.NEXT_PUBLIC_ARTIFACT": '"1"', "process.env.NODE_ENV": '"production"' },
  resolve: { alias: [
    { find: "next/link", replacement: at("./next-link.tsx") }, { find: "next/navigation", replacement: at("./next-navigation.ts") },
    { find: /^@\/lib\/(api|chat|cloud)$/, replacement: at("./$1.ts") }, { find: /^(@\/lib\/export|\.)\/download$/, replacement: at("./download.ts") },
    { find: "exceljs", replacement: at("../node_modules/exceljs/dist/exceljs.min.js") }, { find: /^(html2canvas|canvg)$/, replacement: at("./empty.ts") },
    { find: /^@\//, replacement: at("../src") + "/" },
  ] },
  build: { outDir: at("../out-artifact"), emptyOutDir: true, target: "es2022", modulePreload: false, chunkSizeWarningLimit: 2000,
    rollupOptions: { output: { chunkFileNames: "a/[hash].js", entryFileNames: "a/[hash].js", assetFileNames: (a) => (a.names[0]?.endsWith(".woff2") ? `f/${/subset\.(\d+)/.exec(a.names[0])?.[1]}.woff2` : "a/[hash][extname]") } } },
  worker: { format: "es" },
  css: { postcss: at("..") },
  plugins: [{
    name: "korean-cmaps", resolveId: (id: string) => (id === "virtual:korean-cmaps" ? "\0korean-cmaps" : undefined),
    load(id: string) {
      if (id !== "\0korean-cmaps") return;
      const dir = at("../node_modules/pdfjs-dist/cmaps/");
      return `export default ${JSON.stringify(Object.fromEntries(readdirSync(dir).filter((f) => /^((Uni)?KS|Adobe-Korea1)/.test(f)).map((f) => [f, readFileSync(dir + f, "base64")])))}`;
    },
  }, {
    name: "artifact-files", closeBundle: () => cpSync(at("../public/fonts"), at("../out-artifact/fonts"), { recursive: true }),
    transformIndexHtml: { order: "post", handler: (h: string) => h.replace(/ crossorigin/g, "") },
  }],
});
