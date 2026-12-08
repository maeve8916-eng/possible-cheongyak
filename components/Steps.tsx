"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STEPS = [
  { n: 1, label: "계정생성", path: "/" },
  { n: 2, label: "본인인증", path: "/signup/verify" },
  { n: 3, label: "서류 불러오기", path: "/signup/documents" },
  { n: 4, label: "확인", path: "/signup/confirm" },
  { n: 5, label: "결과", path: "/signup/result" },
];

export function Steps() {
  const path = usePathname();
  const current = [...STEPS].reverse().find((s) => s.path !== "/" && path.startsWith(s.path))?.n ?? 1;
  return (
    <header className="topbar">
      <Link href="/" className="logo">되는청약</Link>
      <ol className="steps" aria-label="가입 단계">
        {STEPS.map((s) => (
          <li key={s.n} className={s.n < current ? "done" : s.n === current ? "now" : ""} aria-current={s.n === current ? "step" : undefined}>
            {s.n} {s.label}
          </li>
        ))}
      </ol>
    </header>
  );
}
