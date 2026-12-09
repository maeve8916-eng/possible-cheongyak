import Anthropic from "@anthropic-ai/sdk";
import { auth } from "@/auth";
import { getAnnouncements } from "@/lib/announcements";
import { judge, unitTargets } from "@/lib/eligibility";
import { getUnits } from "@/lib/units";
import { SYSTEM_PROMPT, focusBlock, judgedLine, profileSummary } from "@/lib/aiContext";
import type { Profile } from "@/lib/types";

export const maxDuration = 300;

type Body = {
  messages: { role: "user" | "assistant"; content: string }[];
  profile?: Profile;
  focusId?: string;
  /** 호실 비교 표에서 체크한 호실 ("단지|주택형|공급대상") */
  unitKeys?: string[];
};

/** 공고문을 읽어도 되는 곳: 공공임대 기관과 마이홈 */
const ALLOWED = ["apply.lh.or.kr", "lh.or.kr", "i-sh.co.kr", "gh.or.kr", "myhome.go.kr"];

/**
 * AI 상담. 응답은 한 줄에 하나씩 JSON으로 흘려보내요.
 *   {"t":"text","v":"..."}  답변 글자
 *   {"t":"status","v":"..."} 공고문 읽는 중 같은 진행 상태
 *   {"t":"error","v":"..."}
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ ok: false, message: "로그인하면 AI 상담을 쓸 수 있어요." }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ ok: false, message: "AI 키(ANTHROPIC_API_KEY)가 아직 설정되지 않았어요." }, { status: 503 });
  }
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ ok: false, message: "잘못된 요청이에요." }, { status: 400 });
  }
  const history = (body.messages ?? []).filter((m) => m.content?.trim()).slice(-16);
  if (!history.length || history[history.length - 1].role !== "user") {
    return Response.json({ ok: false, message: "질문을 입력해 주세요." }, { status: 400 });
  }

  const profile: Profile = { ...(body.profile ?? {}), docs: body.profile?.docs ?? {}, manual: body.profile?.manual ?? {} };
  const hasProfile = Boolean(profile.completedAt);
  const res = await getAnnouncements();
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  let context = `오늘: ${today}\n\n사용자 프로필 (공공서류에서 확인)\n${profileSummary(profile)}\n`;
  if (res.ok) {
    const judged = res.items.map((a) => judge(a, profile));
    const open = judged.filter((j) => !(j.announcement.receiptEnd && j.announcement.receiptEnd < today));
    const list = hasProfile ? open.filter((j) => j.verdict !== "no") : open;
    const no = hasProfile ? open.filter((j) => j.verdict === "no").length : 0;
    context += `\n판정 결과: 2026-01-01 이후 서울·경기 공고 ${res.items.length}건 중 접수 마감 전 공고 ${open.length}건.${
      hasProfile ? ` 그중 지원 가능(자격충족·확인필요) ${list.length}건, 해당없음 ${no}건.` : ""
    }\n${list.map((j) => judgedLine(j, today)).join("\n")}\n`;
    const focus = body.focusId ? judged.find((j) => j.announcement.id === body.focusId) : undefined;
    if (focus) {
      context += `\n${focusBlock(focus)}\n`;
      // 공고문 PDF에서 뽑아 둔 호실 정보가 있으면 같이 줘요. 처음 읽는 중이면 기다리지 않아요.
      const u = await Promise.race([getUnits(focus.announcement), new Promise<null>((r) => setTimeout(() => r(null), 2500))]);
      if (u?.ok) {
        const won = (n: number | null) => (n == null ? "미상" : `${n.toLocaleString()}원`);
        const picked = new Set((body.unitKeys ?? []).slice(0, 8));
        const room = (x: { rooms: number | null; bathrooms: number | null }) =>
          x.rooms != null || x.bathrooms != null ? ` | 방 ${x.rooms ?? "?"}·화장실 ${x.bathrooms ?? "?"}` : "";
        context += `\n이 공고의 호실 (공고문 PDF "${u.pdfName}"에서 추출)\n${u.units
          .map((x) => {
            const mine = hasProfile && unitTargets(x.target).some((t) => focus.eligibleTargets.includes(t));
            const key = `${x.complex}|${x.houseType}|${x.target}`;
            return `- ${picked.has(key) ? "[체크함] " : ""}${x.complex} ${x.houseType}형 | ${x.target}${hasProfile ? (mine ? " (지원 가능)" : " (대상 아님)") : ""} | 위치 ${x.location ?? "공고문 확인"} | 전용 ${x.exclusiveArea ?? "?"}㎡${room(x)} | ${x.waitlistOnly ? "예비입주자만 모집" : `공급 ${x.supplyCount ?? "?"}세대`} · 예비 ${x.waitlistCount ?? "?"}명 | 보증금 ${won(x.deposit)} | 월임대료 ${won(x.monthlyRent)}${x.note ? ` | ${x.note}` : ""}`;
          })
          .join("\n")}\n일정(공고문): 접수 ${u.schedule.receiptStart ?? "?"}~${u.schedule.receiptEnd ?? "?"}, 서류 ${u.schedule.docsDue ?? "?"}, 발표 ${u.schedule.winnerDate ?? "?"}\n보증금 전환: ${u.conversion ?? "공고문 확인"}\n예비입주자 운영: ${u.waitlistInfo ?? "공고문 확인"}${u.competitionNote ? `\n당첨 관련: ${u.competitionNote}` : ""}\n자격 요건 원문:\n${u.eligibility.map((e) => `- ${e}`).join("\n")}\n호실·임대료를 물으면 이 표로 답하고, 지원 가능한 호실을 모두 나란히 비교해 주세요. 같은 공고 안에서는 한 호실만 신청할 수 있다는 점도 알려 주세요. 당첨 가능성을 물으면 공급 세대수·예비 인원·예비자만 뽑는지를 근거로 설명하고, 경쟁률은 접수 후에야 알 수 있다는 점을 밝혀 주세요.\n${
          picked.size ? `사용자가 비교 표에서 [체크함] 표시한 호실 ${picked.size}개를 보고 있어요. 질문이 "이 호실들", "체크한 호실"을 가리키면 이 호실들만 비교해서 답하세요.\n` : ""
        }`;
      }
    }
  } else {
    context += "\n(공고 데이터를 지금 불러오지 못했어요. 일반 기준으로만 답하세요.)\n";
  }

  const client = new Anthropic();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (t: string, v: string) => controller.enqueue(encoder.encode(JSON.stringify({ t, v }) + "\n"));
      // web_fetch는 대화에 나온 주소만 열 수 있어서, 판정 결과(공고 원문 주소 포함)를 첫 질문 앞에 붙여요.
      const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m, i) =>
        i === 0
          ? {
              role: "user",
              content: [
                { type: "text", text: `<참고자료>\n${context}\n</참고자료>`, cache_control: { type: "ephemeral" } },
                { type: "text", text: m.content },
              ],
            }
          : { role: m.role, content: m.content },
      );
      try {
        // 서버 도구(web_fetch)가 길어지면 pause_turn으로 멈췄다가 이어가요.
        for (let turn = 0; turn < 4; turn++) {
          const s = client.beta.messages.stream({
            model: "claude-opus-5-5",
            max_tokens: 8000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low" },
            system: SYSTEM_PROMPT,
            tools: [
              { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3, allowed_domains: ALLOWED },
              { type: "web_search_20260318", name: "web_search", max_uses: 4, user_location: { type: "approximate", country: "KR", timezone: "Asia/Seoul" } },
            ],
            messages,
          });
          for await (const ev of s) {
            if (ev.type === "content_block_start" && ev.content_block.type === "server_tool_use") {
              send("status", ev.content_block.name === "web_search" ? "단지 위치와 교통편을 찾아보고 있어요…" : "공고문 원문을 읽고 있어요…");
            } else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              send("text", ev.delta.text);
            }
          }
          const final = await s.finalMessage();
          if (final.stop_reason === "pause_turn") {
            messages.push({ role: "assistant", content: final.content });
            continue;
          }
          if (final.stop_reason === "refusal") send("text", "\n\n이 질문에는 답하기 어려워요. 청약 자격이나 공고에 대해 물어봐 주세요.");
          break;
        }
      } catch (e) {
        const msg =
          e instanceof Anthropic.RateLimitError
            ? "질문이 몰려서 잠시 쉬고 있어요. 조금 뒤 다시 물어봐 주세요."
            : e instanceof Anthropic.AuthenticationError
              ? "AI 키가 올바르지 않아요."
              : e instanceof Anthropic.APIError
                ? `AI 응답 오류 (${e.status})`
                : "AI 응답이 끊겼어요. 다시 시도해 주세요.";
        console.error("chat error", e);
        send("error", msg);
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
