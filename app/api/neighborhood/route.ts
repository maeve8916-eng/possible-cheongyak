import { auth } from "@/auth";
import { getNeighborhood } from "@/lib/neighborhood";

export const maxDuration = 300;

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ ok: false, message: "로그인하면 동네 정보를 볼 수 있어요." }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return Response.json({ ok: false, message: "단지명이나 주소를 입력해 주세요." }, { status: 400 });
  return Response.json(await getNeighborhood(q));
}
