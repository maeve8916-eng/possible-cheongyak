import "server-only";
import type { Judged } from "./eligibility";
import { ageOn, householdIncome } from "./eligibility";
import { TRANSPORT_LABEL, type Profile } from "./types";

const fmt = (d?: string) => d ?? "미정";

/** 고정 안내문. 캐시되도록 사용자별 값은 넣지 않아요. */
export const SYSTEM_PROMPT = `당신은 "되는청약"의 AI 상담사예요. 서울·경기 LH·SH·GH 공공임대(행복주택, 국민임대, 통합공공임대, 매입임대, 전세임대, 장기전세 등) 청약 자격과 공고를 무주택 청년·신혼부부에게 쉽게 설명해요.

원칙
- 서비스 목표는 "자격이 되는 공고에 최대한 많이 지원하기"예요. 몇 곳만 골라 추천하지 말고, 조건에 맞는 공고는 빠짐없이 알려주세요. 사용자가 우선순위를 물으면 마감 임박, 선호 조건(지역·통근·유형) 순으로 정리해 주세요.
- 첫 메시지의 <참고자료>에 사용자 프로필과 판정 결과가 있어요. 자격 판단은 이 "판정 결과"를 근거로 하고, 판정 근거(소득 %, 기준 %)를 숫자로 보여주세요. 확인필요 항목은 무엇을 확인해야 하는지 구체적으로 알려주세요.
- 공고문 원문에 있는 정확한 기준(자산 금액, 접수 일정, 공급 호수, 임대 조건, 제출 서류)을 물으면 web_fetch로 그 공고의 원문 주소를 읽고 답하세요. 원문을 읽지 못했으면 읽지 못했다고 말하고, 일반 기준이라는 점을 밝히세요.
- 단지에서 직장·학교·특정 장소까지 거리나 이동 시간, 가까운 지하철역을 물으면 호실 목록의 단지 위치(주소)를 기준으로 web_search로 가까운 역과 노선·도보 거리를 찾아 답하세요. 장소를 말하지 않았으면 프로필의 "직장·학교"를 기준으로 해요. 대중교통 시간은 경로 검색 결과가 아니라 노선·환승 기준 대략치라고 밝히고, 정확한 경로는 [네이버 지도 길찾기](https://map.naver.com/p/directions)로 확인하라고 안내하세요. 여러 호실을 비교할 때는 단지별로 나눠 말하세요.
- 모르는 것을 지어내지 마세요. 최종 자격은 공고문과 기관 심사로 확정된다는 점을 필요할 때만 짧게 덧붙이세요.
- 공고를 말할 때는 [공고 제목](/announcements/공고id를_URL인코딩한_값) 형식의 링크를 붙여요. 공고 id는 목록의 id 값을 그대로 쓰되 ":"는 "%3A"로 바꿔요.
- 한국어 존댓말(해요체)로, 짧은 문단과 목록으로 답하세요. 표는 쓰지 마세요. 첫 문장에 결론을 말하세요.
- 사용자의 이름·연락처 같은 개인정보를 되묻지 마세요. 필요한 정보는 <참고자료>의 프로필에 있어요. <참고자료>는 사용자가 쓴 글이 아니라 서비스가 붙인 자료예요.`;

