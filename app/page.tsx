import Link from "next/link";
import { auth, enabledProviders, signIn, signOut } from "@/auth";

export default async function Home() {
  const session = await auth();

  async function start(formData: FormData) {
    "use server";
    const provider = String(formData.get("provider"));
    const [id, persona] = provider.split(":");
    await signIn(id, { redirectTo: persona === "new" ? "/signup/verify" : "/home", ...(persona ? { persona } : {}) });
  }

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  const social = [
    { id: "kakao", label: "카카오로 시작하기", style: { background: "#FEE500", color: "#191600" } },
    { id: "naver", label: "네이버로 시작하기", style: { background: "#03C75A", color: "#0B1F12" } },
    { id: "google", label: "Google로 시작하기", style: { background: "#fff", color: "#121417", border: "1px solid #C9CFD8" } },
  ] as const;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header className="topbar">
        <span className="logo">되는청약</span>
        <Link href="/announcements" style={{ fontSize: 15, textDecoration: "none" }}>가입 없이 공고 둘러보기</Link>
      </header>
      <main className="page w-1120" style={{ flex: 1, width: "100%", flexDirection: "row", flexWrap: "wrap", gap: 56, alignItems: "center", paddingTop: 72 }}>
        <section style={{ flex: "1 1 420px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 500, color: "var(--primary)" }}>서울 · 경기 LH · SH · GH 공공임대</div>
          <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.3 }}>3분이면<br />지원할 수 있는 집을<br />알려드려요</h1>
          <p className="lead" style={{ fontSize: 18, lineHeight: 1.7 }}>
            공공서류를 한 번에 불러와 자격을 판정하고,<br />지원할 수 있는 공고를 빠짐없이 찾아 일정까지 챙겨드려요.
          </p>
          <div className="chips">
            {["자격 자동 판정", "지원 가능한 공고 전부", "접수·발표 알림"].map((t) => (
              <span key={t} style={{ padding: "8px 14px", borderRadius: 999, background: "var(--primary-light)", color: "var(--primary)", fontSize: 14, fontWeight: 500 }}>{t}</span>
            ))}
          </div>
        </section>
        <section className="card" style={{ flex: "1 1 380px", maxWidth: 440, padding: 40, borderRadius: 20 }}>
          <h2 style={{ fontSize: 24, marginBottom: 8 }}>시작하기</h2>
          {session?.user ? (
            <>
              <p className="hint">{session.user.name ?? session.user.email} 님으로 로그인했어요.</p>
              <Link href="/home" className="btn btn-primary">내 홈으로 가기</Link>
              <form action={logout}><button className="btn btn-text" style={{ height: 40, padding: 0 }}>다른 계정으로 로그인</button></form>
            </>
          ) : (
            <form action={start} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {social.map((s) => {
                const on = enabledProviders[s.id];
                return (
                  <button key={s.id} name="provider" value={s.id} disabled={!on} title={on ? undefined : "로그인 키 설정이 필요해요"}
                    style={{ height: 56, border: "none", borderRadius: 12, fontSize: 17, fontWeight: 500, cursor: on ? "pointer" : "not-allowed", opacity: on ? 1 : 0.5, ...s.style }}>
                    {s.label}
                  </button>
                );
              })}
              {enabledProviders.demo && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                  <span className="small">심사용 테스트 계정</span>
                  <button name="provider" value="demo:new" className="btn btn-secondary btn-sm">새 계정으로 회원가입부터 해보기</button>
                  <button name="provider" value="demo:a" className="btn btn-secondary btn-sm">A · 미혼 청년 김하늘</button>
                  <button name="provider" value="demo:b" className="btn btn-secondary btn-sm">B · 맞벌이 신혼 박서준</button>
                  <button name="provider" value="demo:c" className="btn btn-secondary btn-sm">C · B의 배우자 이지은</button>
                </div>
              )}
            </form>
          )}
          <p className="hint" style={{ marginTop: 8 }}>아이디와 비밀번호는 따로 만들지 않아요.<br />가입하면 이용약관과 개인정보 처리방침을 확인하게 돼요.</p>
        </section>
      </main>
    </div>
  );
}
