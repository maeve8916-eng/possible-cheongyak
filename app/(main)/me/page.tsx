"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { inviteKey, useProfile, writeJson, type Invite } from "@/lib/profileStore";
import { ageOn, householdIncome } from "@/lib/eligibility";
import { fmtFull } from "@/lib/dates";

const won = (n: number) => `${Math.round(n / 10000).toLocaleString()}만 원`;

export default function MePage() {
  const router = useRouter();
  const { profile, ready, userId, update, reset } = useProfile();
  const [email, setEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  if (!ready) return null;
  if (userId === "guest") {
    return (
      <main className="page w-720" style={{ paddingTop: 72 }}>
        <h1 className="title">로그인이 필요해요</h1>
        <Link href="/" className="btn btn-primary">시작하기</Link>
      </main>
    );
  }
  const d = profile.docs;
  const hh = householdIncome(profile);
  const sp = profile.spouse;
  const link = sp ? `${origin}/spouse/accept?code=${sp.code}&from=${encodeURIComponent(profile.identity?.name ?? "")}` : "";

  function invite() {
    const code = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    const inv: Invite = { code, fromUserId: userId, fromName: profile.identity?.name ?? "배우자", email: email || undefined, createdAt: new Date().toISOString() };
    writeJson(inviteKey(code), inv);
    update((p) => ({ ...p, spouse: { code, email: email || undefined, invitedAt: inv.createdAt, status: "invited" } }));
  }
  async function share() {
    const text = `${profile.identity?.name ?? ""} 님이 되는청약에서 배우자 연결을 요청했어요. 가입하고 서류 공유를 승인하면 부부 합산으로 청약 자격을 판정해요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "되는청약 배우자 연결", text, url: link });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  const rows: [string, string | undefined][] = [
    ["이름", profile.identity && `${profile.identity.name} (만 ${ageOn(profile.identity.birth)}세)`],
    ["이메일", profile.email],
    ["거주지", d.resident && `${d.resident.address.split(" ").slice(0, 3).join(" ")} · ${d.resident.members}인 가구`],
    ["혼인", d.marriage && ({ single: "미혼", married: `기혼 (신고 ${fmtFull(d.marriage.marriedAt)})`, engaged: "예비 신혼" } as const)[d.marriage.marital]],
    ["주택", d.localTax && (d.localTax.homeless ? "무주택" : "주택 보유")],
    ["소득", d.income && `월 ${won(d.income.monthly)} · 도시근로자 월평균소득의 ${d.income.pctOfUrbanAvg}%`],
    ["가구 소득", hh.spousePct != null ? `부부 합산 월 ${won(hh.monthly ?? 0)} · ${hh.pct}%` : undefined],
    ["청약통장", d.subscription && `${d.subscription.years}년 · ${d.subscription.count}회 납입`],
  ];

  return (
    <main className="page w-960" style={{ paddingTop: 32, gap: 20 }}>
      <h1 className="title" style={{ fontSize: 28 }}>내 정보</h1>
      <section className="card">
        <div className="section-head"><h2>자격 정보</h2><Link href="/signup/confirm">수정하기</Link></div>
        {profile.completedAt ? (
          <dl className="kv" style={{ margin: 0, gridTemplateColumns: "110px minmax(0,1fr)" }}>
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}><dt className="k">{k}</dt><dd className="v" style={{ margin: 0 }}>{v}</dd></div>
            ))}
          </dl>
        ) : (
          <>
            <p className="hint">아직 자격 정보를 채우지 않았어요.</p>
            <Link href="/signup/verify" className="btn btn-primary">이어서 가입하기</Link>
          </>
        )}
        <p className="small" style={{ margin: 0 }}>공공서류는 매달 1일에 다시 불러와 판정을 새로 해요. 주민등록번호는 받지 않아요.</p>
      </section>

      <section className="card" id="spouse">
        <h2>배우자 연결</h2>
        <p className="hint">배우자도 각자 가입한 뒤 서류 공유를 승인하면, 부부 합산 소득·세대 무주택 여부로 신혼부부 공고를 정확히 판정해요. 배우자는 공유할 항목을 직접 골라요.</p>
        {!sp && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="input" style={{ flex: "1 1 240px" }} type="email" placeholder="배우자 이메일 (선택)" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="button" className="btn btn-primary" style={{ height: 52 }} onClick={invite}>초대 링크 만들기</button>
          </div>
        )}
        {sp?.status === "invited" && (
          <>
            <div className="notice" style={{ gap: 10 }}>
              <strong>배우자의 승인을 기다리고 있어요</strong>
              <span style={{ fontSize: 14, wordBreak: "break-all" }}>{link}</span>
              <div className="actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={share}>{copied ? "링크를 복사했어요" : "카카오톡·문자로 보내기"}</button>
                <Link href={link.replace(origin, "")} className="btn btn-secondary btn-sm">링크 열어보기</Link>
              </div>
            </div>
            <p className="small" style={{ margin: 0 }}>배우자가 링크를 열고 가입·서류 공유를 승인하면 자동으로 다시 판정해요.</p>
            <button type="button" className="btn-text" style={{ border: "none", cursor: "pointer", alignSelf: "flex-start" }} onClick={() => update((p) => ({ ...p, spouse: undefined }))}>초대 취소</button>
          </>
        )}
        {sp?.status === "linked" && sp.share && (
          <>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span className="badge ok">연결됨</span>
              <strong>{sp.share.name}</strong>
              <span className="small">{fmtFull(sp.share.approvedAt.slice(0, 10))} 승인</span>
            </div>
            <dl className="kv" style={{ margin: 0, gridTemplateColumns: "110px minmax(0,1fr)" }}>
              {sp.share.income && (<><dt className="k">배우자 소득</dt><dd className="v" style={{ margin: 0 }}>월 {won(sp.share.income.monthly)} · {sp.share.income.pctOfUrbanAvg}%</dd></>)}
              {sp.share.homeless != null && (<><dt className="k">배우자 주택</dt><dd className="v" style={{ margin: 0 }}>{sp.share.homeless ? "무주택" : "주택 보유"}</dd></>)}
              <dt className="k">공유 항목</dt><dd className="v" style={{ margin: 0 }}>{sp.share.items.join(" · ")}</dd>
            </dl>
            <div className="actions">
              <Link href="/announcements?mine=1" className="btn btn-primary btn-sm">부부 합산으로 다시 판정한 공고 보기</Link>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => update((p) => ({ ...p, spouse: undefined }))}>연결 해제</button>
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2>계정</h2>
        <p className="hint">가입 정보·신청 관리를 지우고 처음부터 다시 시작할 수 있어요.</p>
        <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }}
          onClick={() => { if (window.confirm("가입 정보와 신청 관리를 모두 지울까요?")) { reset(); router.push("/signup/verify"); } }}>
          처음부터 다시 가입하기
        </button>
      </section>
    </main>
  );
}
