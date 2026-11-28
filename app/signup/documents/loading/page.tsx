"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/profileStore";
import { STATE_LABEL } from "@/lib/documents";
import { useDocSync } from "@/lib/useDocSync";

/**
 * 서류 불러오기 대기 화면.
 * 시작 시각을 저장해 두기 때문에 창을 닫았다 와도 이어서 진행돼요.
 * (지금은 가짜 데이터가 기관별 시간차를 두고 들어와요)
 */
export default function LoadingPage() {
  const router = useRouter();
  const { profile, ready, update } = useProfile();
  const job = profile.docJob;
  const { rows, done } = useDocSync();

  useEffect(() => {
    if (ready && !job) router.replace("/signup/documents");
  }, [ready, job, router]);

  if (!job) return null;
  const allDone = done === rows.length;
  const pct = rows.length ? Math.round((done / rows.length) * 100) : 0;

  return (
    <main className="page w-1120">
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 className="title">{allDone ? "서류를 모두 불러왔어요" : "서류를 불러오고 있어요"}</h1>
        <p className="lead">{allDone ? "불러온 정보가 맞는지 확인해 주세요." : "기관마다 따로 조회해서 몇 분 걸릴 수 있어요. 창을 닫아도 계속 불러와요."}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div className="progress" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={rows.length} aria-label="불러온 서류 수">
            <div style={{ width: `${pct}%` }} />
          </div>
          <span style={{ fontSize: 15, fontWeight: 700 }} aria-live="polite">{rows.length}개 중 {done}개</span>
        </div>
      </div>
      <div className="row">
        <section className="card" style={{ flex: "3 1 560px", padding: "12px 28px", gap: 0 }}>
          {rows.map(({ def, state }, i) => (
            <div key={def.id} className="status" style={i === rows.length - 1 ? { borderBottom: "none" } : undefined}>
              <span className="dot" style={{ background: STATE_LABEL[state].color }} aria-hidden="true" />
              <span style={{ flex: 1 }}>{def.name} · {def.issuer}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: STATE_LABEL[state].color }}>{STATE_LABEL[state].text}</span>
              {state === "needsAuth" && (
                <button type="button" className="btn btn-text" style={{ height: 32, fontSize: 13, padding: "0 4px" }}
                  onClick={() => update((p) => ({ ...p, docJob: p.docJob && { ...p.docJob, extraAuthAt: Date.now() } }))}>
                  인증하기
                </button>
              )}
              {state === "failed" && (
                <>
                  <button type="button" className="btn btn-text" style={{ height: 32, fontSize: 13, padding: "0 4px" }}
                    onClick={() => update((p) => ({ ...p, docJob: p.docJob && { ...p.docJob, retryAt: { ...p.docJob.retryAt, [def.id]: Date.now() } } }))}>
                    다시 시도
                  </button>
                  <Link href="/signup/confirm" style={{ fontSize: 13 }}>직접 입력</Link>
                </>
              )}
            </div>
          ))}
        </section>
        <aside style={{ flex: "2 1 340px", display: "flex", flexDirection: "column", gap: 16 }}>
          {allDone ? (
            <Link href="/signup/confirm" className="btn btn-primary">불러온 정보 확인하기</Link>
          ) : (
            <>
              <section className="card" style={{ background: "#EEF3FF", border: "none", padding: 24 }}>
                <h2 style={{ fontSize: 18 }}>기다리지 않아도 돼요</h2>
                <p className="hint" style={{ fontSize: 15, color: "var(--ink-2)" }}>다 불러오면 이메일과 알림으로 알려드려요. 그동안 공고를 둘러보셔도 돼요.</p>
                <Link href="/announcements" className="btn btn-primary btn-sm" style={{ height: 52 }}>다 되면 알려주세요</Link>
              </section>
              <section className="card" style={{ padding: 24 }}>
                <h2 style={{ fontSize: 17 }}>불러온 것부터 볼게요</h2>
                <p className="hint">먼저 들어온 서류로 확인을 시작할 수 있어요. 남은 서류는 들어오는 대로 채워져요.</p>
                <Link href="/signup/confirm" style={{ fontSize: 15, fontWeight: 700 }}>지금까지 불러온 정보 확인하기</Link>
              </section>
              <p className="small" style={{ lineHeight: 1.6, margin: 0 }}>한 기관이 실패해도 나머지는 계속 불러와요. 실패한 서류만 다시 시도하거나 직접 입력하면 돼요.</p>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
