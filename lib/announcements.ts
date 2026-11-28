import "server-only";
import type { Announcement } from "./types";
import { fetchMyHome } from "./sources/myhome";
import { fetchLh } from "./sources/lh";
import { fetchSh } from "./sources/sh";
import { fetchGh } from "./sources/gh";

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
  const key = normalizeKey(process.env.DATA_GO_KR_API_KEY);
  const lhKey = normalizeKey(process.env.LH_API_KEY) ?? key;
  const today = new Date().toISOString().slice(0, 10);
  const ym = (d: string) => d.slice(0, 7).replace("-", "");
  const warnings: string[] = [];
  // SH·GH 게시판은 키 없이도 읽을 수 있어요.
  const sources = {
    마이홈: key ? fetchMyHome(key, ym(FROM), ym(today)) : Promise.reject(new Error("DATA_GO_KR_API_KEY 없음")),
    LH: lhKey ? fetchLh(lhKey, FROM, today) : Promise.reject(new Error("LH_API_KEY 없음")),
    SH: fetchSh(FROM, today),
    GH: fetchGh(FROM, today),
  };
  const names = Object.keys(sources) as (keyof typeof sources)[];
  const results = await Promise.allSettled(names.map((n) => sources[n]));

  const items: Announcement[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") items.push(...r.value);
    else warnings.push(`${names[i]}: ${String(r.reason?.message ?? r.reason)}`);
  });

  if (results.every((r) => r.status === "rejected")) {
    return {
      ok: false,
      reason: !key && !lhKey ? "NO_KEY" : "FETCH_FAILED",
      message: warnings.join(" / "),
    };
  }
  return { ok: true, items: mergeCorrections(dedupe(items)), fetchedAt: new Date().toISOString(), warnings };
}

/**
 * 공공데이터포털은 같은 키를 Encoding/Decoding 두 형태로 보여줘요.
 * 요청할 때 다시 인코딩하므로 Decoding 값을 써야 해요. Encoding 값을 넣어도 풀어서 씁니다.
 */
function normalizeKey(v?: string): string | undefined {
  const k = v?.trim();
  if (!k) return undefined;
  if (/%[0-9A-Fa-f]{2}/.test(k)) {
    try {
      return decodeURIComponent(k);
    } catch {
      return k;
    }
  }
  return k;
}

/**
 * 마이홈과 LH에 같은 공고가 있으면 하나로 묶어요. LH 공고번호(panId)가 있으면 그걸로, 없으면 제목으로 비교해요.
 * 마이홈 쪽을 남기되(접수·발표일이 있음), 비어 있는 값은 LH 쪽에서 채워요.
 */
function dedupe(items: Announcement[]): Announcement[] {
  const norm = (s: string) => s.replace(/[\s\[\]()［］〔〕·\-_]/g, "");
  const seen = new Map<string, Announcement>();
  for (const a of items) {
    const k = a.lhPanId ? `pan:${a.lhPanId}` : `${a.org}:${norm(a.title)}`;
    const prev = seen.get(k);
    if (!prev) seen.set(k, a);
    else {
      const [keep, other] = prev.source === "lh" && a.source === "myhome" ? [a, prev] : [prev, a];
      const merged = { ...keep } as Record<string, unknown>;
      for (const [f, v] of Object.entries(other)) if (merged[f] == null || merged[f] === "") merged[f] = v;
      // 마이홈은 단지(구)마다 한 줄씩 줘서, 구 이름은 모아서 보여줘요.
      if (keep.district && other.district && !keep.district.split(", ").includes(other.district)) {
        merged.district = `${keep.district}, ${other.district}`;
      }
      seen.set(k, merged as Announcement);
    }
  }
  return [...seen.values()].sort((a, b) => (b.noticeDate ?? "").localeCompare(a.noticeDate ?? ""));
}

/**
 * 정정·수정공고와 추가모집은 공고번호가 새로 붙어서 원공고와 따로 와요
 * ("[정정공고]서울삼전… 모집공고", "(수정) 2026년 2차 …", "… 예비입주자 추가모집 공고").
 * 같은 기관·지역·제목(정정·수정 표시, 끝의 날짜, "추가" 제외)인 공고를 하나로 묶고 가장 최근 공고를 남겨요.
 * 정정·수정은 90일, 추가모집은 같은 해 안에서만 묶어요. 묶인 이전 공고는 history에 남아요.
 */
function mergeCorrections(items: Announcement[]): Announcement[] {
  const base = (t: string) =>
    t
      .replace(/[\[［(〔]\s*(정정|수정)\s*(공고)?\s*[\]］)〕]/g, "")
      .replace(/^\s*(정정|수정)\s*(공고)?\s*[:\-]?/, "")
      .replace(/\(\s*(공고일\s*:?\s*)?['‘]?\d{2,4}[.\-]\s*\d{1,2}[.\-]\s*\d{1,2}\.?\s*(공고)?\s*\)/g, "")
      .replace(/추가\s*모집/g, "모집")
      .replace(/주택정보\s*추가$/, "")
      .replace(/[\s\[\]()［］〔〕·ㆍ,'‘’"\-_]/g, "");
  const isAdded = (t: string) => /추가\s*모집/.test(t);
  const days = (a?: string, b?: string) =>
    a && b ? Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86_400_000 : Infinity;
  const groups = new Map<string, Announcement[]>();
  for (const a of items) {
    const k = `${a.org}:${a.region}:${base(a.title)}`;
    const g = groups.get(k);
    if (g) g.push(a);
    else groups.set(k, [a]);
  }
  const out: Announcement[] = [];
  for (const g of groups.values()) {
    g.sort((x, y) => (y.noticeDate ?? "").localeCompare(x.noticeDate ?? ""));
    const used = new Set<Announcement>();
    for (const head of g) {
      if (used.has(head)) continue;
      used.add(head);
      const same = g.filter((x) => {
        if (used.has(x)) return false;
        const sameYear = x.noticeDate?.slice(0, 4) === head.noticeDate?.slice(0, 4);
        return isAdded(head.title) || isAdded(x.title) ? sameYear : days(x.noticeDate, head.noticeDate) <= 90;
      });
      same.forEach((x) => used.add(x));
      if (!same.length) {
        out.push(head);
        continue;
      }
      const history = same.map((x) => ({ id: x.id, title: x.title, noticeDate: x.noticeDate, url: x.url }));
      out.push({ ...head, corrections: same.length, originalId: same[same.length - 1].id, history });
    }
  }
  return out.sort((a, b) => (b.noticeDate ?? "").localeCompare(a.noticeDate ?? ""));
}
