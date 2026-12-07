import { auth } from "@/auth";
import { getAnnouncements } from "@/lib/announcements";
import { getUnits } from "@/lib/units";

// 공고문 PDF를 처음 읽을 때는 1분 넘게 걸릴 수 있어요.
export const maxDuration = 300;

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ ok: false, reason: "LOGIN", message: "로그인하면 호실 정보를 볼 수 있어요." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const res = await getAnnouncements();
  if (!res.ok) return Response.json({ ok: false, reason: "FAILED", message: res.message }, { status: 503 });
  const a = res.items.find((x) => x.id === id);
  if (!a) return Response.json({ ok: false, reason: "FAILED", message: "공고를 찾지 못했어요." }, { status: 404 });
  return Response.json(await getUnits(a));
}
