import type { Announcement, AssetBand, Category, Profile, Target } from "./types";

/**
 * 공급유형·공급대상별 소득 기준 (도시근로자 가구원수별 월평균소득 대비 %).
 * 2026년 LH·SH·GH 모집공고 원문에 반복해서 나오는 기준을 옮긴 것이에요.
 *   - 맞벌이 신혼부부는 기준이 따로 있어요 (dualIncomePct).
 *   - 1·2인 가구는 행복·국민·통합공공임대에서 기준이 올라가요 (sizeBonus, %p).
 *   - 매입·전세임대 신혼·신생아는 Ⅰ유형(70%, 맞벌이 90%)과 Ⅱ유형(100%, 맞벌이 120%)이 달라요.
 * ⚠️ 공고마다 예외가 있어요. 공고문(PDF)의 자격요건을 수집하면 공고별 값으로 바꿉니다.
 */
type Rule = {
  /** 공급대상별 소득 상한 (%) */
  incomePct: Partial<Record<Target, number>> & { 일반: number };
  /** 맞벌이일 때 공급대상별 소득 상한 (%) */
  dualIncomePct?: Partial<Record<Target, number>>;
  /** 가구원수별 가산 (%p) */
  sizeBonus?: { 1: number; 2: number };
  /** 청년 공급 나이 */
  youthAge?: [number, number];
  /** 자산 기준이 까다로운 유형: 금융자산 구간이 높으면 확인필요 */
  assetStrict?: boolean;
  /** 지원 프로그램(집을 직접 구하는 전세지원 등) */
  program?: boolean;
};

const SIZE = { 1: 20, 2: 10 } as const;

/**
 * 제목에 공급대상이 없는 공고(“서울오류 행복주택 예비입주자 모집공고”)도 보통 여러 계층을 함께 뽑아요.
 * 유형별로 늘 함께 공급하는 계층을 후보로 둬요.
 */
const IMPLICIT_TARGETS: Partial<Record<Category, Target[]>> = {
  행복주택: ["청년", "신혼부부", "대학생", "고령자", "일반"],
  국민임대: ["신혼부부", "일반"],
  "공공임대(분양전환)": ["신혼부부", "일반"],
  장기전세: ["신혼부부", "일반"],
  청년안심주택: ["청년", "신혼부부"],
};

const RULES: Record<Category, Rule> = {
  행복주택: {
    incomePct: { 일반: 100, 청년: 100, 신혼부부: 100, 대학생: 100, 고령자: 100 },
    dualIncomePct: { 신혼부부: 120 },
    sizeBonus: SIZE,
    youthAge: [19, 39],
    assetStrict: true,
  },
  국민임대: { incomePct: { 일반: 70 }, dualIncomePct: { 신혼부부: 90 }, sizeBonus: SIZE, assetStrict: true },
  영구임대: { incomePct: { 일반: 50 }, assetStrict: true },
  통합공공임대: { incomePct: { 일반: 150 }, sizeBonus: SIZE, assetStrict: true },
  매입임대: {
    incomePct: { 일반: 50, 청년: 100, 신혼부부: 70, 다자녀: 70, 고령자: 50 },
    dualIncomePct: { 신혼부부: 90 },
    youthAge: [19, 39],
    assetStrict: true,
  },
  전세임대: {
    incomePct: { 일반: 50, 청년: 100, 신혼부부: 70, 다자녀: 70, 고령자: 50 },
    dualIncomePct: { 신혼부부: 90 },
    youthAge: [19, 39],
    assetStrict: true,
    program: true,
  },
  장기전세: { incomePct: { 일반: 120, 신혼부부: 120 }, dualIncomePct: { 신혼부부: 150 }, program: false },
  "공공임대(분양전환)": { incomePct: { 일반: 100, 신혼부부: 100 }, dualIncomePct: { 신혼부부: 120 } },
  공공지원민간임대: { incomePct: { 일반: 120, 청년: 120, 신혼부부: 120 }, youthAge: [19, 39] },
  청년안심주택: { incomePct: { 일반: 100, 청년: 100, 신혼부부: 100 }, dualIncomePct: { 신혼부부: 120 }, youthAge: [19, 39] },
  기타: { incomePct: { 일반: 100 } },
};

/** 매입·전세임대 신혼·신생아 Ⅱ유형은 기준이 한 단계 높아요. */
function isTypeTwo(title: string) {
  return /Ⅱ|II\b|2유형|Ⅱ유형|미리내집/.test(title);
}

