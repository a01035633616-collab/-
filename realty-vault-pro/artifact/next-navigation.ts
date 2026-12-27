import { useMemo } from "react";
import { navigate, useRoute } from "./router";
export const usePathname = () => useRoute().path;
export const useSearchParams = () => { const { search } = useRoute(); return useMemo(() => new URLSearchParams(search), [search]); };
/** 뒤로 가기가 막힌 화면에서도 멈춰 있지 않도록, 주소가 그대로면 대시보드로 보냅니다. */
const router = { push: (h: string) => navigate(h), back: () => { const h = location.hash; history.back(); setTimeout(() => { if (location.hash === h) navigate("/"); }, 600); } };
export const useRouter = () => router;
