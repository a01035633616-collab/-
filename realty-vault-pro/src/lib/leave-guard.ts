/** 떠나면 진행 내용이 사라지는 화면(시험)에서 뒤로가기 전에 한 번 확인합니다. */
let message = "";
export const setLeaveGuard = (m: string) => { message = m; return () => { message = ""; }; };
export const leaveMessage = () => message;
