import { useMemo } from "react";
import { useRoute } from "./router";
export const usePathname = () => useRoute().path;
export const useSearchParams = () => { const { search } = useRoute(); return useMemo(() => new URLSearchParams(search), [search]); };
