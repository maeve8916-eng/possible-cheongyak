"use client";

import { useCallback } from "react";
import { useProfile } from "./profileStore";
import type { Announcement, Application, ApplicationStatus } from "./types";
import { todayStr } from "./dates";

export const STATUSES: ApplicationStatus[] = ["관심", "신청완료", "서류제출", "당첨", "미당첨"];

export function useApplications() {
  const { profile, update } = useProfile();
  const apps = profile.applications ?? {};

  const set = useCallback(
    (a: Announcement, status: ApplicationStatus | null, extra?: Pick<Application, "unit" | "custom">) =>
      update((p) => {
        const next = { ...(p.applications ?? {}) };
        if (!status) delete next[a.id];
        else
          next[a.id] = {
            ...(next[a.id] ?? {}),
            status,
            updatedAt: new Date().toISOString(),
            title: a.title,
            org: a.org,
            category: a.category,
            url: a.url,
            receiptStart: a.receiptStart,
            receiptEnd: a.receiptEnd,
            winnerDate: a.winnerDate,
            ...(extra?.unit ? { unit: extra.unit } : {}),
            ...(extra?.custom ? { custom: { ...(next[a.id]?.custom ?? {}), ...extra.custom } } : {}),
          };
        return { ...p, applications: next };
      }),
    [update],
  );

  const patch = useCallback(
    (id: string, fn: (x: Application) => Application) =>
      update((p) => {
        const cur = p.applications?.[id];
        if (!cur) return p;
        return { ...p, applications: { ...p.applications, [id]: fn(cur) } };
      }),
    [update],
  );

  return { apps, set, patch };
}

export type EventKind = "start" | "end" | "docs" | "win";
export type ScheduleEvent = { id: string; date: string; kind: EventKind; label: string; title: string; status: ApplicationStatus };
export const KIND_LABEL: Record<EventKind, string> = { start: "접수 시작", end: "접수 마감", docs: "서류 제출", win: "당첨자 발표" };

/** 신청 관리 목록 → 날짜별 일정 */
export function eventsOf(apps: Record<string, Application>): ScheduleEvent[] {
  const out: ScheduleEvent[] = [];
  for (const [id, a] of Object.entries(apps)) {
    const dates: [EventKind, string | undefined][] = [
      ["start", a.custom?.receiptStart ?? a.receiptStart],
      ["end", a.custom?.receiptEnd ?? a.receiptEnd],
      ["docs", a.custom?.docsDue],
      ["win", a.custom?.winnerDate ?? a.winnerDate],
    ];
    for (const [kind, date] of dates) {
      if (!date) continue;
      // 이미 신청한 공고는 접수 시작 알림이 필요 없어요
      if (kind === "start" && a.status !== "관심") continue;
      out.push({ id, date, kind, label: KIND_LABEL[kind], title: a.title, status: a.status });
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

export function upcoming(events: ScheduleEvent[]) {
  const t = todayStr();
  return events.filter((e) => e.date >= t);
}

/** 휴대폰·구글 캘린더로 가져갈 수 있는 .ics 파일 */
export function toIcs(events: ScheduleEvent[], origin: string) {
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const d = (s: string) => s.replaceAll("-", "");
  const next = (s: string) => {
    const x = new Date(s);
    x.setDate(x.getDate() + 1);
    return x.toISOString().slice(0, 10).replaceAll("-", "");
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//doeneun-cheongyak//KO", "CALSCALE:GREGORIAN", "X-WR-CALNAME:되는청약 내 일정"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${esc(e.id)}-${e.kind}@doeneun`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d(e.date)}`,
      `DTEND;VALUE=DATE:${next(e.date)}`,
      `SUMMARY:${esc(`[${e.label}] ${e.title}`)}`,
      `URL:${origin}/announcements/${encodeURIComponent(e.id)}`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(`내일 ${e.label}: ${e.title}`)}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
