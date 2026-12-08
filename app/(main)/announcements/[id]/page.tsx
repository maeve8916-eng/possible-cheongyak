"use client";

import { use } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { dataErrorText, useEligibility } from "@/lib/useEligibility";
import { criteriaFor } from "@/lib/eligibility";
import { useApplications, STATUSES } from "@/lib/applications";
import { annHref, dday, fmtFull, todayStr } from "@/lib/dates";
import { AiPanel } from "@/components/AiPanel";
import { UnitsPanel } from "@/components/UnitsPanel";

const VERDICT = { ok: "자격 충족", check: "확인필요", no: "해당 안 됨" } as const;

export default function AnnouncementDetail({ params }: { params: Promise<{ id: string }> }) {
  const raw = use(params).id;
  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {}
  const { profile, ready } = useProfile();
  const hasProfile = Boolean(profile.completedAt);
  const data = useEligibility(profile, ready, true);
  const { apps, set } = useApplications();

  if (!data) return <main className="page w-960"><p className="lead" aria-live="polite">공고를 불러오고 있어요…</p></main>;
  if (!data.ok) return <main className="page w-960"><section className="notice"><strong>공고를 불러오지 못했어요</strong><span>{dataErrorText(data)}</span></section></main>;

  const j = data.items.find((x) => x.announcement.id === id || x.announcement.history?.some((h) => h.id === id));
  if (!j) {
    return (
      <main className="page w-960">
        <h1 className="title">공고를 찾지 못했어요</h1>
        <p className="lead">마감 뒤 기관에서 내렸거나 정정공고로 바뀌었을 수 있어요.</p>
        <Link href="/announcements" className="btn btn-primary">공고 목록으로</Link>
      </main>
    );
  }
  const a = j.announcement;
  const dd = dday(a.receiptEnd);
  const app = apps[a.id];
  const t = todayStr();
  const steps = [
    { d: a.noticeDate, label: "모집 공고" },
    { d: a.receiptStart ?? app?.custom?.receiptStart, label: "청약 접수 시작" },
    { d: a.receiptEnd ?? app?.custom?.receiptEnd, label: "청약 접수 마감" },
    { d: app?.custom?.docsDue, label: "서류 제출 마감" },
    { d: a.winnerDate ?? app?.custom?.winnerDate, label: "당첨자 발표" },
  ].filter((s) => s.d) as { d: string; label: string }[];
  const nextIdx = steps.findIndex((s) => s.d >= t);
  const criteria = criteriaFor(a, profile.docs.resident?.members);
  const others = data.items
    .filter((x) => x.announcement.id !== a.id && x.verdict !== "no" && x.announcement.category === a.category && !dday(x.announcement.receiptEnd).closed)
    .slice(0, 4);

  return (
    <main className="page w-1040" style={{ paddingTop: 32, gap: 20 }}>
      <Link href="/announcements" style={{ fontSize: 14 }}>← 공고 목록</Link>
      <header style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="chips">
          <span className="pill blue">{a.org}</span>
          <span className="pill">{a.category}</span>
          <span className="pill">{a.region}{a.district ? ` ${a.district}` : ""}</span>
          {a.corrections ? <span className="pill">정정·추가모집 {a.corrections}건 반영</span> : null}
        </div>
        <h1 className="title" style={{ fontSize: 28 }}>{a.title}</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          {hasProfile && <span className={`badge ${j.verdict}`} style={{ fontSize: 15, padding: "6px 14px" }}>{VERDICT[j.verdict]} · {j.matchedTarget} 공급</span>}
          <strong style={{ color: dd.closed ? "var(--muted)" : dd.n <= 7 ? "var(--warn-2)" : "var(--ink-2)" }}>{dd.text}</strong>
          <span className="small">{a.typeRaw}</span>
        </div>
      </header>

      <UnitsPanel judged={j} />

      <div className="row" style={{ alignItems: "stretch" }}>
        <div style={{ flex: "3 1 520px", display: "flex", flexDirection: "column", gap: 20 }}>
          {hasProfile ? (
            <section className="card">
              <h2>내 조건으로 본 자격</h2>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {j.reasons.map((r) => (
                  <div key={r.item} className="list-row" style={{ gridTemplateColumns: "88px minmax(0,1fr) auto" }}>
                    <span style={{ color: "var(--ink-3)", fontSize: 15 }}>{r.item}</span>
                    <span style={{ fontSize: 15 }}>{r.text}</span>
                    <span className={`badge ${r.verdict}`}>{r.verdict === "ok" ? "충족" : r.verdict === "check" ? "확인" : "미충족"}</span>
                  </div>
                ))}
              </div>
              {j.reasons.some((r) => r.text.includes("배우자 연결")) && (
                <Link href="/me#spouse" className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }}>배우자 연결하고 부부 합산으로 판정받기</Link>
              )}
            </section>
          ) : (
            <section className="notice">
              <strong>가입하면 내 조건으로 바로 판정해 드려요</strong>
              <Link href="/">카카오·네이버·구글로 3분 만에 시작하기</Link>
            </section>
          )}

          <AiPanel announcementId={a.id} title={a.title} url={a.url} />

          <section className="card">
            <h2>공급대상별 기본 자격 기준</h2>
            <p className="hint">2026년 {a.org} {a.category} 공고문에 반복해서 나오는 기준이에요(소득은 도시근로자 가구원수별 월평균소득 대비). 공고마다 예외가 있어 최종 기준은 공고문 원문이에요.</p>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead>
                  <tr style={{ textAlign: "left", color: "var(--ink-3)", whiteSpace: "nowrap" }}>
                    <th style={{ padding: "8px 6px" }}>공급대상</th><th>소득 기준</th><th>맞벌이</th><th>나이·조건</th><th>자산</th>
                  </tr>
                </thead>
                <tbody>
                  {criteria.map((c) => (
                    <tr key={c.target} style={{ borderTop: "1px solid var(--divider)", background: c.target === j.matchedTarget && hasProfile ? "var(--primary-faint)" : undefined }}>
                      <td style={{ padding: "10px 6px", fontWeight: 700, whiteSpace: "nowrap" }}>{c.target}</td>
                      <td>{c.income}% 이하</td>
                      <td>{c.dualIncome ? `${c.dualIncome}% 이하` : "-"}</td>
                      <td>{[c.age, c.note].filter(Boolean).join(" · ") || "무주택세대구성원"}</td>
                      <td>{c.asset ? "총자산·자동차 기준 있음" : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {a.url && <a href={a.url} target="_blank" rel="noreferrer" style={{ fontSize: 15 }}>공고문 원문에서 자격조건 전체 보기 ↗</a>}
          </section>

          {a.history?.length ? (
            <section className="card">
              <h2>정정·추가모집 이력</h2>
              <p className="hint">같은 단지의 이전 공고를 묶어서 가장 최신 공고 기준으로 보여드려요.</p>
              {a.history.map((h) => (
                <div key={h.id} className="list-row">
                  <span style={{ fontSize: 14 }}>{h.title}</span>
                  <span className="small">{fmtFull(h.noticeDate)}</span>
                </div>
              ))}
            </section>
          ) : null}
        </div>

        <aside style={{ flex: "2 1 300px", display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="card">
            <h2>일정</h2>
            {steps.length ? (
              <ol className="timeline">
                {steps.map((s, i) => (
                  <li key={s.label} className={i === nextIdx ? "now" : s.d < t ? "past" : ""}>
                    <span className="d">{fmtFull(s.d)}</span><span className="b" /><span>{s.label}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            {(!a.receiptStart || !a.winnerDate) && (
              <p className="hint">{a.org === "LH" ? "접수 시작일·발표일" : "접수기간·발표일"}은 공고문(PDF)에만 있어요. 일정에 담으면 공고문을 보고 직접 넣을 수 있어요.</p>
            )}
          </section>

          <section className="card">
            <h2>내 신청 관리</h2>
            {hasProfile ? (
              <>
                <div className="chips" role="group" aria-label="신청 상태">
                  {STATUSES.map((s) => (
                    <button key={s} type="button" className="chip" style={{ height: 40 }} aria-pressed={app?.status === s} onClick={() => set(a, app?.status === s ? null : s)}>{s}</button>
                  ))}
                </div>
                {app?.unit && (
                  <p style={{ margin: 0, fontSize: 15 }}>
                    고른 호실: <strong>{app.unit.complex} {app.unit.houseType}</strong> ({app.unit.target}
                    {app.unit.monthlyRent != null ? ` · 월 ${Math.round(app.unit.monthlyRent / 1000) / 10}만 원` : ""})
                  </p>
                )}
                <p className="hint">{app ? "내 일정에 담겼어요. 마감·발표 하루 전에 알려드려요." : "관심이나 신청완료를 누르면 내 일정에 담겨요."}</p>
                {app && <Link href="/schedule" style={{ fontSize: 15 }}>내 일정 보기</Link>}
              </>
            ) : (
              <p className="hint">가입하면 신청 상태와 일정을 관리할 수 있어요.</p>
            )}
            {a.url && !dd.closed && (
              <a href={a.url} target="_blank" rel="noreferrer" className="btn btn-primary" onClick={() => hasProfile && !app && set(a, "관심")}>
                {a.org === "LH" ? "LH청약플러스에서 신청하기" : a.org === "SH" ? "SH 인터넷청약에서 신청하기" : "GH 청약센터에서 신청하기"}
              </a>
            )}
          </section>

          {others.length > 0 && (
            <section className="card">
              <h2>같이 지원할 수 있는 {a.category}</h2>
              {others.map((o) => (
                <Link key={o.announcement.id} href={annHref(o.announcement.id)} className="list-row">
                  <span className="t" style={{ fontSize: 14 }}>{o.announcement.title}</span>
                  <span className="small">{dday(o.announcement.receiptEnd).text}</span>
                </Link>
              ))}
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
