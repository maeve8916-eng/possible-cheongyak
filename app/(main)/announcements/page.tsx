"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useProfile } from "@/lib/profileStore";
import { dataErrorText, useEligibility } from "@/lib/useEligibility";
import type { Judged } from "@/lib/eligibility";
import { annHref, dday } from "@/lib/dates";
import { useApplications } from "@/lib/applications";

const FILTERS = [
  { id: "all", label: "전체", test: () => true },
  { id: "happy", label: "행복주택", test: (j: Judged) => j.announcement.category === "행복주택" },
  { id: "national", label: "국민·통합공공·영구임대", test: (j: Judged) => ["국민임대", "통합공공임대", "영구임대"].includes(j.announcement.category) },
  { id: "buy", label: "매입임대·장기전세", test: (j: Judged) => ["매입임대", "장기전세"].includes(j.announcement.category) },
  { id: "program", label: "전세임대", test: (j: Judged) => j.announcement.category === "전세임대" },
  { id: "etc", label: "그 밖의 임대", test: (j: Judged) => ["공공임대(분양전환)", "공공지원민간임대", "청년안심주택", "기타"].includes(j.announcement.category) },
];

const VERDICTS = [
  { id: "all", label: "전체" },
  { id: "can", label: "자격 충족 + 확인필요" },
  { id: "ok", label: "자격 충족" },
  { id: "check", label: "확인필요" },
] as const;
type VerdictFilter = (typeof VERDICTS)[number]["id"];

