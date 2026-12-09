"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PersonaSwitch } from "./PersonaSwitch";
import type { PersonaId } from "@/lib/testPersona";

const TABS = [
  { href: "/home", label: "홈", icon: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/announcements", label: "공고 찾기", icon: "M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zm5.3-2.2L21 21" },
  { href: "/chat", label: "AI 상담", icon: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5" },
  { href: "/community", label: "커뮤니티", icon: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M12 20a6 6 0 0 1 10 0" },
  { href: "/schedule", label: "내 일정", icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" },
  { href: "/me", label: "내 정보", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0" },
];

export function AppNav({ userName, logout, persona, switchPersona }: {
  userName?: string;
  logout: () => Promise<void>;
  persona?: PersonaId;
  switchPersona?: (f: FormData) => Promise<void>;
}) {
  const path = usePathname();
  const on = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      <header className="topbar app-top">
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <Link href={userName ? "/home" : "/"} className="logo">되는청약</Link>
          <nav className="top-tabs" aria-label="주 메뉴">
            {TABS.map((t) => (
              <Link key={t.href} href={t.href} aria-current={on(t.href) ? "page" : undefined}>{t.label}</Link>
            ))}
          </nav>
        </div>
        {userName ? (
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            {persona && switchPersona ? (
              <PersonaSwitch current={persona} action={switchPersona} />
            ) : (
              <span className="small" style={{ fontSize: 14 }}>{userName} 님</span>
            )}
            <form action={logout}>
              <button className="btn-text" style={{ border: "none", cursor: "pointer", fontSize: 14, whiteSpace: "nowrap" }}>로그아웃</button>
            </form>
          </div>
        ) : (
          <Link href="/" style={{ fontSize: 15 }}>가입하고 자격 판정 받기</Link>
        )}
      </header>
      <nav className="bottom-tabs" aria-label="주 메뉴">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={on(t.href) ? "page" : undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
