"use client";

import { useEffect, useState } from "react";
import type { Judged } from "./eligibility";
import type { Profile } from "./types";

export type EligibilityResponse =
  | {
      ok: true;
      fetchedAt: string;
      warnings: string[];
      total: number;
      summary: { eligible: number; ok: number; check: number; groups: Record<string, number> };
      items: Judged[];
    }
  | { ok: false; reason?: "NO_KEY" | "FETCH_FAILED"; message: string };

/** 같은 프로필로 화면을 옮겨 다닐 때 다시 받지 않도록 10분 동안 기억해요. */
const memo = new Map<string, { at: number; data: EligibilityResponse }>();

export function useEligibility(profile: Profile, ready: boolean, all = false) {
  const key = JSON.stringify([profile.identity?.birth, profile.docs, profile.manual, profile.spouse?.status, all]);
  const cached = memo.get(key);
  const [data, setData] = useState<EligibilityResponse | null>(cached && Date.now() - cached.at < 600_000 ? cached.data : null);
  useEffect(() => {
    if (!ready) return;
    const hit = memo.get(key);
    if (hit && Date.now() - hit.at < 600_000) {
      setData(hit.data);
      return;
    }
    let alive = true;
    setData(null);
    fetch(`/api/eligibility${all ? "?all=1" : ""}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity: profile.identity, docs: profile.docs, manual: profile.manual, spouse: profile.spouse }),
    })
      .then((r) => r.json())
      .then((j: EligibilityResponse) => {
        if (j.ok) memo.set(key, { at: Date.now(), data: j });
        if (alive) setData(j);
      })
      .catch(() => alive && setData({ ok: false, message: "공고를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요." }));
    return () => {
      alive = false;
    };
  }, [key, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export function dataErrorText(d: Extract<EligibilityResponse, { ok: false }>) {
  if (d.reason === "NO_KEY") return "공고 데이터가 아직 연결되지 않았어요. 공공데이터포털 인증키를 설정하면 바로 불러와요.";
  return `공고를 불러오지 못했어요. ${d.message}`;
}