function List() {
  const params = useSearchParams();
  const mine = params.get("mine") === "1";
  const { profile, ready } = useProfile();
  const hasProfile = Boolean(profile.completedAt);
  const data = useEligibility(profile, ready, !(mine && hasProfile));
  const [filter, setFilter] = useState("all");
  const [verdict, setVerdict] = useState<VerdictFilter>(params.get("v") === "ok" ? "ok" : params.get("v") === "can" ? "can" : "all");
  const [showClosed, setShowClosed] = useState(false);
  const [sort, setSort] = useState<"deadline" | "recent">("deadline");
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<"all" | "서울" | "경기">("all");
  const { apps, set } = useApplications();

  const items = useMemo(() => {
    if (!data?.ok) return [];
    const f = FILTERS.find((x) => x.id === filter)!;
    return data.items
      .filter((j) => f.test(j))
      .filter((j) => !hasProfile || verdict === "all" || (verdict === "can" ? j.verdict !== "no" : j.verdict === verdict))
      .filter((j) => region === "all" || j.announcement.region === region)
      .filter((j) => !q.trim() || `${j.announcement.title} ${j.announcement.district ?? ""} ${j.announcement.org}`.includes(q.trim()))
      .filter((j) => showClosed || !dday(j.announcement.receiptEnd).closed)
      .sort((a, b) =>
        sort === "deadline"
          ? dday(a.announcement.receiptEnd).n - dday(b.announcement.receiptEnd).n
          : (b.announcement.noticeDate ?? "").localeCompare(a.announcement.noticeDate ?? ""),
      );
  }, [data, filter, verdict, hasProfile, showClosed, sort, region, q]);

  return (
    <main className="page w-1120" style={{ paddingTop: 40, gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h1 className="title" style={{ fontSize: 30 }}>
          {mine && hasProfile ? "지원할 수 있는 공고" : "서울·경기 공공임대 공고"}{" "}
          {data?.ok && <span style={{ color: "var(--primary)" }}>{items.length}건</span>}
        </h1>
        <span className="lead" style={{ fontSize: 15 }}>
          {mine && hasProfile ? "자격이 되는 공고는 모두 보여드려요. 많이 지원할수록 기회가 늘어나요." : "LH·SH·GH 공고를 매일 새로 불러와요."}
        </span>
      </div>

      {!data && <p className="lead" aria-live="polite">공고를 불러오고 있어요…</p>}
      {data && !data.ok && <section className="notice"><strong>공고를 불러오지 못했어요</strong><span>{dataErrorText(data)}</span></section>}

      {data?.ok && (
        <>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <input className="input" style={{ flex: "1 1 260px" }} placeholder="지역·단지 이름으로 찾기 (예: 마포, 고양, 행복주택)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="공고 검색" />
            <div className="chips scroll" role="group" aria-label="지역">
              {(["all", "서울", "경기"] as const).map((r) => (
                <button key={r} type="button" className="chip" aria-pressed={region === r} onClick={() => setRegion(r)}>{r === "all" ? "서울·경기" : r}</button>
              ))}
            </div>
          </div>
          {hasProfile && (
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="small" style={{ fontWeight: 500 }}>내 자격</span>
              <div className="chips scroll" role="group" aria-label="자격 판정 필터">
                {VERDICTS.map((v) => {
                  const n = data.items.filter((j) => (v.id === "all" ? true : v.id === "can" ? j.verdict !== "no" : j.verdict === v.id) && (showClosed || !dday(j.announcement.receiptEnd).closed)).length;
                  return (
                    <button key={v.id} type="button" className="chip" aria-pressed={verdict === v.id} onClick={() => setVerdict(v.id)}>
                      {v.label} <span className="small" style={{ marginLeft: 4 }}>{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
            <span className="small" style={{ fontWeight: 500 }}>주택형태</span>
            <div className="chips scroll" role="group" aria-label="주택형태 필터">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
              ))}
            </div>
            </div>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <label className="check" style={{ fontSize: 14 }}><input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />마감 포함</label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: "var(--ink-2)" }}>
                정렬
                <select className="input" style={{ height: 40, fontSize: 14, padding: "0 10px" }} value={sort} onChange={(e) => setSort(e.target.value as "deadline" | "recent")}>
                  <option value="deadline">마감 임박순</option>
                  <option value="recent">최신 공고순</option>
                </select>
              </label>
            </div>
          </div>
          <section className="card" style={{ padding: "8px 28px", gap: 0 }}>
            {items.length === 0 && <p className="lead" style={{ padding: "24px 0" }}>조건에 맞는 공고가 없어요. 필터를 바꾸거나 마감 포함을 켜 보세요.</p>}
            {items.map((j) => {
              const a = j.announcement;
              const dd = dday(a.receiptEnd);
              return (
                <article key={a.id} className="ann-row">
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                    <span className="small">{a.org} · {a.category}{a.district ? ` · ${a.region} ${a.district}` : ` · ${a.region}`}</span>
                    <Link href={annHref(a.id)} style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)" }}>{a.title}</Link>
                    <span style={{ fontSize: 13, color: "var(--ink-2)" }}>
                      {j.matchedTarget} 공급{a.noticeDate ? ` · 공고 ${a.noticeDate.replaceAll("-", ".")}` : ""}{a.corrections ? ` · 정정·추가모집 ${a.corrections}건 반영` : ""}
                      {hasProfile && j.verdict === "check" ? ` · ${j.reasons.filter((r) => r.verdict === "check").map((r) => r.item).join("·")} 확인필요` : ""}
                    </span>
                  </div>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                    {hasProfile && (
                      <span className={`badge ${j.verdict === "ok" ? "ok" : j.verdict === "check" ? "check" : "no"}`}>
                        {j.verdict === "ok" ? "자격 충족" : j.verdict === "check" ? "확인필요" : "해당 안 됨"}
                      </span>
                    )}
                    <span style={{ fontSize: 14, fontWeight: 700, color: dd.closed ? "var(--muted)" : dd.n <= 7 ? "var(--warn-2)" : "var(--ink-2)" }}>{dd.text}</span>
                  </span>
                  {hasProfile ? (
                    <button type="button" className="chip" style={{ height: 36, fontSize: 13 }} aria-pressed={Boolean(apps[a.id])}
                      onClick={() => set(a, apps[a.id] ? null : "관심")}>
                      {apps[a.id] ? `✓ ${apps[a.id].status}` : "+ 일정에 담기"}
                    </button>
                  ) : a.url ? <a href={a.url} target="_blank" rel="noreferrer" style={{ fontSize: 14 }}>공고 원문</a> : <span />}
                </article>
              );
            })}
          </section>
          <p className="small" style={{ lineHeight: 1.6 }}>
            판정은 유형별 기본 기준으로 했어요. 최종 자격은 공고문 원문과 기관 심사로 확정돼요.
            {" "}마지막 갱신 {new Date(data.fetchedAt).toLocaleString("ko-KR")}
          </p>
          {!hasProfile && <Link href="/" className="btn btn-primary">가입하고 내 자격으로 판정 받기</Link>}
        </>
      )}
    </main>
  );
}

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={null}>
      <List />
    </Suspense>
  );
}
