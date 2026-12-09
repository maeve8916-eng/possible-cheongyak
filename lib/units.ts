import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { unstable_cache } from "next/cache";
import type { Announcement } from "./types";

/**
 * 공고문 PDF에서 호실(단지 × 주택형 × 공급대상) 단위 정보를 뽑아요.
 * LH청약플러스 공고 상세 페이지의 첨부파일 목록에서 모집공고문 PDF를 찾아 Claude가 읽어요.
 * 2026-12-07 확인: 첨부 링크는 javascript:fileDownLoad('파일번호'), 실제 주소는 /lhapply/lhFile.do?fileid=파일번호.
 * 결과는 7일 캐시해요 (정정공고는 새 공고로 따로 들어와요).
 */
export type Unit = {
  complex: string;
  location: string | null;
  houseType: string;
  exclusiveArea: number | null;
  rooms: number | null;
  bathrooms: number | null;
  target: string;
  /** 이번에 바로 입주할 세대로 뽑는 수(예비입주자만 모집이면 0) */
  supplyCount: number | null;
  /** 예비입주자(대기) 모집 인원 */
  waitlistCount: number | null;
  /** 이번 공고에서 이 호실은 예비입주자만 뽑는지 */
  waitlistOnly: boolean;
  deposit: number | null;
  monthlyRent: number | null;
  note: string | null;
};

export type UnitsResult = {
  ok: true;
  pdfName: string;
  pdfUrl: string;
  units: Unit[];
  schedule: { receiptStart: string | null; receiptEnd: string | null; docsDue: string | null; winnerDate: string | null; contractStart: string | null };
  conversion: string | null;
  /** 예비입주자 운영 방식(순번 부여, 유효기간 등) 한두 문장 */
  waitlistInfo: string | null;
  /** 공고문에 있는 직전 경쟁률·당첨 관련 특이사항 */
  competitionNote: string | null;
  eligibility: string[];
  extractedAt: string;
};
export type UnitsError = { ok: false; reason: "NO_PDF" | "UNSUPPORTED" | "NO_KEY" | "FAILED"; message: string };

const LH = "https://apply.lh.or.kr";
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36" };

/** LH 공고 상세 페이지 주소 */
function lhDetailUrl(a: Announcement): string | undefined {
  if (a.url?.startsWith(`${LH}/`)) return a.url;
  return undefined;
}

/** 상세 페이지의 첨부파일 중 모집공고문 PDF를 골라요 (팸플릿·안내문보다 공고문 우선). */
export function pickNoticePdf(html: string): { id: string; name: string } | undefined {
  const files: { id: string; name: string }[] = [];
  for (const m of html.matchAll(/fileDownLoad\(\s*'(\d+)'\s*\)[^>]*>([\s\S]*?)<\/a>/g)) {
    const name = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (/\.pdf$/i.test(name)) files.push({ id: m[1], name });
  }
  const score = (n: string) =>
    (/공고/.test(n) ? 4 : 0) + (/모집/.test(n) ? 2 : 0) - (/팸플릿|팜플렛|리플렛|안내문|평면|배치|도면|FAQ|자주/i.test(n) ? 10 : 0);
  return files.sort((x, y) => score(y.name) - score(x.name))[0];
}

