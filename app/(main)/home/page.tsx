"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { dataErrorText, useEligibility } from "@/lib/useEligibility";
import { ageOn, householdIncome } from "@/lib/eligibility";
import { eventsOf, upcoming, useApplications } from "@/lib/applications";
import { annHref, daysUntil, dday, fmtFull, todayStr } from "@/lib/dates";

export default function HomePage() {
  const { profile, ready, userId } = useProfile();
  const done = Boolean(profile.completedAt);
  const data = useEligibility(profile, ready && done);
  const { apps } = useApplications();
  const d = profile.docs;
  const t = todayStr();

  const view = useMemo(() => {
    if (!data?.ok) return null;
    const open = data.items.filter((j) => !dday(j.announcement.receiptEnd).closed);
    const soon = open
      .filter((j) => j.announcement.receiptEnd && daysUntil(j.announcement.receiptEnd) <= 14)
      .sort((a, b) => (a.announcement.receiptEnd ?? "").localeCompare(b.announcement.receiptEnd ?? ""));
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const fresh = open.filter((j) => (j.announcement.noticeDate ?? "") >= weekAgo);
    return { open, soon, fresh };
  }, [data]);

  const events = upcoming(eventsOf(apps)).slice(0, 4);
  const appCount = Object.keys(apps).length;
  const applied = Object.values(apps).filter((a) => a.status !== "관심").length;

  if (!ready) return null;
  if (userId === "guest") {
    return (
      <main className="page w-720" style={{ paddingTop: 72 }}>
        <h1 className="title">로그인하고 내 청약 현황을 받아보세요</h1>
        <Link href="/" className="btn btn-primary">시작하기</Link>
      </main>
    );
  }
  if (!done) {
    return (
      <main className="page w-720" style={{ paddingTop: 72 }}>
        <h1 className="title">{profile.identity?.name ? `${profile.identity.name} 님, ` : ""}자격 정보만 채우면 바로 판정해 드려요</h1>
        <p className="lead">본인인증 → 공공서류 불러오기 → 확인, 3분이면 끝나요. 서류는 한 번에 자동으로 불러와요.</p>
        <Link href={profile.identity ? "/signup/documents" : "/signup/verify"} className="btn btn-primary">{profile.identity ? "서류 불러오기 이어서 하기" : "가입 이어서 하기"}</Link>
        <Link href="/announcements" className="btn btn-secondary">먼저 공고 둘러보기</Link>
      </main>
    );
  }

  const hh = householdIncome(profile);
  const tags = [
    d.marriage && ({ single: "미혼", married: "신혼부부", engaged: "예비 신혼" } as const)[d.marriage.marital],
    profile.identity && `만 ${ageOn(profile.identity.birth)}세`,
    d.resident && `${d.resident.region} · ${d.resident.members}인 가구`,
    d.localTax?.homeless && "무주택",
    hh.pct != null && `${hh.spousePct != null ? "부부 합산 " : ""}소득 ${hh.pct}%`,
  ].filter(Boolean);

  return (
    <main className="page w-1120" style={{ paddingTop: 36, gap: 24 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 15, color: "var(--primary)", fontWeight: 500 }}>{tags.join(" · ")}</span>
        <h1 className="title" style={{ fontSize: 30 }}>
          {profile.identity?.name} 님,{" "}
          {data?.ok ? (
            <>지금 지원할 수 있는 공고가 <span style={{ color: "var(--primary)" }}>{view?.open.length}건</span> 있어요</>
          ) : data ? "공고를 아직 불러오지 못했어요" : "공고를 확인하고 있어요…"}
        </h1>
        {data && !data.ok && <p className="lead">{dataErrorText(data)}</p>}
      </section>

      {hh.missingSpouse && (
        <section className="notice">
          <strong>배우자를 연결하면 부부 합산 소득으로 정확히 판정해요</strong>
          <span style={{ fontSize: 15, color: "var(--ink-2)" }}>지금은 본인 소득만 반영돼서 신혼부부 공고가 확인필요로 보여요. 배우자가 가입해 서류 공유를 승인하면 자동으로 다시 판정해요.</span>
          <Link href="/me#spouse" className="btn btn-primary btn-sm" style={{ alignSelf: "flex-start", marginTop: 6 }}>배우자 연결하기</Link>
        </section>
      )}

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <Link href="/announcements?mine=1" className="stat" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="small" style={{ fontSize: 14 }}>지원 가능 (접수 중·예정)</span>
          <span className="n">{view ? `${view.open.length}건` : "–"}</span>
        </Link>
        <Link href="/announcements?mine=1" className="stat" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="small" style={{ fontSize: 14 }}>2주 안에 마감</span>
          <span className="n" style={{ color: view?.soon.length ? "var(--warn-2)" : undefined }}>{view ? `${view.soon.length}건` : "–"}</span>
        </Link>
        <Link href="/schedule" className="stat" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="small" style={{ fontSize: 14 }}>내 신청 · 관심</span>
          <span className="n">{applied}건 · {appCount - applied}건</span>
        </Link>
        <div className="stat">
          <span className="small" style={{ fontSize: 14 }}>이번 주 새 공고</span>
          <span className="n">{view ? `${view.fresh.length}건` : "–"}</span>
        </div>
      </section>

      <div className="row" style={{ alignItems: "stretch" }}>
        <section className="card" style={{ flex: "3 1 520px" }}>
          <div className="section-head">
            <h2>마감이 가까운 지원 가능 공고</h2>
            <Link href="/announcements?mine=1">전체 {view?.open.length ?? ""}건 보기</Link>
          </div>
          {!view && <p className="hint">불러오는 중…</p>}
          {view && view.soon.length === 0 && <p className="hint">2주 안에 마감하는 공고는 없어요. 전체 목록에서 접수 예정 공고를 볼 수 있어요.</p>}
          <div>
            {view?.soon.slice(0, 6).map((j) => {
              const a = j.announcement;
              const dd = dday(a.receiptEnd);
              return (
                <Link key={a.id} href={annHref(a.id)} className="list-row">
                  <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                    <span className="small">{a.org} · {a.category} · {a.region}{a.district ? ` ${a.district}` : ""}</span>
                    <span className="t">{a.title}</span>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    <span className={`badge ${j.verdict}`}>{j.verdict === "ok" ? "자격 충족" : "확인필요"}</span>
                    <strong style={{ fontSize: 14, color: dd.n <= 7 ? "var(--warn-2)" : "var(--ink-2)" }}>{dd.text}</strong>
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="hint">될 수 있는 공고는 모두 지원하는 게 당첨 확률을 높이는 가장 확실한 방법이에요.</p>
        </section>

        <aside style={{ flex: "2 1 320px", display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="card" style={{ borderColor: "#d9d2ff", background: "linear-gradient(180deg,#fbfaff,#fff)" }}>
            <span className="ai-badge" style={{ alignSelf: "flex-start" }}>✦ AI 상담</span>
            <h2>내 조건으로 물어보세요</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(d.marriage?.marital === "married"
                ? ["맞벌이 신혼부부로 넣을 수 있는 공고 다 알려줘", "부부 합산 소득이면 어떤 유형이 유리해?"]
                : ["지금 넣을 수 있는 공고 마감 순서로 알려줘", "확인필요 공고는 뭘 확인해야 해?"]
              ).map((q) => (
                <Link key={q} href={`/chat?q=${encodeURIComponent(q)}`} className="chip" style={{ display: "flex", alignItems: "center", textDecoration: "none" }}>{q}</Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="section-head">
              <h2>다가오는 일정</h2>
              <Link href="/schedule">내 일정</Link>
            </div>
            {events.length === 0 ? (
              <p className="hint">공고에서 "일정에 담기"를 누르면 접수 마감·발표일을 챙겨드려요.</p>
            ) : (
              <ol className="timeline">
                {events.map((e) => (
                  <li key={`${e.id}-${e.kind}`} className={e.date === t ? "now" : ""}>
                    <span className="d">{fmtFull(e.date).slice(5)} {e.date === t ? "오늘" : `D-${daysUntil(e.date)}`}</span>
                    <span className="b" />
                    <Link href={annHref(e.id)} style={{ color: "var(--ink)", textDecoration: "none", fontSize: 14 }}><strong>{e.label}</strong> · {e.title}</Link>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
