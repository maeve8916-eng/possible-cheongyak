"use client";

import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { dataErrorText, useEligibility } from "@/lib/useEligibility";
import { ageOn, summarize } from "@/lib/eligibility";
import { dday } from "@/lib/dates";

export default function ResultPage() {
  const { profile, ready } = useProfile();
  const data = useEligibility(profile, ready);
  const d = profile.docs;
  // 지금 접수 중이거나 접수 예정인 공고 중 자격을 모두 충족하는 공고만 앞에 보여줘요.
  const open = data?.ok ? data.items.filter((j) => !dday(j.announcement.receiptEnd).closed) : [];
  const now = summarize(open.filter((j) => j.verdict === "ok"));
  const check = open.filter((j) => j.verdict === "check").length;

  const tags = [
    d.marriage && ({ single: "미혼", married: "기혼", engaged: "예비 신혼" } as const)[d.marriage.marital],
    profile.identity && `만 ${ageOn(profile.identity.birth)}세`,
    d.resident && `${d.resident.members}인 가구`,
    d.localTax && (d.localTax.homeless ? "무주택" : "주택 보유"),
  ].filter(Boolean);

  return (
    <main className="page w-960" style={{ paddingTop: 64, gap: 28 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ fontSize: 16, color: "var(--primary)", fontWeight: 500 }}>{tags.join(" · ")}</div>
        {!data ? (
          <h1 className="title" style={{ fontSize: 40 }} aria-live="polite">서울·경기 공고를 확인하고 있어요…</h1>
        ) : data.ok ? (
          <h1 className="title" style={{ fontSize: 40 }}>
            자격을 모두 충족하는 공고<br /><span style={{ color: "var(--primary)" }}>{now.ok}건</span>을 찾았어요
          </h1>
        ) : (
          <h1 className="title" style={{ fontSize: 34 }}>공고를 아직 불러오지 못했어요</h1>
        )}
        <p className="lead">
          {data && !data.ok
            ? dataErrorText(data)
            : data?.ok
              ? "접수 중이거나 접수 예정인 서울·경기 LH·SH·GH 공공임대 공고를 내 서류로 판정했어요. 매일 새 공고로 다시 판정해요."
              : "서울·경기 LH·SH·GH 공공임대 공고를 내 서류로 판정하고 있어요."}
        </p>
      </div>

      {data?.ok && (
        <>
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            {Object.entries(now.groups).map(([k, n]) => (
              <div key={k} className="stat"><span className="small" style={{ fontSize: 14 }}>{k}</span><span className="n">{n}건</span></div>
            ))}
          </section>
          {check > 0 && (
            <section className="notice">
              <strong>확인이 필요한 공고 {check}건</strong>
              <span style={{ fontSize: 15, color: "var(--ink-2)" }}>자산·소득이 기준 근처이거나 정보가 덜 들어온 공고예요. 공고별로 원문 조건을 함께 보여드릴게요.</span>
            </section>
          )}
          {data.warnings.length > 0 && <p className="small">일부 출처를 불러오지 못했어요: {data.warnings.join(" / ")}</p>}
        </>
      )}

      <div className="actions">
        <Link href={data?.ok ? "/announcements?mine=1&v=ok" : "/announcements?mine=1"} className="btn btn-primary grow">
          {data?.ok ? `자격 충족 공고 ${now.ok}건 보기` : "공고 목록 보기"}
        </Link>
        <Link href="/chat" className="btn btn-secondary" style={{ flex: "0 1 300px" }}>✦ AI에게 내 자격 물어보기</Link>
      </div>
      {profile.docs.marriage?.marital === "married" && !profile.spouse && (
        <section className="notice">
          <strong>맞벌이라면 배우자를 연결해 주세요</strong>
          <span style={{ fontSize: 15, color: "var(--ink-2)" }}>배우자 소득을 합산해야 신혼부부 공고를 정확히 판정할 수 있어요.</span>
          <Link href="/me#spouse">배우자 연결하기</Link>
        </section>
      )}
      <Link href="/home" style={{ fontSize: 15, alignSelf: "center" }}>내 홈으로 가기</Link>
    </main>
  );
}