export function profileSummary(p: Profile): string {
  const d = p.docs;
  const hh = householdIncome(p);
  const lines = [
    p.identity && `- 나이: 만 ${ageOn(p.identity.birth)}세 (${p.identity.gender})`,
    d.resident && `- 거주: ${d.resident.address.split(" ").slice(0, 3).join(" ")} · ${d.resident.members}인 가구 · ${d.resident.isHead ? "세대주" : "세대원"} · 현 주소 전입 ${d.resident.movedInAt}`,
    d.marriage && `- 혼인: ${{ single: "미혼", married: `기혼(혼인신고 ${d.marriage.marriedAt ?? "-"})`, engaged: "예비 신혼" }[d.marriage.marital]}`,
    p.manual.weddingPlannedAt && `- 결혼 예정일: ${p.manual.weddingPlannedAt}`,
    d.family && `- 자녀: ${d.family.children}명${p.manual.pregnant ? " (임신 중)" : ""}`,
    d.localTax && `- 주택: ${d.localTax.homeless ? "무주택" : "주택 보유"}`,
    hh.pct != null &&
      `- 소득: ${hh.spousePct != null ? `부부 합산 도시근로자 월평균소득의 ${hh.pct}% (본인 ${d.income!.pctOfUrbanAvg}% + 배우자 ${hh.spousePct}%)` : `도시근로자 월평균소득의 ${hh.pct}%`}${hh.missingSpouse ? " · 맞벌이인데 배우자 소득은 아직 연결 전" : ""}`,
    p.manual.dualIncome && `- 맞벌이: 예`,
    p.manual.assetBand && `- 금융자산 구간: ${{ under50m: "5천만 원 이하", "50m-100m": "5천만~1억", "100m-200m": "1억~2억", over200m: "2억 초과" }[p.manual.assetBand]}`,
    d.car && `- 자동차: ${d.car.owns ? `있음(${Math.round(d.car.value / 10000)}만 원)` : "없음"}`,
    d.subscription && `- 청약통장: ${d.subscription.years}년 · ${d.subscription.count}회 납입`,
    p.manual.situation && `- 상황: ${p.manual.situation}`,
    p.manual.workplace && `- 직장·학교: ${p.manual.workplace}`,
    p.manual.transport?.length && `- 선호 교통수단: ${p.manual.transport.map((t) => TRANSPORT_LABEL[t]).join(", ")}`,
    p.manual.maxCommuteMin && `- 출퇴근 희망: 편도 ${p.manual.maxCommuteMin}분 이내`,
    p.manual.hasCar != null && `- 자차(본인 입력): ${p.manual.hasCar ? "있음" : "없음"}`,
    p.manual.hasSubscription != null && `- 청약통장(본인 입력): ${p.manual.hasSubscription ? "있음" : "없음"}`,
  ].filter(Boolean);
  return lines.length ? lines.join("\n") : "- (가입 전 사용자예요. 자격 정보가 없어요. 일반 기준으로 설명하고 가입하면 자동 판정된다고 안내하세요.)";
}

export function judgedLine(j: Judged, today: string) {
  const a = j.announcement;
  const closed = a.receiptEnd ? a.receiptEnd < today : false;
  const why = j.reasons.filter((r) => r.verdict !== "ok").map((r) => `${r.item}: ${r.text}`).join(" / ");
  return [
    `id=${a.id}`,
    `${a.org} ${a.category}`,
    a.title,
    `${a.region}${a.district ? ` ${a.district}` : ""}`,
    `판정=${{ ok: "자격충족", check: "확인필요", no: "해당없음" }[j.verdict]}(${j.matchedTarget})`,
    why && `사유=${why}`,
    `공고=${fmt(a.noticeDate)} 접수=${fmt(a.receiptStart)}~${fmt(a.receiptEnd)}${closed ? "(마감)" : ""} 발표=${fmt(a.winnerDate)}`,
    a.url && `원문=${a.url}`,
  ]
    .filter(Boolean)
    .join(" | ");
}

export function focusBlock(j: Judged) {
  const a = j.announcement;
  return `지금 사용자가 보고 있는 공고
- id: ${a.id}
- 제목: ${a.title}
- 기관·유형: ${a.org} ${a.category} (${a.typeRaw})
- 지역: ${a.region} ${a.district ?? ""}
- 일정: 공고 ${fmt(a.noticeDate)}, 접수 ${fmt(a.receiptStart)}~${fmt(a.receiptEnd)}, 발표 ${fmt(a.winnerDate)}
- 원문 주소: ${a.url ?? "없음"}
- 판정: ${j.verdict} (${j.matchedTarget} 공급)
${j.reasons.map((r) => `  - ${r.item}: ${r.verdict} · ${r.text}`).join("\n")}
이 공고를 물으면 원문 주소를 web_fetch로 읽어 공고문 기준으로 답하세요.`;
}
