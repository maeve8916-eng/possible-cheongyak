import type { Announcement } from "../types";
import { isSale, pick, toCategory, toDate, toOrg, toRegion, toTargets } from "./normalize";

/**
 * 국토교통부 마이홈포털 공공주택 모집공고 조회 (공공데이터포털).
 * LH·SH·GH 공고가 공급기관 필드로 함께 들어와요.
 * ⚠️ 엔드포인트와 필드명은 인증키 발급 후 실제 응답으로 한 번 확인해야 해요.
 *    MYHOME_NOTICE_URL 환경변수로 주소를 바꿀 수 있어요.
 */
const DEFAULT_URL = "https://apis.data.go.kr/1613000/HWSPR02/rsdtRcritNtcList";
const REGIONS = [
  { code: "11", name: "서울" },
  { code: "41", name: "경기" },
] as const;

export async function fetchMyHome(key: string, fromYm: string, toYm: string): Promise<Announcement[]> {
  const base = process.env.MYHOME_NOTICE_URL || DEFAULT_URL;
  const out: Announcement[] = [];
  for (const r of REGIONS) {
    for (let page = 1; page <= 20; page++) {
      const url = new URL(base);
      url.searchParams.set("serviceKey", key);
      url.searchParams.set("pageNo", String(page));
      url.searchParams.set("numOfRows", "100");
      url.searchParams.set("brtcCode", r.code);
      url.searchParams.set("yearMtBegin", fromYm);
      url.searchParams.set("yearMtEnd", toYm);
      url.searchParams.set("_type", "json");
      const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 } });
      if (!res.ok) throw new Error(`마이홈 API ${res.status}`);
      const text = await res.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`마이홈 API 응답이 JSON이 아니에요: ${text.slice(0, 120)}`);
      }
      const items = extractItems(json);
      for (const it of items) {
        const a = toAnnouncement(it, r.name);
        if (a) out.push(a);
      }
      if (items.length < 100) break;
    }
  }
  return out;
}

function extractItems(json: unknown): Record<string, unknown>[] {
  const j = json as Record<string, any>;
  const body = j?.response?.body ?? j?.body ?? j;
  const header = j?.response?.header ?? j?.header;
  if (header?.resultCode && !["00", "0", "000"].includes(String(header.resultCode))) {
    throw new Error(`마이홈 API 오류 ${header.resultCode} ${header.resultMsg ?? ""}`);
  }
  let items = body?.items?.item ?? body?.item ?? body?.items ?? body?.data ?? [];
  if (!Array.isArray(items)) items = items ? [items] : [];
  return items;
}

function toAnnouncement(it: Record<string, unknown>, regionName: string): Announcement | null {
  const title = pick(it, "pblancNm", "rcritPblancNm", "pblancNmCn") ?? "";
  const typeRaw = [pick(it, "houseTyNm", "hsmpTyNm"), pick(it, "suplyTyNm", "rentSecd", "suplyTy")].filter(Boolean).join(" · ");
  const org = toOrg(pick(it, "suplyInsttNm", "insttNm", "splyInsttNm") ?? title);
  if (!org) return null; // LH·SH·GH만
  const text = `${title} ${typeRaw}`;
  if (isSale(text)) return null;
  const region = toRegion(pick(it, "brtcNm", "ctpvNm") ?? regionName) ?? (regionName as "서울" | "경기");
  const id = pick(it, "pblancId", "rcritPblancId") ?? `${org}-${title}`;
  return {
    id: `myhome:${id}`,
    source: "myhome",
    org,
    title,
    region,
    district: pick(it, "signguNm", "sggNm"),
    typeRaw: typeRaw || "공공임대",
    category: toCategory(text),
    targets: toTargets(text),
    status: pick(it, "sttusNm", "pblancSttusNm"),
    noticeDate: toDate(pick(it, "rcritPblancDe", "pblancDe")),
    receiptStart: toDate(pick(it, "beginDe", "rcptBgnde", "subscrptRceptBgnde")),
    receiptEnd: toDate(pick(it, "endDe", "rcptEndde", "subscrptRceptEndde")),
    winnerDate: toDate(pick(it, "przwnerPresnatnDe")),
    url: pick(it, "url", "pcUrl", "dtlUrl", "mobileUrl"),
  };
}
