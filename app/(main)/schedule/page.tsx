"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { STATUSES, eventsOf, toIcs, upcoming, useApplications, type ScheduleEvent } from "@/lib/applications";
import { annHref, daysUntil, fmtFull, todayStr } from "@/lib/dates";
import type { Application, ApplicationStatus } from "@/lib/types";

const STATUS_COLOR: Record<ApplicationStatus, string> = {
  관심: "",
  신청완료: "blue",
  서류제출: "blue",
  당첨: "ok",
  미당첨: "",
};

export default function SchedulePage() {
  const { ready, userId } = useProfile();
  const { apps, patch } = useApplications();
  const [tab, setTab] = useState<"list" | "cal">("list");
  const [editing, setEditing] = useState<string | null>(null);
  const t = todayStr();
  const events = useMemo(() => eventsOf(apps), [apps]);
  const next = upcoming(events);
  const entries = Object.entries(apps).sort(([, a], [, b]) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status));

  function download() {
    const ics = toIcs(next, window.location.origin);
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "doeneun-schedule.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!ready) return null;
  if (userId === "guest") {
    return (
      <main className="page w-720" style={{ paddingTop: 72 }}>
        <h1 className="title">로그인하면 신청·발표 일정을 챙겨드려요</h1>
        <Link href="/" className="btn btn-primary">시작하기</Link>
      </main>
    );
  }

  return (
    <main className="page w-1040" style={{ paddingTop: 32, gap: 20 }}>
      <div className="section-head" style={{ flexWrap: "wrap" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <h1 className="title" style={{ fontSize: 28 }}>내 신청 · 일정</h1>
          <span className="lead" style={{ fontSize: 15 }}>접수 마감, 서류 제출, 당첨자 발표를 한곳에서 챙겨요.</span>
        </div>
        <div className="chips" role="tablist">
          <button type="button" role="tab" className="chip" aria-pressed={tab === "list"} aria-selected={tab === "list"} onClick={() => setTab("list")}>목록</button>
          <button type="button" role="tab" className="chip" aria-pressed={tab === "cal"} aria-selected={tab === "cal"} onClick={() => setTab("cal")}>달력</button>
        </div>
      </div>

      {entries.length === 0 ? (
        <section className="card">
          <h2>아직 담은 공고가 없어요</h2>
          <p className="hint">공고 목록이나 상세에서 "일정에 담기"·"신청완료"를 누르면 여기에 모여요.</p>
          <Link href="/announcements?mine=1" className="btn btn-primary">지원 가능한 공고 보기</Link>
        </section>
      ) : tab === "cal" ? (
        <Calendar events={events} />
      ) : (
        <div className="row" style={{ alignItems: "stretch" }}>
          <section className="card" style={{ flex: "3 1 520px", gap: 4 }}>
            <h2>담은 공고 {entries.length}건</h2>
            {entries.map(([id, a]) => (
              <AppRow key={id} id={id} a={a} editing={editing === id} onEdit={() => setEditing(editing === id ? null : id)} patch={patch} />
            ))}
          </section>
          <aside style={{ flex: "2 1 300px", display: "flex", flexDirection: "column", gap: 20 }}>
            <section className="card">
              <h2>다가오는 일정</h2>
              {next.length === 0 ? (
                <p className="hint">남은 일정이 없어요. 날짜가 없는 공고는 공고문을 보고 직접 넣어 주세요.</p>
              ) : (
                <ol className="timeline">
                  {next.map((e) => (
                    <li key={`${e.id}-${e.kind}`} className={e.date === t ? "now" : ""}>
                      <span className="d">{fmtFull(e.date).slice(5)} · {e.date === t ? "오늘" : `D-${daysUntil(e.date)}`}</span>
                      <span className="b" />
                      <Link href={annHref(e.id)} style={{ color: "var(--ink)", textDecoration: "none", fontSize: 14 }}><strong>{e.label}</strong> · {e.title}</Link>
                    </li>
                  ))}
                </ol>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={download} disabled={!next.length}>휴대폰 캘린더에 추가 (.ics)</button>
              <p className="small" style={{ margin: 0 }}>캘린더에 넣으면 일정 하루 전에 알림이 와요. 구글·애플·삼성 캘린더 모두 돼요.</p>
            </section>
          </aside>
        </div>
      )}
    </main>
  );
}

function AppRow({ id, a, editing, onEdit, patch }: { id: string; a: Application; editing: boolean; onEdit: () => void; patch: (id: string, fn: (x: Application) => Application) => void }) {
  const end = a.custom?.receiptEnd ?? a.receiptEnd;
  const win = a.custom?.winnerDate ?? a.winnerDate;
  const t = todayStr();
  const setCustom = (k: keyof NonNullable<Application["custom"]>, v: string) =>
    patch(id, (x) => ({ ...x, custom: { ...(x.custom ?? {}), [k]: v || undefined } }));
  return (
    <div style={{ borderBottom: "1px solid var(--divider)", padding: "14px 0", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <span className="small">{a.org} · {a.category}</span>
          <Link href={annHref(id)} style={{ fontWeight: 700, color: "var(--ink)" }}>{a.title}</Link>
          {a.unit ? (
            <span style={{ fontSize: 14 }}>호실: <strong>{a.unit.complex} {a.unit.houseType}</strong> · {a.unit.target}{a.unit.exclusiveArea ? ` · ${a.unit.exclusiveArea}㎡` : ""}{a.unit.monthlyRent != null ? ` · 월 ${Math.round(a.unit.monthlyRent / 1000) / 10}만 원` : ""}</span>
          ) : a.org === "LH" ? (
            <Link href={`${annHref(id)}#units`} style={{ fontSize: 13 }}>호실 비교하고 고르기</Link>
          ) : null}
          <span className="small">
            {end ? `접수 마감 ${fmtFull(end)}${end >= t ? ` (D-${daysUntil(end)})` : ""}` : "접수 마감일 미입력"} · {win ? `발표 ${fmtFull(win)}` : "발표일 미입력"}
          </span>
        </div>
        <select className="input" style={{ height: 40, fontSize: 14, padding: "0 8px" }} value={a.status} aria-label="신청 상태"
          onChange={(e) => patch(id, (x) => ({ ...x, status: e.target.value as ApplicationStatus, updatedAt: new Date().toISOString() }))}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span className={`badge ${STATUS_COLOR[a.status] === "ok" ? "ok" : ""}`} style={STATUS_COLOR[a.status] === "blue" ? { background: "var(--primary-light)", color: "var(--primary)" } : undefined}>{a.status}</span>
        {a.status === "관심" && a.url && <a href={a.url} target="_blank" rel="noreferrer" style={{ fontSize: 14 }}>신청하러 가기 ↗</a>}
        <button type="button" className="btn-text" style={{ border: "none", cursor: "pointer", fontSize: 14 }} onClick={onEdit}>{editing ? "닫기" : "일정 직접 넣기"}</button>
      </div>
      {editing && (
        <div className="grid2">
          {([
            ["receiptStart", "접수 시작", a.receiptStart],
            ["receiptEnd", "접수 마감", a.receiptEnd],
            ["docsDue", "서류 제출 마감", undefined],
            ["winnerDate", "당첨자 발표", a.winnerDate],
          ] as const).map(([k, label, base]) => (
            <label key={k} className="field" style={{ fontSize: 14 }}>
              {label}
              <input type="date" className="input" style={{ height: 44 }} value={a.custom?.[k] ?? base ?? ""} onChange={(e) => setCustom(k, e.target.value)} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Calendar({ events }: { events: ScheduleEvent[] }) {
  const today = todayStr();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const startPad = first.getDay();
  const days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: days }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  const byDate = new Map<string, ScheduleEvent[]>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const move = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setYm(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const monthEvents = events.filter((e) => e.date.startsWith(ym));
  return (
    <section className="card">
      <div className="section-head">
        <button type="button" className="chip" onClick={() => move(-1)} aria-label="이전 달">‹</button>
        <h2>{y}년 {m}월</h2>
        <button type="button" className="chip" onClick={() => move(1)} aria-label="다음 달">›</button>
      </div>
      <div className="cal">
        {["일", "월", "화", "수", "목", "금", "토"].map((d) => <div key={d} className="h">{d}</div>)}
        {cells.map((c, i) => (
          <div key={i} className={`c ${c ? "" : "out"} ${c === today ? "today" : ""}`}>
            {c && <span style={{ fontWeight: 500 }}>{Number(c.slice(8))}</span>}
            {c && byDate.get(c)?.map((e) => (
              <Link key={`${e.id}-${e.kind}`} href={annHref(e.id)} className={`ev ${e.kind}`} title={`${e.label} · ${e.title}`} style={{ textDecoration: "none" }}>{e.label} {e.title}</Link>
            ))}
          </div>
        ))}
      </div>
      <div className="chips" style={{ fontSize: 12 }}>
        <span className="ev start" style={{ padding: "2px 8px", borderRadius: 6 }}>접수 시작</span>
        <span className="ev end" style={{ padding: "2px 8px", borderRadius: 6 }}>접수 마감</span>
        <span className="ev docs" style={{ padding: "2px 8px", borderRadius: 6 }}>서류 제출</span>
        <span className="ev win" style={{ padding: "2px 8px", borderRadius: 6 }}>당첨자 발표</span>
      </div>
      {monthEvents.length > 0 && (
        <ol className="timeline">
          {monthEvents.map((e) => (
            <li key={`${e.id}-${e.kind}`} className={e.date < today ? "past" : ""}>
              <span className="d">{fmtFull(e.date).slice(5)}</span><span className="b" />
              <Link href={annHref(e.id)} style={{ color: "inherit", textDecoration: "none", fontSize: 14 }}><strong>{e.label}</strong> · {e.title}</Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