async function findPdf(a: Announcement) {
  const detail = lhDetailUrl(a);
  if (!detail) return { error: { ok: false, reason: "UNSUPPORTED", message: `${a.org} 공고문 PDF 읽기는 아직 LH 공고만 돼요.` } as UnitsError };
  const res = await fetch(detail, { headers: UA, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`LH 공고 페이지 ${res.status}`);
  const file = pickNoticePdf(await res.text());
  if (!file) return { error: { ok: false, reason: "NO_PDF", message: "공고 페이지에서 공고문 PDF를 찾지 못했어요." } as UnitsError };
  return { file, url: `${LH}/lhapply/lhFile.do?fileid=${file.id}`, referer: detail };
}

const nullable = (type: string) => ({ anyOf: [{ type }, { type: "null" }] });
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["units", "schedule", "conversion", "waitlistInfo", "competitionNote", "eligibility"],
  properties: {
    units: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["complex", "location", "houseType", "exclusiveArea", "rooms", "bathrooms", "target", "supplyCount", "waitlistCount", "waitlistOnly", "deposit", "monthlyRent", "note"],
        properties: {
          complex: { type: "string", description: "단지명 (예: 서울가좌역 행복주택)" },
          location: { ...nullable("string"), description: "단지 소재지 주소, 공고문 표기 그대로 (도로명 또는 지번 전체)" },
          houseType: { type: "string", description: "주택형 이름 그대로 (예: 16, 36A, 59㎡)" },
          exclusiveArea: { ...nullable("number"), description: "전용면적 ㎡" },
          rooms: { ...nullable("integer"), description: "방 개수 (공고문 평면·주택형 안내에 있을 때만, 원룸형은 1)" },
          bathrooms: { ...nullable("integer"), description: "화장실(욕실) 개수 (공고문에 있을 때만)" },
          target: { type: "string", description: "공급대상(계층) 이름 원문 그대로 (예: 청년, 신혼부부·한부모가족, 대학생, 고령자, 주거급여수급자, 일반)" },
          supplyCount: { ...nullable("integer"), description: "이번에 입주자(당첨자)로 선정하는 공급 세대수(호수). 예비입주자만 모집하면 0. 표에 없으면 null" },
          waitlistCount: { ...nullable("integer"), description: "예비입주자(대기자) 모집 인원. 공고문에 '공급호수의 N%'나 'N배수'로만 적혀 있으면 계산한 인원. 없으면 null" },
          waitlistOnly: { type: "boolean", description: "이번 공고에서 이 호실은 예비입주자만 모집하면 true (빈집이 생길 때 순번대로 입주)" },
          deposit: { ...nullable("integer"), description: "기본 임대보증금 (원 단위 정수)" },
          monthlyRent: { ...nullable("integer"), description: "기본 월임대료 (원 단위 정수)" },
          note: { ...nullable("string"), description: "이 호실만의 특이사항 (복층, 확장형, 소득·자산 기준이 다르면 그 내용 등). 없으면 null" },
        },
      },
    },
    schedule: {
      type: "object",
      additionalProperties: false,
      required: ["receiptStart", "receiptEnd", "docsDue", "winnerDate", "contractStart"],
      properties: {
        receiptStart: { ...nullable("string"), description: "청약 접수 시작일 YYYY-MM-DD" },
        receiptEnd: { ...nullable("string"), description: "청약 접수 마감일 YYYY-MM-DD" },
        docsDue: { ...nullable("string"), description: "서류 제출 마감일 YYYY-MM-DD" },
        winnerDate: { ...nullable("string"), description: "당첨자(예비입주자) 발표일 YYYY-MM-DD" },
        contractStart: { ...nullable("string"), description: "계약 시작일 YYYY-MM-DD" },
      },
    },
    conversion: { ...nullable("string"), description: "보증금·월임대료 상호전환 규칙 한두 문장 (전환 한도, 전환이율)" },
    waitlistInfo: { ...nullable("string"), description: "예비입주자 선정·운영 방식 한두 문장 (순번 부여 방식, 명부 유효기간, 공급호수 대비 예비자 비율 등). 없으면 null" },
    competitionNote: { ...nullable("string"), description: "공고문에 직전 공고 경쟁률, 기존 예비자 잔여, 미달 시 처리 등 당첨 가능성에 관한 내용이 있으면 한두 문장. 없으면 null" },
    eligibility: {
      type: "array",
      items: { type: "string" },
      description: "공급대상별 자격 요건 원문 핵심 문장 (소득·자산·자동차 금액 기준 포함, 공고문 표현 그대로, 최대 12개)",
    },
  },
} as const;

