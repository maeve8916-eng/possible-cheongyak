/**
 * SH·GH 게시판 공고를 공공임대 "모집" 공고만 남기도록 거르는 공통 규칙.
 * 게시판에는 당첨자 발표·결과 안내·매입 공모·택지·상가도 섞여 있어요 (2026-11-28 실제 목록으로 확인).
 */
export function isRecruitNotice(title: string): boolean {
  if (!/모집/.test(title)) return false;
  // 발표·결과·안내성 글
  if (/발표|결과|당첨자|서류심사|대상자\s*변동|마감\s*안내|계약\s*안내/.test(title)) return false;
  // 분양·매각·사업 공모·업무시설
  if (/분양주택|민영주택|일반매각|매입\s*공고|사업\s*공모|공유오피스|입주기업|창업|기업체\s*기숙사/.test(title)) return false;
  return true;
}

/** 게시판 HTML 조각에서 태그·엔티티를 걷어낸 글자 */
export function cleanText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "26.11.27" 또는 "2026-11-27" → "2026-11-27" */
export function boardDate(v?: string): string | undefined {
  if (!v) return undefined;
  const m = v.trim().match(/^(\d{2}|\d{4})[.\-](\d{1,2})[.\-](\d{1,2})/);
  if (!m) return undefined;
  const y = m[1].length === 2 ? `20${m[1]}` : m[1];
  return `${y}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
}
