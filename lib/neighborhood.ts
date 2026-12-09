import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { unstable_cache } from "next/cache";

/** 단지 주변 실거주 정보: Claude가 웹 검색으로 찾아 정리해요. 7일 캐시. */
export type Place = { name: string; detail: string };
export type Neighborhood = {
  ok: true;
  place: string;
  address: string | null;
  summary: string;
  groups: { title: string; items: Place[] }[];
  sources: { title: string; url: string }[];
  fetchedAt: string;
};
export type NeighborhoodError = { ok: false; message: string };

const PROMPT = (q: string) => `"${q}" (서울·경기 공공임대 단지 또는 주소) 주변의 실거주 생활 정보를 웹 검색으로 찾아 정리해 주세요.
아래 JSON 하나만 답하세요. 다른 글은 쓰지 마세요.
{"address": "단지 주소 또는 null", "summary": "동네 한 줄 요약", "groups": [{"title": "교통", "items": [{"name": "가좌역(경의중앙선)", "detail": "도보 약 5분"}]}]}
- groups 제목은 교통, 마트·생활, 학교·보육, 병원·약국, 공원·여가 순서로, 찾은 것만 넣어요. 그룹마다 2~4개.
- 거리·시간은 검색 결과나 지도 정보에 근거한 대략값만 쓰고, 모르면 detail에 "거리 확인 필요"라고 써요. 지어내지 마세요.`;

async function fetchNeighborhood(q: string): Promise<Neighborhood | NeighborhoodError> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, message: "AI 키가 설정되지 않았어요." };
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: PROMPT(q) }];
  const sources = new Map<string, string>();
  let text = "";
  for (let turn = 0; turn < 4; turn++) {
    const msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 6000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 5, user_location: { type: "approximate", country: "KR", timezone: "Asia/Seoul" } }],
      messages,
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);
    for (const b of msg.content) {
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
        for (const r of b.content) if (r.type === "web_search_result" && sources.size < 6) sources.set(r.url, r.title);
      }
      if (b.type === "text") text += b.text;
    }
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("주변 정보를 정리하지 못했어요.");
  const j = JSON.parse(m[0]) as { address: string | null; summary: string; groups: Neighborhood["groups"] };
  return {
    ok: true,
    place: q,
    address: j.address ?? null,
    summary: j.summary ?? "",
    groups: (j.groups ?? []).filter((g) => g.items?.length),
    sources: [...sources].map(([url, title]) => ({ url, title })),
    fetchedAt: new Date().toISOString(),
  };
}

const cached = unstable_cache(
  async (q: string) => {
    const r = await fetchNeighborhood(q);
    if (!r.ok) throw new Error(r.message);
    return r;
  },
  ["neighborhood-v1"],
  { revalidate: 60 * 60 * 24 * 7 },
);

export async function getNeighborhood(q: string): Promise<Neighborhood | NeighborhoodError> {
  try {
    return await cached(q.trim().slice(0, 80));
  } catch (e) {
    console.error("neighborhood", q, e);
    return { ok: false, message: e instanceof Error ? e.message : "주변 정보를 찾지 못했어요." };
  }
}
