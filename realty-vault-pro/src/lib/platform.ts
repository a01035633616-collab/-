/** claude.ai 아티팩트(서버 없는 단일 페이지)로 빌드했는지 여부. 서버 버전에서는 항상 false입니다. */
export const ARTIFACT: boolean = process.env.NEXT_PUBLIC_ARTIFACT === "1";
