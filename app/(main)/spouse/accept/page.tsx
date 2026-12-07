import { auth, enabledProviders, signIn } from "@/auth";
import { AcceptSpouse } from "./AcceptSpouse";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; from?: string }> }) {
  const { code = "", from = "" } = await searchParams;
  const session = await auth();
  const back = `/spouse/accept?code=${encodeURIComponent(code)}&from=${encodeURIComponent(from)}`;

  async function login(formData: FormData) {
    "use server";
    const [id, persona] = String(formData.get("provider")).split(":");
    await signIn(id, { redirectTo: back, ...(persona ? { persona } : {}) });
  }

  if (!session?.user) {
    return (
      <main className="page w-720" style={{ paddingTop: 64 }}>
        <h1 className="title">{from || "배우자"} 님이 배우자 연결을 요청했어요</h1>
        <p className="lead">가입하고 공공서류 공유를 승인하면, 두 분의 소득을 합산해 신혼부부 청약 자격을 정확히 판정해요. 무엇을 공유할지는 직접 골라요.</p>
        <form action={login} className="card" style={{ gap: 12 }}>
          {(["kakao", "naver", "google"] as const).filter((p) => enabledProviders[p]).map((p) => (
            <button key={p} name="provider" value={p} className="btn btn-secondary">{{ kakao: "카카오", naver: "네이버", google: "Google" }[p]}로 시작하기</button>
          ))}
          {enabledProviders.demo && <button name="provider" value="demo:c" className="btn btn-primary">테스트 계정 C · 이지은으로 시작하기</button>}
        </form>
      </main>
    );
  }
  return <AcceptSpouse code={code} from={from} />;
}
