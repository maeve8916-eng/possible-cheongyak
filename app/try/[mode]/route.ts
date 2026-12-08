import { NextResponse, type NextRequest } from "next/server";
import { enabledProviders, signIn } from "@/auth";

/**
 * 심사용 바로가기 링크. 링크 하나로 테스트 계정에 로그인해 원하는 화면으로 들어가요.
 *   /try/signup        새 계정으로 회원가입(본인인증 → 서류 → 확인 → 결과)부터 체험
 *   /try/home          가입을 마친 테스트 계정(A 청년)으로 홈부터 탐색  (?p=b 신혼, ?p=c 배우자)
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  if (!enabledProviders.demo) return NextResponse.redirect(new URL("/", req.url));
  if (mode === "signup") return signIn("demo", { persona: "new", redirectTo: "/signup/verify" });
  const p = req.nextUrl.searchParams.get("p");
  const persona = p && /^[abc]$/.test(p) ? p : "a";
  return signIn("demo", { persona, redirectTo: "/home" });
}
