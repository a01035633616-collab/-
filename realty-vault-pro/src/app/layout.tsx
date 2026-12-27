import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "REALTY VAULT PRO", template: "%s | REALTY VAULT PRO" },
  description: "부동산 실무 학습, 투자분석, 개발 수지분석을 한곳에서",
  applicationName: "REALTY VAULT PRO",
  appleWebApp: { capable: true, title: "REALTY VAULT", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#070c16", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body><Shell>{children}</Shell></body></html>;
}
