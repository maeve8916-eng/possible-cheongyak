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

export function toCategory(text: string): Category {
  if (/청년안심/.test(text)) return "청년안심주택";
  if (/공공지원\s*민간임대|민간임대/.test(text)) return "공공지원민간임대";
  if (/분양전환|10년\s*공공임대|5년\s*공공임대|공공임대\s*\(?분양/.test(text)) return "공공임대(분양전환)";
  if (/통합공공임대/.test(text)) return "통합공공임대";
  if (/행복주택/.test(text)) return "행복주택";
  if (/국민임대/.test(text)) return "국민임대";
  if (/영구임대/.test(text)) return "영구임대";
  if (/장기전세|장기안심/.test(text)) return "장기전세";
  if (/전세임대/.test(text)) return "전세임대";
  if (/매입임대|매입형|든든전세/.test(text)) return "매입임대";
  return "기타";
}

export function toTargets(text: string): Target[] {
  const t: Target[] = [];
  if (/청년/.test(text)) t.push("청년");
  if (/신혼|신생아|예비신혼/.test(text)) t.push("신혼부부");
  if (/대학생/.test(text)) t.push("대학생");
  if (/고령/.test(text)) t.push("고령자");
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
