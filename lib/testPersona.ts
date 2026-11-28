import type { DocValues, Identity } from "./types";

/**
 * 시연용 가짜 데이터. 실제 본인인증·공공서류 연동 대신 이 값이 채워집니다.
 * 퍼소나 A: 무주택 미혼 청년, 29세, 월 소득 320만 원, 문래동 직장.
 */
export const TEST_IDENTITY: Omit<Identity, "method" | "verifiedAt"> = {
  name: "김하늘",
  birth: "1997-03-14",
  gender: "여",
  phone: "010-1234-5678",
  foreigner: false,
};

export const TEST_DOCS: Required<DocValues> = {
  resident: {
    address: "서울특별시 영등포구 문래로 00, 000호",
    region: "서울",
    movedInAt: "2023-04-10",
    firstMovedInRegionAt: "2019-03-02",
    isHead: true,
    members: 1,
  },
  marriage: { marital: "single" },
  family: { children: 0 },
  income: { annual: 38_400_000, monthly: 3_200_000, pctOfUrbanAvg: 89 },
  healthQual: { employer: "○○주식회사", months: 62 },
  healthPay: { monthlyPremium: 113_000 },
  localTax: { homeless: true },
  car: { owns: false, value: 0 },
  subscription: { years: 6, count: 72 },
  welfare: { classes: [] },
};
