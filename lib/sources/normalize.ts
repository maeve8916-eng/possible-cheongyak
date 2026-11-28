import type { Category, Org, Target } from "../types";

export function toDate(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v).replace(/[^0-9]/g, "");
  if (s.length < 8) return undefined;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

export function toOrg(v: unknown): Org | undefined {
  const s = String(v ?? "");
  if (/LH|한국토지주택공사|토지주택/.test(s)) return "LH";
  if (/SH|서울주택도시공사|서울도시주택/.test(s)) return "SH";
  if (/GH|경기주택도시공사|경기도시공사/.test(s)) return "GH";
  return undefined;
}

export function toRegion(v: unknown): "서울" | "경기" | undefined {
  const s = String(v ?? "");
  if (/서울/.test(s)) return "서울";
  if (/경기/.test(s)) return "경기";
  return undefined;
}

/** 분양(매매) 공고인지. 분양전환 공공임대는 임대라서 포함합니다. */
export function isSale(text: string): boolean {
  if (/분양전환/.test(text)) return false;
  return /분양주택|공공분양|신혼희망타운\s*분양|토지|상가|분양(?!전환)/.test(text) && !/임대/.test(text);
}

/** 어린이집·상가처럼 사람이 사는 집이 아닌 임대 공고 */
export function isNotHousing(text: string): boolean {
  return /어린이집|상가|사무실|점포|주차장/.test(text);
}

/**
 * 공공데이터포털은 가끔 연결을 끊어요(2026-11-28 확인: 10초 뒤 connection reset).
 * 세 번까지 다시 시도하고, 결과는 하루 동안 캐시해요.
 */
export async function fetchText(url: URL, label: string, init: RequestInit = {}): Promise<string> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "user-agent": "Mozilla/5.0 (compatible; doeneun-cheongyak)", ...(init.headers ?? {}) },
        next: { revalidate: 60 * 60 * 24 },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return await res.text();
      last = new Error(`${label} ${res.status}`);
      if (res.status < 500) break;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
  throw last instanceof Error ? last : new Error(`${label} 연결 실패`);
}

export function toCategory(text: string): Category {
  if (/청년안심/.test(text)) return "청년안심주택";
  if (/공공지원\s*민간임대|민간임대/.test(text)) return "공공지원민간임대";
  if (/(?<!비)분양전환|10년\s*공공임대|[56]년\s*공공임대|공공임대\s*\(?분양/.test(text)) return "공공임대(분양전환)";
  if (/통합공공임대/.test(text)) return "통합공공임대";
  if (/행복주택/.test(text)) return "행복주택";
  if (/국민임대/.test(text)) return "국민임대";
  if (/영구임대/.test(text)) return "영구임대";
  // SH 보증금지원형 장기안심주택은 집을 직접 구하면 보증금을 지원하는 방식이라 전세임대와 같이 봐요.
  if (/장기안심/.test(text)) return "전세임대";
  if (/장기전세|미리내집/.test(text) && !/매입임대/.test(text)) return "장기전세";
  if (/전세임대/.test(text)) return "전세임대";
  if (/매입임대|매입형|든든전세|수요자\s*맞춤형/.test(text)) return "매입임대";
  return "기타";
}

export function toTargets(text: string): Target[] {
  const t: Target[] = [];
  // 예술인·자립준비청년·부상제대군인처럼 일반 프로필로는 알 수 없는 대상
  if (/자립준비|보호종료|부상\s*제대|위국헌신|연극인|예술인|의료안심|지원주택|장애인|북한이탈|주거급여|수급자\s*전용/.test(text)) {
    return ["특정 대상"];
  }
  if (/청년/.test(text)) t.push("청년");
  if (/신혼|신생아|예비신혼/.test(text)) t.push("신혼부부");
  if (/대학생|희망하우징|공공기숙사/.test(text)) t.push("대학생");
  if (/고령|어르신|실버/.test(text)) t.push("고령자");
  if (/다자녀/.test(text)) t.push("다자녀");
  return t.length ? t : ["일반"];
}

/** 응답 필드명이 기관·버전마다 달라서 후보 이름 중 처음 있는 값을 씁니다. */
export function pick(obj: Record<string, unknown>, ...names: string[]): string | undefined {
  for (const n of names) {
    const v = obj[n] ?? obj[n.toUpperCase()] ?? obj[n.toLowerCase()];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return undefined;
}
