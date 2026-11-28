import "server-only";
import type { Announcement } from "./types";
import { fetchMyHome } from "./sources/myhome";
import { fetchLh } from "./sources/lh";

export type AnnouncementResult =
  | { ok: true; items: Announcement[]; fetchedAt: string; warnings: string[] }
  | { ok: false; reason: "NO_KEY" | "FETCH_FAILED"; message: string };

/** 수집 시작일: 2026-01-01부터 소급 (데이터 수집 기준 문서) */
const FROM = "2026-01-01";

/**
 * 서울·경기 LH·SH·GH 공공임대 공고를 불러와요.
 * 결과는 하루 동안 캐시되고, 그 뒤 첫 요청에서 새로 받아요 (일 단위 갱신).
 */
export async function getAnnouncements(): Promise<AnnouncementResult> {
  const key = process.env.DATA_GO_KR_API_KEY;
  if (!key) {
    return { ok: false, reason: "NO_KEY", message: "공공데이터포털 인증키(DATA_GO_KR_API_KEY)가 아직 설정되지 않았어요." };
  }
  const today = new Date().toISOString().slice(0, 10);
  const ym = (d: string) => d.slice(0, 7).replace("-", "");
  const warnings: string[] = [];
  const [myhome, lh] = await Promise.allSettled([fetchMyHome(key, ym(FROM), ym(today)), fetchLh(key, FROM, today)]);

  const items: Announcement[] = [];
  if (myhome.status === "fulfilled") items.push(...myhome.value);
  else warnings.push(`마이홈: ${String(myhome.reason?.message ?? myhome.reason)}`);
  if (lh.status === "fulfilled") items.push(...lh.value);
  else warnings.push(`LH: ${String(lh.reason?.message ?? lh.reason)}`);

  if (myhome.status === "rejected" && lh.status === "rejected") {
    return { ok: false, reason: "FETCH_FAILED", message: warnings.join(" / ") };
  }
  return { ok: true, items: dedupe(items), fetchedAt: new Date().toISOString(), warnings };
}

/** 마이홈과 LH에 같은 공고가 있으면 마이홈 쪽을 남겨요. */
function dedupe(items: Announcement[]): Announcement[] {
  const norm = (s: string) => s.replace(/[\s\[\]()［］〔〕·\-_]/g, "");
  const seen = new Map<string, Announcement>();
  for (const a of items) {
    const k = `${a.org}:${norm(a.title)}`;
    const prev = seen.get(k);
    if (!prev || (prev.source === "lh" && a.source === "myhome")) seen.set(k, a);
  }
  return [...seen.values()].sort((a, b) => (b.noticeDate ?? "").localeCompare(a.noticeDate ?? ""));
}
