import type { Announcement } from "../types";
import { boardDate, cleanText, isRecruitNotice } from "./board";
import { fetchText, isNotHousing, isSale, toCategory, toTargets } from "./normalize";

/**
 * GH 경기주택도시공사 「분양/임대 공고」 게시판 (공공데이터 API가 없어 게시판을 읽어요).
 * 2026-11-28 확인: srCategoryId=12(주택)·articleLimit=100·article.offset으로 GET 조회,
 * 등록일 순으로 와요. 분양·택지·매입 공모·발표 글이 섞여 있어 제목으로 걸러요.
 * 접수기간·발표일은 목록에 없고 공고문에만 있어요.
 */
const BASE = "https://www.gh.or.kr/gh/announcement-of-salerental001.do";
const LIMIT = 100;

export async function fetchGh(from: string, to: string): Promise<Announcement[]> {
  const out: Announcement[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < 10; page++) {
    const url = new URL(BASE);
    url.searchParams.set("srCategoryId", "12");
    url.searchParams.set("article.offset", String(page * LIMIT));
    url.searchParams.set("articleLimit", String(LIMIT));
    const rows = parseGhList(await fetchText(url, "GH 게시판"));
    let older = false;
    for (const r of rows) {
      if (!r.date || r.date > to) continue;
      if (r.date < from) {
        if (!r.pinned) older = true;
        continue;
      }
      if (seen.has(r.no)) continue;
      seen.add(r.no);
      if (!isRecruitNotice(r.title) || isSale(r.title) || isNotHousing(r.title)) continue;
      out.push({
        id: `gh:${r.no}`,
        source: "gh",
        org: "GH",
        title: r.title,
        region: "경기",
        typeRaw: r.dept ? `GH ${r.dept}` : "GH 공공임대",
        category: toCategory(r.title),
        targets: toTargets(r.title),
        noticeDate: r.date,
        url: `${BASE}?mode=view&articleNo=${r.no}`,
      });
    }
    if (older || rows.length < LIMIT) break;
  }
  return out;
}

export function parseGhList(html: string) {
  const rows: { no: string; title: string; dept?: string; date?: string; pinned: boolean }[] = [];
  for (const m of html.matchAll(/<tr class="([^"]*)">([\s\S]*?)<\/tr>/g)) {
    const tr = m[2];
    const a = tr.match(/articleNo=(\d+)[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    const cell = (c: string) => cleanText(tr.match(new RegExp(`class="${c}[^"]*">([\\s\\S]*?)</td>`))?.[1] ?? "");
    rows.push({
      no: a[1],
      title: cleanText(a[2]),
      dept: cell("department") || undefined,
      date: boardDate(cell("date")),
      pinned: /notice/.test(m[1]),
    });
  }
  return rows;
}
