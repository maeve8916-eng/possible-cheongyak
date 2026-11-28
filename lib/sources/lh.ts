import type { Announcement } from "../types";
import { fetchText, isNotHousing, isSale, pick, toCategory, toDate, toRegion, toTargets } from "./normalize";

/**
 * 한국토지주택공사 분양임대공고문 조회 (공공데이터포털).
 * 마이홈은 지금 접수 중인 공고만 주기 때문에, 2026-01-01부터 소급(마감 포함)은 이 API로 채워요.
 * 2026-11-28 실제 응답으로 확인한 공고 분류(UPP_AIS_TP_CD):
 *   06 임대주택(행복·국민·영구·통합·50년/6년 공공임대), 13 주거복지(매입임대·전세임대),
 *   39 신혼희망타운(행복주택형만 남기고 공공분양형은 제외)
 * 날짜는 "2026.11.23"(PAN_NT_ST_DT, CLSG_DT)과 "20261119"(PAN_DT) 두 형태로 와요.
 */
const DEFAULT_URL = "https://apis.data.go.kr/B552555/lhLeaseNoticeInfo1/lhLeaseNoticeInfo1";
const UPPER_TYPES = ["06", "13", "39"] as const;
const REGIONS = [
  { code: "11", name: "서울" as const },
  { code: "41", name: "경기" as const },
];

export async function fetchLh(key: string, from: string, to: string): Promise<Announcement[]> {
  const base = process.env.LH_NOTICE_URL || DEFAULT_URL;
  const out: Announcement[] = [];
  for (const r of REGIONS) {
    for (const upper of UPPER_TYPES) {
      for (let page = 1; page <= 20; page++) {
        const url = new URL(base);
        url.searchParams.set("serviceKey", key);
        url.searchParams.set("PG_SZ", "100");
        url.searchParams.set("PAGE", String(page));
        url.searchParams.set("UPP_AIS_TP_CD", upper);
        url.searchParams.set("CNP_CD", r.code);
        url.searchParams.set("PAN_ST_DT", from.replaceAll("-", ""));
        url.searchParams.set("PAN_ED_DT", to.replaceAll("-", ""));
        const text = await fetchText(url, "LH API");
        let json: any;
        try {
          json = JSON.parse(text);
        } catch {
          throw new Error(`LH API 응답이 JSON이 아니에요: ${text.slice(0, 120)}`);
        }
        const list: Record<string, unknown>[] = Array.isArray(json)
          ? (json.find((x: any) => Array.isArray(x?.dsList))?.dsList ?? [])
          : (json?.dsList ?? []);
        for (const it of list) {
          const title = pick(it, "PAN_NM") ?? "";
          const typeRaw = pick(it, "AIS_TP_CD_NM") ?? "임대주택";
          const text2 = `${title} ${typeRaw}`;
          if (isSale(text2) || isNotHousing(text2)) continue;
          out.push({
            id: `lh:${pick(it, "PAN_ID") ?? title}`,
            lhPanId: pick(it, "PAN_ID"),
            source: "lh",
            org: "LH",
            title,
            region: toRegion(pick(it, "CNP_CD_NM")) ?? r.name,
            typeRaw,
            category: toCategory(text2),
            targets: toTargets(text2),
            status: pick(it, "PAN_SS"),
            noticeDate: toDate(pick(it, "PAN_NT_ST_DT", "PAN_DT")),
            receiptEnd: toDate(pick(it, "CLSG_DT")),
            url: pick(it, "DTL_URL", "DTL_URL_MOB"),
          });
        }
        if (list.length < 100) break;
      }
    }
  }
  return out;
}
