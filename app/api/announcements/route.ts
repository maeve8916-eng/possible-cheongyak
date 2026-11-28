import { NextResponse } from "next/server";
import { getAnnouncements } from "@/lib/announcements";

/** 수집 상태 확인용: 정리된 공고 목록과 출처별 경고를 그대로 보여줘요. */
export async function GET() {
  const res = await getAnnouncements();
  return NextResponse.json(res, { status: res.ok ? 200 : 503 });
}
