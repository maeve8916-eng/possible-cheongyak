import Link from "next/link";
import { auth } from "@/auth";
import { Providers } from "@/components/Providers";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  return (
    <Providers session={session} userId={session?.user?.id || session?.user?.email || "guest"}>
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 32, flexWrap: "wrap" }}>
          <Link href="/" className="logo">되는청약</Link>
          <nav style={{ display: "flex", gap: 24, fontSize: 15 }}>
            <Link href="/announcements" style={{ color: "var(--ink)", fontWeight: 700, textDecoration: "none" }}>전체 공고</Link>
            <Link href="/chat" style={{ color: "var(--ink-2)", textDecoration: "none" }}>AI 대화</Link>
          </nav>
        </div>
        {session?.user ? (
          <span className="small" style={{ fontSize: 15 }}>{session.user.name ?? session.user.email}</span>
        ) : (
          <Link href="/" style={{ fontSize: 15 }}>가입하고 자격 판정 받기</Link>
        )}
      </header>
      {children}
    </Providers>
  );
}
