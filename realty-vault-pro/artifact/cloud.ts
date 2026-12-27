/** 아티팩트 버전은 sync.ts가 자동 저장하므로 Supabase 연결을 쓰지 않습니다. */
const off = (): never => { throw new Error("이 버전에서는 쓰지 않습니다."); };
export const cloudEnabled = false;
export const cloud = off, upload = off, downloadSnapshot = off;
