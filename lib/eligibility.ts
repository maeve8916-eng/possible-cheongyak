import type { Announcement, AssetBand, Category, Profile, Target } from "./types";

/**
 * 유형별 기본 자격 기준.
 * ⚠️ 공고마다 기준이 달라요. 공고 원문 자격요건을 수집하면 공고별 값으로 바꿉니다.
 *    지금 값은 유형별 통상 기준(도시근로자 월평균소득 대비 %)을 단순화한 것이에요.
 */
type Rule = {
  /** 공급대상별 소득 상한 (%) */
  incomePct: Partial<Record<Target, number>> & { 일반: number };
  /** 청년 공급 나이 */
  youthAge?: [number, number];
  /** 자산 기준이 까다로운 유형: 금융자산 구간이 높으면 확인필요 */
  assetStrict?: boolean;
  /** 지원 프로그램(집을 직접 구하는 전세지원 등) */
  program?: boolean;
};

const RULES: Record<Category, Rule> = {
  행복주택: { incomePct: { 일반: 100, 청년: 100, 신혼부부: 100, 대학생: 100 }, youthAge: [19, 39], assetStrict: true },
  국민임대: { incomePct: { 일반: 70 }, assetStrict: true },
  영구임대: { incomePct: { 일반: 50 }, assetStrict: true },
  통합공공임대: { incomePct: { 일반: 150 }, assetStrict: true },
  매입임대: { incomePct: { 일반: 100, 청년: 100, 신혼부부: 100 }, youthAge: [19, 39], assetStrict: true },
  전세임대: { incomePct: { 일반: 100, 청년: 100, 신혼부부: 100 }, youthAge: [19, 39], assetStrict: true, program: true },
  장기전세: { incomePct: { 일반: 120 }, program: false },
  "공공임대(분양전환)": { incomePct: { 일반: 100 } },
  공공지원민간임대: { incomePct: { 일반: 120, 청년: 120, 신혼부부: 120 }, youthAge: [19, 39] },
  청년안심주택: { incomePct: { 일반: 120, 청년: 120, 신혼부부: 120 }, youthAge: [19, 39] },
  기타: { incomePct: { 일반: 100 } },
};

export type Verdict = "ok" | "check" | "no";
export type Reason = { item: string; verdict: Verdict; text: string };
export type Judged = { announcement: Announcement; verdict: Verdict; reasons: Reason[]; matchedTarget: Target };

export function ageOn(birth: string, on = new Date()): number {
  const b = new Date(birth);
  let age = on.getFullYear() - b.getFullYear();
  const m = on.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < b.getDate())) age--;
  return age;
}

const ASSET_HIGH: AssetBand[] = ["100m-200m", "over200m"];

export function judge(a: Announcement, p: Profile, today = new Date()): Judged {
  const rule = RULES[a.category];
  const reasons: Reason[] = [];
  const d = p.docs;

  // 1) 지원할 공급대상 고르기: 공고 대상 중 내가 해당하는 것
  const age = p.identity ? ageOn(p.identity.birth, today) : undefined;
  const marital = d.marriage?.marital;
  const newlywed = marital === "married" || marital === "engaged" || Boolean(p.manual.weddingPlannedAt);
  const youthOk = age != null && rule.youthAge ? age >= rule.youthAge[0] && age <= rule.youthAge[1] : false;
  const candidates = a.targets.filter((t) => {
    if (t === "청년") return youthOk && marital !== "married";
    if (t === "신혼부부") return newlywed;
    if (t === "대학생") return p.manual.situation === "대학생";
    if (t === "고령자") return age != null && age >= 65;
    return true;
  });
  const matchedTarget: Target = candidates[0] ?? a.targets[0];

  if (candidates.length === 0) {
    reasons.push({ item: "공급대상", verdict: "no", text: `${a.targets.join("·")} 대상 공고예요` });
  } else {
    reasons.push({ item: "공급대상", verdict: "ok", text: `${matchedTarget} 공급` });
  }

  // 2) 거주지: 서울·경기 공고는 해당 지역(또는 수도권) 거주 우선
  if (d.resident) {
    const same = d.resident.region === a.region;
    reasons.push({
      item: "거주지",
      verdict: same ? "ok" : "check",
      text: same ? `${a.region} 거주` : `${a.region} 외 거주 · 공고별 지역 우선순위 확인`,
    });
  }

  // 3) 무주택
  if (d.localTax) {
    reasons.push({ item: "무주택", verdict: d.localTax.homeless ? "ok" : "no", text: d.localTax.homeless ? "무주택" : "주택 보유" });
  } else {
    reasons.push({ item: "무주택", verdict: "check", text: "주택 소유 정보 없음" });
  }

  // 4) 소득
  const limit = rule.incomePct[matchedTarget] ?? rule.incomePct.일반;
  if (d.income) {
    const pct = d.income.pctOfUrbanAvg;
    const v: Verdict = pct <= limit ? "ok" : pct <= limit + 10 ? "check" : "no";
    reasons.push({ item: "소득", verdict: v, text: `기준 ${limit}% 이하 · 내 소득 ${pct}%` });
  } else {
    reasons.push({ item: "소득", verdict: "check", text: `기준 ${limit}% 이하 · 소득 정보 없음` });
  }

  // 5) 자산 (금융자산은 직접 입력한 구간이라 경계면 확인필요)
  if (rule.assetStrict) {
    const band = p.manual.assetBand;
    if (!band) reasons.push({ item: "자산", verdict: "check", text: "금융자산 구간 미입력" });
    else if (ASSET_HIGH.includes(band)) reasons.push({ item: "자산", verdict: "check", text: "금융자산이 자산기준 근처일 수 있어요" });
    else reasons.push({ item: "자산", verdict: "ok", text: "자산기준 이내로 보여요" });
  }

  // 6) 자동차
  if (d.car) {
    reasons.push({ item: "자동차", verdict: d.car.owns ? "check" : "ok", text: d.car.owns ? "자동차 가액 기준 확인" : "자동차 없음" });
  }

  const verdict: Verdict = reasons.some((r) => r.verdict === "no")
    ? "no"
    : reasons.some((r) => r.verdict === "check")
      ? "check"
      : "ok";
  return { announcement: a, verdict, reasons, matchedTarget };
}

export function isProgram(c: Category) {
  return Boolean(RULES[c].program);
}

/** 판정 결과를 유형 묶음별로 셉니다 (W5 카드). */
export function summarize(list: Judged[]) {
  const eligible = list.filter((j) => j.verdict !== "no");
  const groups = {
    "행복주택 · 통합공공임대 · 국민임대": 0,
    "매입임대 · 장기전세": 0,
    "전세임대 등 지원 프로그램": 0,
    "그 밖의 공공임대": 0,
  };
  for (const j of eligible) {
    const c = j.announcement.category;
    if (["행복주택", "통합공공임대", "국민임대", "영구임대"].includes(c)) groups["행복주택 · 통합공공임대 · 국민임대"]++;
    else if (["매입임대", "장기전세"].includes(c)) groups["매입임대 · 장기전세"]++;
    else if (isProgram(c)) groups["전세임대 등 지원 프로그램"]++;
    else groups["그 밖의 공공임대"]++;
  }
  return {
    eligible: eligible.length,
    ok: eligible.filter((j) => j.verdict === "ok").length,
    check: eligible.filter((j) => j.verdict === "check").length,
    groups,
  };
}
