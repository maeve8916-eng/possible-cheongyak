"use client";

import { useState } from "react";
import Link from "next/link";
import type { ScheduleEvent } from "@/lib/applications";
import { annHref, todayStr } from "@/lib/dates";

export type DeadlineMark = { id: string; date: string; title: string };

/** 홈 요약 달력: 내 일정(색 점) + 지원 가능 공고 마감(회색 점). 날짜를 누르면 그날 일정을 보여줘요. */
export function MiniCalendar({ events, deadlines }: { events: ScheduleEvent[]; deadlines: DeadlineMark[] }) {
  const today = todayStr();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [sel, setSel] = useState(today);
  const [y, m] = ym.split("-").map(Number);
  const startPad = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: days }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  const mine = new Map<string, ScheduleEvent[]>();
  for (const e of events) mine.set(e.date, [...(mine.get(e.date) ?? []), e]);
  const dl = new Map<string, DeadlineMark[]>();
  for (const d of deadlines) dl.set(d.date, [...(dl.get(d.date) ?? []), d]);
  const move = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setYm(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const selMine = mine.get(sel) ?? [];
  const selDl = (dl.get(sel) ?? []).filter((d) => !selMine.some((e) => e.id === d.id));
  const [, sm, sd] = sel.split("-").map(Number);

  return (
    <div className="mini-cal">
      <div className="section-head">
        <button type="button" className="chip" style={{ height: 32, minWidth: 32, padding: 0 }} onClick={() => move(-1)} aria-label="이전 달">‹</button>
        <strong style={{ fontSize: 15 }}>{y}년 {m}월</strong>
        <button type="button" className="chip" style={{ height: 32, minWidth: 32, padding: 0 }} onClick={() => move(1)} aria-label="다음 달">›</button>
      </div>
      <div className="mc-grid">
        {["일", "월", "화", "수", "목", "금", "토"].map((d) => <span key={d} className="h">{d}</span>)}
        {cells.map((c, i) =>
          c ? (
            <button key={i} type="button" className={`d ${c === today ? "today" : ""} ${c === sel ? "sel" : ""}`} onClick={() => setSel(c)} aria-label={`${Number(c.slice(5, 7))}월 ${Number(c.slice(8))}일`}>
              {Number(c.slice(8))}
              <span className="dots">
                {(mine.get(c) ?? []).slice(0, 3).map((e) => <i key={`${e.id}-${e.kind}`} className={`dot ${e.kind}`} />)}
                {!mine.get(c) && dl.get(c) && <i className="dot faint" />}
              </span>
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
      <div className="mc-legend small">
        <span><i className="dot end" /> 내 접수 마감</span><span><i className="dot docs" /> 서류</span><span><i className="dot win" /> 발표</span><span><i className="dot faint" /> 지원 가능 공고 마감</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <strong style={{ fontSize: 14 }}>{sm}월 {sd}일{sel === today ? " · 오늘" : ""}</strong>
        {selMine.length === 0 && selDl.length === 0 && <span className="small">일정이 없어요.</span>}
        {selMine.map((e) => (
          <Link key={`${e.id}-${e.kind}`} href={annHref(e.id)} className="mc-item"><i className={`dot ${e.kind}`} /><span><strong>{e.label}</strong> · {e.title}</span></Link>
        ))}
        {selDl.slice(0, 4).map((d) => (
          <Link key={d.id} href={annHref(d.id)} className="mc-item"><i className="dot faint" /><span>접수 마감 · {d.title}</span></Link>
        ))}
        {selDl.length > 4 && <span className="small">외 {selDl.length - 4}건</span>}
      </div>
    </div>
  );
}
