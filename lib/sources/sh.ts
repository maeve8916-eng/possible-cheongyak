import { unstable_cache } from "next/cache";
import type { Announcement } from "../types";
import { boardDate, cleanText, isRecruitNotice } from "./board";
import { fetchText, isNotHousing, isSale, toCategory, toTargets } from "./normalize";

/**
 * SH 서울주택도시개발공사 「주택임대」 게시판 (공공데이터 API가 없어 게시판을 읽어요).
 * 2026-11-28 확인: list.do에 POST로 isRecrnoti=Y·itm_seq_1=1(모집공고만)·recSrchFr/To(공고일)를 주면
 * 한 쪽에 10건씩, 공고일 순으로 와요. 상세는 view.do?seq=… 로 GET 접근돼요.
 * 접수기간·발표일은 목록에 없고 공고문(PDF)에만 있어요.
 */
const BASE = "https://www.i-sh.co.kr/main/lay2/program/S1T294C297/www/brd/m_247";

/**
 * 게시판이 POST라 Next의 fetch 캐시가 안 걸려요. 결과 전체를 하루 동안 캐시해요.
 * 실패(throw)는 캐시되지 않아 다음 요청에서 다시 시도해요.
 */
export const fetchSh = unstable_cache(loadSh, ["sh-board-v1"], { revalidate: 60 * 60 * 24 });

async function loadSh(from: string, to: string): Promise<Announcement[]> {
  const out: Announcement[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= 30; page++) {
    const body = new URLSearchParams({
      page: String(page),
      multi_itm_seq: "2",
      itm_seq_1: "1",
      isRecrnoti: "Y",
      recSrchFr: from,
      recSrchTo: to,
    });
    const html = await fetchText(new URL(`${BASE}/list.do`), "SH 게시판", {
      method: "POST",
      body,
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    const rows = parseShList(html);
    for (const r of rows) {
      if (seen.has(r.seq)) continue;
      seen.add(r.seq);
      if (!isRecruitNotice(r.title) || isSale(r.title) || isNotHousing(r.title)) continue;
      out.push({
        id: `sh:${r.seq}`,
        source: "sh",
        org: "SH",
        title: r.title,
        region: "서울",
        typeRaw: r.dept ? `SH ${r.dept}` : "SH 공공임대",
        category: toCategory(r.title),
        targets: toTargets(r.title),
        noticeDate: r.date,
        url: `${BASE}/view.do?seq=${r.seq}&multi_itm_seq=2`,
      });
    }
    if (rows.length < 10) break;
  }
  return out;
}

export function parseShList(html: string) {
  const rows: { seq: string; title: string; dept?: string; date?: string }[] = [];
  // 목록 표의 줄만 getDetailView('번호') 링크를 가져요 (표 제목은 검색 조건에 따라 바뀌어요).
  for (const tr of html.split(/<tr[\s>]/).slice(1)) {
    const a = tr.match(/getDetailView\('(\d+)'\)[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => cleanText(m[1]));
    const date = tds.map((t) => boardDate(t)).find(Boolean);
    rows.push({ seq: a[1], title: cleanText(a[2]), dept: tds[2] || undefined, date });
  }
  return rows;
}
