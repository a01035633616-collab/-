"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBackup, type VaultData } from "./store";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const cloudEnabled = !!url && !!key;
let client: Promise<SupabaseClient> | null = null;
export const cloud = () => (client ??= import("@supabase/supabase-js").then((m) => m.createClient(url!, key!)));

const LAST = "rvp-cloud-synced-at";
/** 이 기기가 마지막으로 맞춘 시점 이후 다른 기기가 저장했으면 conflict를 돌려줍니다. */
export async function upload(data: VaultData, force = false): Promise<"ok" | "conflict"> {
  const c = await cloud();
  const { data: u } = await c.auth.getUser();
  if (!u.user) throw new Error("로그인이 필요합니다.");
  const cur = await c.from("user_snapshots").select("updated_at").eq("user_id", u.user.id).maybeSingle();
  if (cur.error) throw cur.error;
  if (!force && cur.data && cur.data.updated_at !== localStorage.getItem(`${LAST}:${u.user.id}`)) return "conflict";
  const r = await c.from("user_snapshots").upsert({ user_id: u.user.id, data, updated_at: new Date().toISOString() }).select("updated_at").single();
  if (r.error) throw r.error;
  localStorage.setItem(`${LAST}:${u.user.id}`, r.data.updated_at);
  return "ok";
}
export async function downloadSnapshot(): Promise<VaultData | null> {
  const c = await cloud();
  const { data: u } = await c.auth.getUser();
  if (!u.user) throw new Error("로그인이 필요합니다.");
  const r = await c.from("user_snapshots").select("data,updated_at").eq("user_id", u.user.id).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return null;
  const d = parseBackup(r.data.data);
  localStorage.setItem(`${LAST}:${u.user.id}`, r.data.updated_at);
  return d;
}
