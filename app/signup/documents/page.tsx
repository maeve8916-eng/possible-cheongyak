"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/profileStore";
import { DOCS } from "@/lib/documents";
import type { DocId } from "@/lib/types";

const METHODS = { 간편인증: ["카카오", "네이버", "토스", "PASS"], 인증서: ["공동인증서", "금융인증서"] } as const;
const GROUPS = ["정부24", "대법원 전자가족관계등록", "홈택스 · 건강보험공단 · 위택스 · 청약홈"] as const;

export default function DocumentsPage() {
  const router = useRouter();
  const { update } = useProfile();
  const [method, setMethod] = useState<string>("카카오");
  const [selected, setSelected] = useState<DocId[]>(DOCS.map((d) => d.id));
  const [asking, setAsking] = useState(false);

  function start() {
    update((p) => ({ ...p, manualEntry: false, docs: {}, docJob: { startedAt: Date.now(), authMethod: method, selected } }));
    router.push("/signup/documents/loading");
  }

  function manual() {
    update((p) => ({ ...p, manualEntry: true, docJob: undefined }));
    router.push("/signup/confirm");
  }

  return (
    <main className="page w-1040">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h1 className="title">인증 한 번으로 서류를 불러와요</h1>
        <p className="lead">공고문이 요구하는 자격을 이 서류들로 확인해요. 서류 원본은 저장하지 않고, 판정에 필요한 값만 남겨요.</p>
      </div>
      <div className="row">
        <section className="card" style={{ flex: "1 1 300px" }} aria-labelledby="m-title">
          <h2 id="m-title">인증 방법</h2>
          {Object.entries(METHODS).map(([group, list]) => (
            <div key={group} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="small" style={{ fontSize: 14 }}>{group}</div>
              <div className="grid2">
                {list.map((m) => (
                  <button key={m} type="button" className="choice" style={{ height: 52, fontSize: 15 }} aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>
                ))}
              </div>
            </div>
          ))}
        </section>
        <section className="card" style={{ flex: "2 1 480px", gap: 18 }}>
          <h2>불러올 서류 <span style={{ fontSize: 14, color: "var(--ink-3)", fontWeight: 400 }}>{DOCS.length}종</span></h2>
          {GROUPS.map((g) => (
            <fieldset key={g} style={{ border: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <legend className="small" style={{ fontWeight: 700, marginBottom: 8 }}>{g}</legend>
              {DOCS.filter((d) => d.group === g).map((d) => (
                <label key={d.id} className="check">
                  <input type="checkbox" checked={selected.includes(d.id)}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...s, d.id] : s.filter((x) => x !== d.id)))} />
                  {d.name} <span className="small">{d.gives}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </section>
      </div>
      <div className="actions">
        <button type="button" className="btn btn-primary grow" disabled={selected.length === 0} onClick={() => setAsking(true)}>서류 불러오기</button>
        <button type="button" className="btn btn-secondary" style={{ flex: "0 1 220px" }} onClick={manual}>직접 입력할게요</button>
        <Link href="/announcements" className="btn btn-text" style={{ flex: "0 1 160px" }}>나중에 할게요</Link>
      </div>
      <p className="hint">나중에 해도 공고와 일정은 볼 수 있어요. 자격 판정은 정보를 넣은 뒤에 보여드려요.</p>

      {asking && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="a-title">
          <div className="modal">
            <h2 id="a-title">{method} 인증</h2>
            <div className="spinner" aria-hidden="true" />
            <p className="lead" style={{ textAlign: "center" }}>휴대폰으로 온 {method} 인증 요청을 승인한 뒤<br />아래 버튼을 눌러 주세요.</p>
            <button type="button" className="btn btn-primary" onClick={start}>승인했어요</button>
            <button type="button" className="btn btn-text" onClick={() => setAsking(false)}>취소</button>
          </div>
        </div>
      )}
    </main>
  );
}
