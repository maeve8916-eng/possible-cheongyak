import type { DocId, DocJob } from "./types";

export type DocDef = {
  id: DocId;
  name: string;
  issuer: string;
  group: "정부24" | "대법원 전자가족관계등록" | "홈택스 · 건강보험공단 · 위택스 · 청약홈";
  gives: string;
  /** 시작 후 완료까지 걸리는 시간(ms). 실제 연동 시 기관 응답으로 대체 */
  takes: number;
  /** 추가 인증이 필요한 기관 */
  extraAuth?: boolean;
  /** 첫 시도에 기관 점검으로 실패 */
  failsFirst?: boolean;
  optional?: boolean;
};

export const DOCS: DocDef[] = [
  { id: "resident", name: "주민등록표등본 (과거 주소 포함)", issuer: "정부24", group: "정부24", gives: "거주지 · 전입일 · 세대", takes: 4000 },
  { id: "car", name: "자동차등록원부", issuer: "정부24", group: "정부24", gives: "자동차 가액", takes: 7000 },
  { id: "welfare", name: "수급자 · 차상위 · 장애인 · 한부모 등 증명서", issuer: "정부24", group: "정부24", gives: "해당 시", takes: 26000, optional: true },
  { id: "marriage", name: "혼인관계증명서", issuer: "대법원", group: "대법원 전자가족관계등록", gives: "혼인 상태 · 신고일", takes: 5000 },
  { id: "family", name: "가족관계증명서", issuer: "대법원", group: "대법원 전자가족관계등록", gives: "자녀", takes: 6000 },
  { id: "income", name: "소득금액증명", issuer: "홈택스", group: "홈택스 · 건강보험공단 · 위택스 · 청약홈", gives: "소득", takes: 18000 },
  { id: "healthQual", name: "건강보험 자격득실확인서", issuer: "건보공단", group: "홈택스 · 건강보험공단 · 위택스 · 청약홈", gives: "직장 기간", takes: 8000 },
  { id: "healthPay", name: "건강보험료 납부확인서", issuer: "건보공단", group: "홈택스 · 건강보험공단 · 위택스 · 청약홈", gives: "소득", takes: 9000 },
  { id: "localTax", name: "지방세 세목별 과세증명서", issuer: "위택스", group: "홈택스 · 건강보험공단 · 위택스 · 청약홈", gives: "주택 소유 · 부동산", takes: 10000, failsFirst: true },
  { id: "subscription", name: "청약통장 순위확인서", issuer: "청약홈", group: "홈택스 · 건강보험공단 · 위택스 · 청약홈", gives: "가입기간 · 납입횟수", takes: 12000, extraAuth: true },
];

export type DocState = "done" | "loading" | "waiting" | "needsAuth" | "failed";

export function docState(def: DocDef, job: DocJob, now: number): DocState {
  const elapsed = now - job.startedAt;
  if (def.extraAuth) {
    if (!job.extraAuthAt) return elapsed > 3000 ? "needsAuth" : "waiting";
    return now - job.extraAuthAt >= 3000 ? "done" : "loading";
  }
  if (def.failsFirst) {
    const retry = job.retryAt?.[def.id];
    if (!retry) return elapsed >= def.takes ? "failed" : elapsed > 2000 ? "loading" : "waiting";
    return now - retry >= 3000 ? "done" : "loading";
  }
  if (elapsed >= def.takes) return "done";
  return elapsed > def.takes / 3 ? "loading" : "waiting";
}

export const STATE_LABEL: Record<DocState, { text: string; color: string }> = {
  done: { text: "완료", color: "var(--success)" },
  loading: { text: "불러오는 중", color: "var(--primary)" },
  waiting: { text: "대기", color: "var(--muted)" },
  needsAuth: { text: "인증 한 번 더 필요", color: "var(--warn-2)" },
  failed: { text: "기관 점검 중", color: "var(--warn-2)" },
};