/** 이 공고·대상·가구에 적용할 소득 상한(%)과 설명 */
export function incomeLimit(a: Announcement, target: Target, members: number | undefined, dual: boolean) {
  const rule = RULES[a.category];
  let base = rule.incomePct[target] ?? rule.incomePct.일반;
  let dualLimit = rule.dualIncomePct?.[target];
  if ((a.category === "매입임대" || a.category === "전세임대") && target === "신혼부부" && isTypeTwo(a.title)) {
    base = 100;
    dualLimit = 120;
  }
  const notes: string[] = [];
  let limit = base;
  if (rule.sizeBonus && members && members <= 2) {
    const sized = base + rule.sizeBonus[members as 1 | 2];
    if (sized > limit) {
      limit = sized;
      notes.push(`${members}인 가구`);
    }
  }
  if (dual && dualLimit && dualLimit > limit) {
    limit = dualLimit;
    notes.splice(0, notes.length, "맞벌이");
  }
  return { limit, dualLimit: dual ? undefined : dualLimit, note: notes.join(" · ") };
}

export type Verdict = "ok" | "check" | "no";
export type Reason = { item: string; verdict: Verdict; text: string };
export type Judged = {
  announcement: Announcement;
  verdict: Verdict;
  reasons: Reason[];
  matchedTarget: Target;
  /** 이 공고에서 내가 해당하는 공급대상 전부 (호실 비교에서 씀) */
  eligibleTargets: Target[];
};

export function ageOn(birth: string, on = new Date()): number {
  const b = new Date(birth);
  let age = on.getFullYear() - b.getFullYear();
  const m = on.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < b.getDate())) age--;
  return age;
}

const ASSET_HIGH: AssetBand[] = ["100m-200m", "over200m"];

/**
 * 가구 소득(도시근로자 월평균소득 대비 %). 배우자가 서류 공유를 승인했으면 배우자 소득을 더해요.
 * missingSpouse: 기혼·맞벌이인데 배우자 소득이 아직 안 들어온 경우
 */
export function householdIncome(p: Profile) {
  const own = p.docs.income;
  const share = p.spouse?.status === "linked" ? p.spouse.share : undefined;
  const spousePct = share?.income?.pctOfUrbanAvg ?? 0;
  const married = p.docs.marriage?.marital === "married";
  return {
    pct: own ? own.pctOfUrbanAvg + spousePct : undefined,
    monthly: own ? own.monthly + (share?.income?.monthly ?? 0) : undefined,
    spousePct: share?.income ? spousePct : undefined,
    missingSpouse: married && Boolean(p.manual.dualIncome) && !share,
  };
}

