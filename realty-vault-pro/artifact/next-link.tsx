import type { AnchorHTMLAttributes, Ref } from "react";
import { navigate, toHash } from "./router";
export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; ref?: Ref<HTMLAnchorElement> }) {
  return <a {...rest} href={`#${toHash(href)}`} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); navigate(href); }} />;
}
