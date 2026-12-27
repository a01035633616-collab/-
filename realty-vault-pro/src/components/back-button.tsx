"use client";
import { ChevronLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { leaveMessage } from "@/lib/leave-guard";
import { Button, Dialog } from "./ui";

// 앱 안에서 지나온 화면. 처음 연 화면에서는 브라우저 기록 대신 상위 화면으로 갑니다.
const trail: string[] = [];
const parent = (path: string, search: string) => (path.startsWith("/learn/") ? "/learn" : path.startsWith("/portfolio/") || /(^|&)p=/.test(search) ? "/portfolio" : "/");

export function BackButton() {
  const path = usePathname(), search = useSearchParams().toString(), router = useRouter();
  const [ask, setAsk] = useState("");
  const here = path + (search ? `?${search}` : "");
  useEffect(() => { if (trail.at(-1) === here) return; if (trail.at(-2) === here) trail.pop(); else trail.push(here); }, [here]);
  if (path === "/") return null;
  const go = () => { setAsk(""); if (trail.length > 1) router.back(); else { trail.length = 0; router.push(parent(path, search)); } };
  return (
    <>
      <button type="button" aria-label="뒤로 가기" className="-ml-2 flex h-11 items-center gap-0.5 rounded-md pl-1 pr-2.5 text-sm text-ink-2 hover:bg-raised hover:text-ink" onClick={() => { const m = leaveMessage(); if (m) setAsk(m); else go(); }}><ChevronLeft className="size-5" aria-hidden />뒤로</button>
      <Dialog open={!!ask} onOpenChange={(o) => !o && setAsk("")} title="이 화면을 나갈까요?" description={ask}><div className="flex justify-end gap-2"><Button onClick={() => setAsk("")}>계속하기</Button><Button variant="danger" onClick={go}>나가기</Button></div></Dialog>
    </>
  );
}
