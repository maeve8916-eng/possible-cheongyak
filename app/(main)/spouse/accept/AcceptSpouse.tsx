"use client";

import { useState } from "react";
import Link from "next/link";
import { inviteKey, readJson, shareKey, useProfile, writeJson, type Invite } from "@/lib/profileStore";
import type { SpouseShare } from "@/lib/types";

const won = (n: number) => `${Math.round(n / 10000).toLocaleString()}만 원`;

export function AcceptSpouse({ code, from }: { code: string; from: string }) {
  const { profile, ready, userId, persona, update } = useProfile();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState({ income: true, house: true, marriage: true });
  const [done, setDone] = useState(false);

  if (!ready) return null;
  const inv = readJson<Invite>(inviteKey(code));
  const name = inv?.fromName || from || "배우자";
  if (inv && inv.fromUserId === userId) {
    return (
      <main className="page w-720" style={{ paddingTop: 64 }}>
        <h1 className="title">내가 만든 초대 링크예요</h1>
        <p className="lead">이 링크를 배우자에게 보내 주세요. 배우자가 자기 계정으로 열어 승인해야 연결돼요.</p>
        <Link href="/me#spouse" className="btn btn-primary">내 정보로 돌아가기</Link>
      </main>
    );
  }
  const d = profile.docs;
  const hasDocs = Boolean(profile.identity && d.income && d.localTax);

  function loadDocs() {
    setLoading(true);
    setTimeout(() => {
      update((p) => ({
        ...p,
        identity: p.identity ?? { ...persona.identity, method: "pass", verifiedAt: new Date().toISOString() },
        docs: { ...persona.docs, ...p.docs },
      }));
      setLoading(false);
    }, 2200);
  }

  function approve() {
    const share: SpouseShare = {
      name: profile.identity?.name ?? "배우자",
      income: items.income && d.income ? { monthly: d.income.monthly, pctOfUrbanAvg: d.income.pctOfUrbanAvg } : undefined,
      homeless: items.house ? d.localTax?.homeless : undefined,
      car: items.house ? d.car : undefined,
      items: [items.income && "소득", items.house && "주택·자동차", items.marriage && "혼인관계"].filter(Boolean) as string[],
      approvedAt: new Date().toISOString(),
    };
    writeJson(shareKey(code), share);
    setDone(true);
  }

  if (done) {
    return (
      <main className="page w-720" style={{ paddingTop: 64 }}>
        <span className="badge ok" style={{ alignSelf: "flex-start" }}>연결 완료</span>
        <h1 className="title">{name} 님과 연결했어요</h1>
        <p className="lead">{name} 님 화면에서 부부 합산 소득으로 다시 판정돼요. 공유는 내 정보에서 언제든 끊을 수 있어요.</p>
        <Link href="/home" className="btn btn-primary">내 홈으로</Link>
      </main>
    );
  }

  return (
    <main className="page w-720" style={{ paddingTop: 48 }}>
      <h1 className="title">{name} 님과 서류 정보를 공유할까요?</h1>
      <p className="lead">공유한 값은 청약 자격 판정에만 써요. 서류 원본은 보여주지 않고, 판정에 필요한 결과만 공유해요.</p>
      <section className="card">
        <h2>1. 내 서류 불러오기</h2>
        {hasDocs ? (
          <p className="ok">✓ {profile.identity?.name} 님 본인인증과 공공서류 확인을 마쳤어요</p>
        ) : loading ? (
          <p className="hint" style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="spinner" style={{ width: 18, height: 18, borderWidth: 3, alignSelf: "auto" }} />홈택스·위택스·대법원에서 서류를 불러오는 중이에요…</p>
        ) : (
          <>
            <p className="hint">PASS 인증 한 번으로 소득금액증명·지방세 과세증명·혼인관계증명서를 불러와요.</p>
            <button type="button" className="btn btn-primary" onClick={loadDocs}>PASS 인증하고 서류 불러오기</button>
          </>
        )}
      </section>
      <section className="card" style={{ opacity: hasDocs ? 1 : 0.5 }}>
        <h2>2. 공유할 항목 고르기</h2>
        <label className="check"><input type="checkbox" checked={items.income} disabled={!hasDocs} onChange={(e) => setItems({ ...items, income: e.target.checked })} />
          소득 {d.income ? `· 월 ${won(d.income.monthly)} (도시근로자 월평균의 ${d.income.pctOfUrbanAvg}%)` : ""}</label>
        <label className="check"><input type="checkbox" checked={items.house} disabled={!hasDocs} onChange={(e) => setItems({ ...items, house: e.target.checked })} />
          주택·자동차 소유 {d.localTax ? `· ${d.localTax.homeless ? "무주택" : "주택 보유"}, 자동차 ${d.car?.owns ? "있음" : "없음"}` : ""}</label>
        <label className="check"><input type="checkbox" checked={items.marriage} disabled={!hasDocs} onChange={(e) => setItems({ ...items, marriage: e.target.checked })} />
          혼인관계 {d.marriage?.marriedAt ? `· ${d.marriage.marriedAt.replaceAll("-", ".")} 혼인신고` : ""}</label>
        <button type="button" className="btn btn-primary" disabled={!hasDocs || !(items.income || items.house)} onClick={approve}>공유 승인하기</button>
        {!inv && <p className="small" style={{ margin: 0 }}>초대 정보를 이 기기에서 찾지 못했어요. 승인 결과는 같은 기기에서 {name} 님이 로그인하면 반영돼요.</p>}
      </section>
    </main>
  );
}
