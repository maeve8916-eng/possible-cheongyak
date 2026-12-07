/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export const todayStr = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

export const fmt = (d?: string) => (d ? d.slice(2).replaceAll("-", ".") : "");
export const fmtFull = (d?: string) => (d ? d.replaceAll("-", ".") : "");

export function daysUntil(d: string, from = todayStr()) {
  return Math.round((new Date(d).getTime() - new Date(from).getTime()) / 86_400_000);
}

export function dday(end?: string) {
  if (!end) return { text: "일정 확인", closed: false, n: 9999 };
  const n = daysUntil(end);
  if (n < 0) return { text: "마감", closed: true, n };
  return { text: n === 0 ? "오늘 마감" : `마감 D-${n}`, closed: false, n };
}

export const annHref = (id: string) => `/announcements/${encodeURIComponent(id)}`;
