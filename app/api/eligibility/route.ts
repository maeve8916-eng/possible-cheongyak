import { NextResponse } from "next/server";
import { getAnnouncements } from "@/lib/announcements";
import { judge, summarize } from "@/lib/eligibility";
import type { Profile } from "@/lib/types";

// 프로필은 판정에만 쓰고 서버에 저장하지 않아요.
export async function POST(req: Request) {
  let profile: Profile;
  try {
    profile = (await req.json()) as Profile;
  } catch {
    return NextResponse.json({ ok: false, message: "잘못된 요청이에요." }, { status: 400 });
  }
  const all = new URL(req.url).searchParams.get("all") === "1";
  const res = await getAnnouncements();
  if (!res.ok) return NextResponse.json(res, { status: 503 });

  const judged = res.items.map((a) => judge(a, { ...profile, docs: profile.docs ?? {}, manual: profile.manual ?? {} }));
  const list = all ? judged : judged.filter((j) => j.verdict !== "no");
  return NextResponse.json({
    ok: true,
    fetchedAt: res.fetchedAt,
    warnings: res.warnings,
    total: res.items.length,
    summary: summarize(judged),
    items: list,
  });
}