const PROMPT = `첨부한 공공임대 모집공고문에서 호실 정보를 빠짐없이 뽑아 주세요.
- units는 "단지 × 주택형 × 공급대상" 한 줄씩이에요. 같은 주택형이라도 공급대상(청년·신혼부부·대학생·고령자 등)마다 임대조건이나 세대수가 다르면 따로 적어요.
- 임대보증금·월임대료는 공고문의 "기본" 임대조건 금액을 원 단위 정수로 적어요(천원 단위 표는 1000을 곱해요). 전환 후 금액은 넣지 말고 conversion에 규칙만 적어요.
- 세대수는 "이번에 당첨자로 뽑는 공급호수"(supplyCount)와 "예비입주자 모집 인원"(waitlistCount)을 나눠 적어요. 예비입주자만 모집하는 공고·호실이면 supplyCount 0, waitlistOnly true예요. 예비자가 "공급호수의 N%"나 "N배수"로만 적혀 있으면 계산해서 정수로 넣어요.
- 방·화장실 개수는 공고문의 평면도·주택형 개요·단지 안내에 적혀 있으면 넣어요(예: "방2, 욕실1", "원룸형"은 방 1).
- location은 단지별 소재지(주소)를 공고문 표기 그대로 적어요.
- 공고문에 없는 값은 null로 두고 추측하지 마세요.
- 단지명은 공고문 표기를 그대로 쓰세요.`;

async function extract(a: Announcement): Promise<UnitsResult | UnitsError> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, reason: "NO_KEY", message: "AI 키가 설정되지 않았어요." };
  const found = await findPdf(a);
  if ("error" in found) return found.error!;
  const res = await fetch(found.url, { headers: { ...UA, referer: found.referer }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`공고문 PDF ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.subarray(0, 4).toString() !== "%PDF") throw new Error("공고문 파일이 PDF가 아니에요.");
  if (buf.length > 30 * 1024 * 1024) return { ok: false, reason: "FAILED", message: "공고문 PDF가 너무 커요." };

  const client = new Anthropic();
  const stream = client.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 32000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
    messages: [
      {
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") }, title: found.file.name },
          { type: "text", text: `공고: ${a.title}\n\n${PROMPT}` },
        ],
      },
    ],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") return { ok: false, reason: "FAILED", message: "AI가 이 공고문을 읽지 못했어요." };
  const text = msg.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("AI 응답이 비었어요.");
  const parsed = JSON.parse(text.text) as Omit<UnitsResult, "ok" | "pdfName" | "pdfUrl" | "extractedAt">;
  return { ok: true, pdfName: found.file.name, pdfUrl: found.url, ...parsed, extractedAt: new Date().toISOString() };
}

/** 성공 결과만 7일 캐시해요. 실패(throw)는 캐시되지 않아 다음에 다시 시도해요. 키는 공고 id·주소만 써요. */
const cached = unstable_cache(
  async (id: string, url: string, title: string, org: string) => {
    const r = await extract({ id, url, title, org } as Announcement);
    if (!r.ok && r.reason === "FAILED") throw new Error(r.message);
    return r;
  },
  ["units-v3"],
  { revalidate: 60 * 60 * 24 * 7 },
);

/** 같은 공고를 동시에 여러 번 읽지 않게 진행 중인 작업을 같이 기다려요. */
const inflight = new Map<string, Promise<UnitsResult | UnitsError>>();

export function getUnits(a: Announcement): Promise<UnitsResult | UnitsError> {
  const hit = inflight.get(a.id);
  if (hit) return hit;
  const p = cached(a.id, a.url ?? "", a.title, a.org)
    .catch((e): UnitsError => {
      console.error("units error", a.id, e);
      return { ok: false, reason: "FAILED", message: e instanceof Error ? e.message : "공고문을 읽지 못했어요." };
    })
    .finally(() => inflight.delete(a.id));
  inflight.set(a.id, p);
  return p;
}
