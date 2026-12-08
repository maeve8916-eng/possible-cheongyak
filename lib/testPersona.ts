import type { DocValues, Identity, Manual } from "./types";

/**
 * 시연용 가짜 데이터. 실제 본인인증·공공서류 연동 대신 이 값이 채워집니다.
 * 소득 %는 도시근로자 가구원수별 월평균소득(공고 적용 기준) 대비 값이에요.
 *   A 김하늘: 무주택 미혼 청년, 29세, 1인 가구, 월 320만 원
 *   B 박서준: 맞벌이 신혼부부(2025년 10월 혼인), 31세, 2인 가구, 본인 월 340만 원
 *   C 이지은: B의 배우자, 월 290만 원 (배우자 연결로 B에게 소득·주택 정보를 공유)
 */
export type PersonaId = "a" | "b" | "c";

export type Persona = {
  id: PersonaId;
  label: string;
  identity: Omit<Identity, "method" | "verifiedAt">;
  docs: Required<DocValues>;
  /** 내 정보의 생활·이동 정보 예시 */
  life: Pick<Manual, "workplace" | "hasSubscription" | "hasCar" | "transport" | "maxCommuteMin">;
};

const A: Persona = {
  id: "a",
  label: "미혼 청년 김하늘",
  identity: { name: "김하늘", birth: "1997-03-14", gender: "여", phone: "010-1234-5678", foreigner: false },
  docs: {
    resident: { address: "서울특별시 영등포구 문래로 00, 000호", region: "서울", movedInAt: "2023-04-10", firstMovedInRegionAt: "2019-03-02", isHead: true, members: 1 },
    marriage: { marital: "single" },
    family: { children: 0 },
    income: { annual: 38_400_000, monthly: 3_200_000, pctOfUrbanAvg: 89 },
    healthQual: { employer: "○○주식회사", months: 62 },
    healthPay: { monthlyPremium: 113_000 },
    localTax: { homeless: true },
    car: { owns: false, value: 0 },
    subscription: { years: 6, count: 72 },
    welfare: { classes: [] },
  },
  life: { workplace: "서울 영등포구 여의대로 108 (여의도동)", hasSubscription: true, hasCar: false, transport: ["subway", "bus"], maxCommuteMin: 45 },
};

const B: Persona = {
  id: "b",
  label: "맞벌이 신혼 박서준",
  identity: { name: "박서준", birth: "1995-08-21", gender: "남", phone: "010-2345-6789", foreigner: false },
  docs: {
    resident: { address: "서울특별시 마포구 월드컵로 00, 000호", region: "서울", movedInAt: "2025-11-01", firstMovedInRegionAt: "2018-02-20", isHead: true, members: 2 },
    marriage: { marital: "married", marriedAt: "2025-10-18" },
    family: { children: 0 },
    income: { annual: 40_800_000, monthly: 3_400_000, pctOfUrbanAvg: 61 },
    healthQual: { employer: "△△테크", months: 70 },
    healthPay: { monthlyPremium: 120_000 },
    localTax: { homeless: true },
    car: { owns: false, value: 0 },
    subscription: { years: 8, count: 96 },
    welfare: { classes: [] },
  },
  life: { workplace: "서울 강남구 테헤란로 152 (역삼동)", hasSubscription: true, hasCar: false, transport: ["subway"], maxCommuteMin: 50 },
};

const C: Persona = {
  id: "c",
  label: "B의 배우자 이지은",
  identity: { name: "이지은", birth: "1996-02-11", gender: "여", phone: "010-3456-7890", foreigner: false },
  docs: {
    resident: { address: "서울특별시 마포구 월드컵로 00, 000호", region: "서울", movedInAt: "2025-11-01", firstMovedInRegionAt: "2020-03-01", isHead: false, members: 2 },
    marriage: { marital: "married", marriedAt: "2025-10-18" },
    family: { children: 0 },
    income: { annual: 34_800_000, monthly: 2_900_000, pctOfUrbanAvg: 52 },
    healthQual: { employer: "□□디자인", months: 41 },
    healthPay: { monthlyPremium: 102_000 },
    localTax: { homeless: true },
    car: { owns: false, value: 0 },
    subscription: { years: 5, count: 60 },
    welfare: { classes: [] },
  },
  life: { workplace: "서울 중구 을지로 100 (을지로2가)", hasSubscription: true, hasCar: false, transport: ["subway", "bus", "bike"], maxCommuteMin: 40 },
};

export const PERSONAS: Record<PersonaId, Persona> = { a: A, b: B, c: C };

/** 테스트 계정(demo-b 등)은 정해진 퍼소나, 실제 소셜 로그인 사용자는 기본 퍼소나(A)로 채워요. */
export function personaFor(userId?: string): Persona {
  const m = userId?.match(/^demo-([abc])$/);
  return PERSONAS[(m?.[1] as PersonaId) ?? "a"];
}

/** 예전 코드 호환 */
export const TEST_IDENTITY = A.identity;
export const TEST_DOCS = A.docs;