export function judge(a: Announcement, p: Profile, today = new Date()): Judged {
  const rule = RULES[a.category];
  const reasons: Reason[] = [];
  const d = p.docs;

  // 1) 지원할 공급대상 고르기: 공고 대상 중 내가 해당하는 것
  const age = p.identity ? ageOn(p.identity.birth, today) : undefined;
  const marital = d.marriage?.marital;
  const newlywed = marital === "married" || marital === "engaged" || Boolean(p.manual.weddingPlannedAt);
  const youthOk = age != null && rule.youthAge ? age >= rule.youthAge[0] && age <= rule.youthAge[1] : false;
  const offered = a.targets.length === 1 && a.targets[0] === "일반" ? (IMPLICIT_TARGETS[a.category] ?? a.targets) : a.targets;
  const eligibleTargets = offered.filter((t) => {
    if (t === "청년") return youthOk && marital !== "married";
    if (t === "신혼부부") return newlywed;
    if (t === "대학생") return p.manual.situation === "대학생";
    if (t === "고령자") return age != null && age >= 65;
    if (t === "다자녀") return (d.family?.children ?? 0) >= 2;
    if (t === "특정 대상") return false;
    return true;
  });
  // 해당하는 계층이 여럿이면 소득 기준이 가장 넉넉한 계층으로 판정해요.
  const members = d.resident?.members;
  const hh = householdIncome(p);
  const dual = Boolean(p.manual.dualIncome) || Boolean(hh.spousePct);
  const candidates = [...eligibleTargets].sort(
    (x, y) => incomeLimit(a, y, members, dual).limit - incomeLimit(a, x, members, dual).limit,
  );
  const matchedTarget: Target = candidates[0] ?? a.targets[0];

  if (candidates.length === 0 && a.targets.includes("특정 대상")) {
    // 예술인·자립준비청년 등은 프로필로 알 수 없어서, 해당하는 분만 지원하도록 확인필요로 둬요.
    reasons.push({ item: "공급대상", verdict: "check", text: "특정 대상(예술인·자립준비청년 등) 공고예요 · 해당하면 지원 가능" });
  } else if (candidates.length === 0) {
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
  const spouseHomeless = p.spouse?.status === "linked" ? p.spouse.share?.homeless : undefined;
  if (d.localTax) {
    const homeless = d.localTax.homeless && spouseHomeless !== false;
    reasons.push({
      item: "무주택",
      verdict: homeless ? "ok" : "no",
      text: homeless ? (spouseHomeless ? "무주택 (배우자 포함)" : "무주택") : spouseHomeless === false ? "배우자 주택 보유" : "주택 보유",
    });
  } else {
    reasons.push({ item: "무주택", verdict: "check", text: "주택 소유 정보 없음" });
  }

  // 4) 소득
  const { limit, dualLimit, note } = incomeLimit(a, matchedTarget, members, dual);
  const label = `기준 ${limit}% 이하${note ? `(${note})` : ""}`;
  if (d.income && hh.missingSpouse) {
    const pct = d.income.pctOfUrbanAvg;
    reasons.push({
      item: "소득",
      verdict: pct <= limit ? "check" : "no",
      text: `${label} · 배우자 소득을 더해야 해요 (본인만 ${pct}%) · 배우자 연결 필요`,
    });
  } else if (d.income) {
    const pct = hh.pct!;
    const mine = hh.spousePct != null ? `부부 합산 ${pct}%` : `내 소득 ${pct}%`;
    if (pct <= limit) {
      reasons.push({ item: "소득", verdict: "ok", text: `${label} · ${mine}` });
    } else if (dualLimit && newlywed && pct <= dualLimit) {
      // 맞벌이 여부를 아직 모를 때: 맞벌이라면 지원 가능
      reasons.push({ item: "소득", verdict: "check", text: `${label} · ${mine} · 맞벌이면 ${dualLimit}%까지 가능` });
    } else {
      reasons.push({ item: "소득", verdict: pct <= limit + 10 ? "check" : "no", text: `${label} · ${mine}` });
    }
  } else {
    reasons.push({ item: "소득", verdict: "check", text: `${label} · 소득 정보 없음` });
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
  return { announcement: a, verdict, reasons, matchedTarget, eligibleTargets: candidates };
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

/** 공고 상세: 이 공고가 뽑는 공급대상별 기본 기준 (가구원수 가산 반영) */
export function criteriaFor(a: Announcement, members?: number) {
  const rule = RULES[a.category];
  const offered = a.targets.length === 1 && a.targets[0] === "일반" ? (IMPLICIT_TARGETS[a.category] ?? a.targets) : a.targets;
  return offered
    .filter((t) => t !== "특정 대상")
    .map((t) => {
      const single = incomeLimit(a, t, members, false);
      const dual = incomeLimit(a, t, members, true);
      return {
        target: t,
        income: single.limit,
        dualIncome: dual.limit > single.limit ? dual.limit : undefined,
        age: t === "청년" && rule.youthAge ? `만 ${rule.youthAge[0]}~${rule.youthAge[1]}세` : t === "고령자" ? "만 65세 이상" : undefined,
        asset: rule.assetStrict,
        note: t === "신혼부부" ? "혼인 7년 이내 또는 예비 신혼부부" : t === "대학생" ? "대학 재학·입학 예정" : undefined,
      };
    });
}

/** 공고문 호실의 공급대상 원문("청년", "신혼부부·한부모가족", "주거급여수급자")을 판정용 대상으로 */
export function unitTargets(text: string): Target[] {
  const t: Target[] = [];
  if (/청년/.test(text)) t.push("청년");
  if (/신혼|신생아|한부모|예비신혼/.test(text)) t.push("신혼부부");
  if (/대학생/.test(text)) t.push("대학생");
  if (/고령|어르신|65세/.test(text)) t.push("고령자");
  if (/다자녀/.test(text)) t.push("다자녀");
  if (/주거급여|수급자|장애|국가유공|북한이탈|산업단지|근로자/.test(text) && !t.length) t.push("특정 대상");
  return t.length ? t : ["일반"];
}
