import type { Announcement } from "../types";
import { isSale, pick, toCategory, toDate, toTargets } from "./normalize";

/**
 * 한국토지주택공사 분양임대공고문 조회 (공공데이터포털).
 * 마이홈 반영이 늦을 때를 위한 보조 출처예요. 임대주택(UPP_AIS_TP_CD=06)만 받아요.
 * ⚠️ 엔드포인트와 필드명은 인증키 발급 후 실제 응답으로 한 번 확인해야 해요.
 */
const DEFAULT_URL = "https://apis.data.go.kr/B552555/lhLeaseNoticeInfo1/lhLeaseNoticeInfo1";
const REGIONS = [
  { code: "11", name: "서울" as const },
  { code: "41", name: "경기" as const },
];

export async function fetchLh(key: string, from: string, to: string): Promise<Announcement[]> {
  const base = process.env.LH_NOTICE_URL || DEFAULT_URL;
  const out: Announcement[] = [];
  for (const r of REGIONS) {
    for (let page = 1; page <= 20; page++) {
      const url = new URL(base);
      url.searchParams.set("serviceKey", key);
      url.searchParams.set("PG_SZ", "100");
      url.searchParams.set("PAGE", String(page));
      url.searchParams.set("UPP_AIS_TP_CD", "06");
      url.searchParams.set("CNP_CD", r.code);
      url.searchParams.set("PAN_ST_DT", from.replaceAll("-", ""));
      url.searchParams.set("PAN_ED_DT", to.replaceAll("-", ""));
      const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 } });
      if (!res.ok) throw new Error(`LH API ${res.status}`);
      const text = await res.text();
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
        if (isSale(text2)) continue;
        out.push({
          id: `lh:${pick(it, "PAN_ID") ?? title}`,
          source: "lh",
          org: "LH",
          title,
          region: r.name,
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
  return out;
}
