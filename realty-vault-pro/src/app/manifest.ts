import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "REALTY VAULT PRO", short_name: "REALTY VAULT", description: "부동산 실무 학습·투자분석·개발 수지분석", lang: "ko", id: "/", start_url: "/", scope: "/",
    display: "standalone", background_color: "#070c16", theme_color: "#070c16", categories: ["education", "finance", "business"],
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "투자분석", url: "/invest" }, { name: "오답노트", url: "/review" }],
  };
}
