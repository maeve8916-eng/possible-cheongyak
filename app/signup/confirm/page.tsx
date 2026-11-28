"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/profileStore";
import { useDocSync } from "@/lib/useDocSync";
import { AddressSearch } from "@/components/AddressSearch";
import type { AssetBand, DocValues, Manual, Marital, Situation } from "@/lib/types";

const fmtDate = (d?: string) => (d ? d.replaceAll("-", ".") : "");
const won = (n: number) => `${Math.round(n / 10000).toLocaleString()}만 원`;
function since(d: string) {
  const from = new Date(d);
  const now = new Date();
  let m = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth());
  if (now.getDate() < from.getDate()) m--;
  return `${Math.floor(m / 12)}년 ${m % 12}개월`;
}

const SITUATIONS: Situation[] = ["직장인", "대학생", "취업준비생", "자영업"];
const ASSETS: [AssetBand, string][] = [
  ["under50m", "5천만 원 이하"],
  ["50m-100m", "5천만~1억"],
  ["100m-200m", "1억~2억"],
  ["over200m", "2억 초과"],
];
const INCOME_BANDS = [50, 70, 100, 120, 150, 200];

export default function ConfirmPage() {
  const router = useRouter();
  const { profile, update } = useProfile();
  const { rows } = useDocSync();
  const d = profile.docs;
  const m = profile.manual;
  const manualMode = profile.manualEntry || !profile.docJob;
  const pending = rows.filter((r) => r.state !== "done").length;

  const setManual = (patch: Partial<Manual>) => update((p) => ({ ...p, manual: { ...p.manual, ...patch } }));
  const setDocs = (patch: Partial<DocValues>) => update((p) => ({ ...p, docs: { ...p.docs, ...patch } }));

  const lines: { k: string; v?: string; src: string; loading?: boolean }[] = [
    { k: "거주지", v: d.resident && `${d.resident.address} · 전입 ${fmtDate(d.resident.movedInAt)}`, src: "등본" },
    { k: `${d.resident?.region ?? "지역"} 거주기간`, v: d.resident && `${since(d.resident.firstMovedInRegionAt)} (최초 전입 ${fmtDate(d.resident.firstMovedInRegionAt)})`, src: "등본" },
    { k: "세대", v: d.resident && `${d.resident.isHead ? "세대주" : "세대원"} · ${d.resident.members}인 가구`, src: "등본" },
    { k: "혼인", v: d.marriage && ({ single: "미혼", married: `기혼 (신고 ${fmtDate(d.marriage.marriedAt)})`, engaged: "예비 신혼" } as const)[d.marriage.marital], src: "혼인관계증명서" },
    { k: "자녀", v: d.family && (d.family.children ? `${d.family.children}명` : "없음"), src: "가족관계증명서" },
    { k: "주택 소유", v: d.localTax && (d.localTax.homeless ? "없음 (무주택)" : "있음"), src: "지방세 과세증명서" },
    { k: "소득", v: d.income && `월 ${won(d.income.monthly)} · 도시근로자 월평균소득의 ${d.income.pctOfUrbanAvg}%`, src: "소득금액증명" },
    { k: "직장", v: d.healthQual && `직장가입 ${Math.floor(d.healthQual.months / 12)}년 ${d.healthQual.months % 12}개월 · ${d.healthQual.employer}`, src: "건강보험" },
    { k: "자동차", v: d.car && (d.car.owns ? `있음 · ${won(d.car.value)}` : "없음"), src: "자동차등록원부" },
    { k: "청약통장", v: d.subscription && `가입 ${d.subscription.years}년 · 납입 ${d.subscription.count}회`, src: "순위확인서" },
  ];

  const canSubmit = Boolean(m.situation && m.assetBand) && (!manualMode || Boolean(d.resident && d.marriage && d.localTax && d.income));

  function submit() {
    update((p) => ({ ...p, completedAt: new Date().toISOString() }));
    router.push("/signup/result");
  }

  return (
    <main className="page w-1120">
      <h1 className="title">{manualMode ? "자격 정보를 알려주세요" : "이렇게 확인했어요. 맞는지 봐주세요"}</h1>
      <div className="row">
        <section className="card" style={{ flex: "3 1 520px" }}>
          {manualMode ? (
            <ManualDocs docs={d} setDocs={setDocs} />
          ) : (
            <>
              <h2>서류에서 불러온 정보</h2>
              {pending > 0 && (
                <p className="hint" role="status">
                  아직 {pending}개 서류를 불러오는 중이에요. <Link href="/signup/documents/loading">진행 상황 보기</Link>
                </p>
              )}
              <dl className="kv" style={{ margin: 0 }}>
                {lines.map((l) => (
                  <div key={l.k} style={{ display: "contents" }}>
                    <dt className="k">{l.k}</dt>
                    <dd className="v" style={{ margin: 0, color: l.v ? undefined : "var(--muted)", fontWeight: l.v ? 500 : 400 }}>{l.v ?? "불러오는 중"}</dd>
                    <span className="src">{l.src}</span>
                  </div>
                ))}
              </dl>
              <button type="button" className="btn btn-text" style={{ alignSelf: "flex-start", height: 40, padding: 0 }}
                onClick={() => update((p) => ({ ...p, manualEntry: true }))}>
                잘못된 정보가 있어요 (직접 고치기)
              </button>
            </>
          )}
        </section>

        <section className="card" style={{ flex: "2 1 360px", gap: 20 }}>
          <h2>몇 가지만 더 알려주세요</h2>
          <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
            <legend className="legend" style={{ marginBottom: 10 }}>지금 상황</legend>
            <div className="chips">
              {SITUATIONS.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={m.situation === s} onClick={() => setManual({ situation: s })}>{s}</button>
              ))}
            </div>
          </fieldset>
          <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
            <legend className="legend" style={{ marginBottom: 10 }}>예금·주식 등 금융자산에서 빚을 뺀 금액</legend>
            <div className="chips">
              {ASSETS.map(([v, label]) => (
                <button key={v} type="button" className="chip" aria-pressed={m.assetBand === v} onClick={() => setManual({ assetBand: v })}>{label}</button>
              ))}
            </div>
            <p className="small" style={{ margin: "8px 0 0" }}>공고마다 자산 기준이 달라서, 기준 근처면 공고 원문 조건을 함께 보여드려요.</p>
          </fieldset>
          <div className="field">
            <label htmlFor="work">직장 · 학교 위치</label>
            <AddressSearch id="work" value={m.workplace ?? ""} onChange={(v) => setManual({ workplace: v })} placeholder="예: 서울 영등포구 문래동" />
          </div>
          <label className="check" style={{ justifyContent: "space-between", fontWeight: 500 }}>
            임신 중이에요
            <input type="checkbox" checked={Boolean(m.pregnant)} onChange={(e) => setManual({ pregnant: e.target.checked })} />
          </label>
          {d.marriage?.marital !== "married" && (
            <div className="field">
              <label htmlFor="wedding">결혼 예정일 (예비 신혼부부라면)</label>
              <input id="wedding" type="date" className="input" value={m.weddingPlannedAt ?? ""} onChange={(e) => setManual({ weddingPlannedAt: e.target.value || undefined })} />
            </div>
          )}
          {(d.marriage?.marital === "married" || d.marriage?.marital === "engaged" || Boolean(m.weddingPlannedAt)) && (
            <label className="check" style={{ justifyContent: "space-between", fontWeight: 500 }}>
              배우자(예비 배우자)도 소득이 있어요
              <input type="checkbox" checked={Boolean(m.dualIncome)} onChange={(e) => setManual({ dualIncome: e.target.checked })} />
            </label>
          )}
        </section>
      </div>
      <button type="button" className="btn btn-primary" disabled={!canSubmit} onClick={submit}>지원 가능한 공고 보기</button>
      {!canSubmit && <p className="hint" style={{ marginTop: -12 }}>지금 상황과 금융자산 구간을 골라 주세요{manualMode ? ". 왼쪽 정보도 채워 주세요." : "."}</p>}
    </main>
  );
}

function ManualDocs({ docs: d, setDocs }: { docs: DocValues; setDocs: (p: Partial<DocValues>) => void }) {
  const r = d.resident ?? { address: "", region: "기타" as const, movedInAt: "", firstMovedInRegionAt: "", isHead: true, members: 1 };
  const setRes = (patch: Partial<typeof r>) => {
    const next = { ...r, ...patch };
    next.region = /^서울/.test(next.address) ? "서울" : /^경기/.test(next.address) ? "경기" : "기타";
    setDocs({ resident: next });
  };
  return (
    <>
      <h2>기본 자격 정보</h2>
      <p className="hint">서류를 불러오면 자동으로 채워져요. 직접 넣은 값은 신청 전에 서류로 다시 확인해요.</p>
      <div className="field"><label htmlFor="addr">사는 곳 (등본 주소)</label>
        <AddressSearch id="addr" value={r.address} onChange={(v) => setRes({ address: v })} />
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="moved">지금 집 전입일</label><input id="moved" type="date" className="input" value={r.movedInAt} onChange={(e) => setRes({ movedInAt: e.target.value })} /></div>
        <div className="field"><label htmlFor="first">이 지역 최초 전입일</label><input id="first" type="date" className="input" value={r.firstMovedInRegionAt} onChange={(e) => setRes({ firstMovedInRegionAt: e.target.value })} /></div>
        <div className="field"><label htmlFor="members">세대원 수 (본인 포함)</label><input id="members" type="number" min={1} className="input" value={r.members} onChange={(e) => setRes({ members: Math.max(1, Number(e.target.value)) })} /></div>
        <div className="field"><label htmlFor="kids">자녀 수</label><input id="kids" type="number" min={0} className="input" value={d.family?.children ?? 0} onChange={(e) => setDocs({ family: { children: Math.max(0, Number(e.target.value)) } })} /></div>
      </div>
      <label className="check"><input type="checkbox" checked={r.isHead} onChange={(e) => setRes({ isHead: e.target.checked })} />세대주예요</label>
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend className="legend" style={{ marginBottom: 10 }}>혼인 상태</legend>
        <div className="chips">
          {([["single", "미혼"], ["engaged", "예비 신혼"], ["married", "기혼"]] as [Marital, string][]).map(([v, l]) => (
            <button key={v} type="button" className="chip" aria-pressed={d.marriage?.marital === v} onClick={() => setDocs({ marriage: { marital: v } })}>{l}</button>
          ))}
        </div>
      </fieldset>
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend className="legend" style={{ marginBottom: 10 }}>주택 소유</legend>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={d.localTax?.homeless === true} onClick={() => setDocs({ localTax: { homeless: true } })}>집 없어요 (세대 전원 무주택)</button>
          <button type="button" className="chip" aria-pressed={d.localTax?.homeless === false} onClick={() => setDocs({ localTax: { homeless: false } })}>집이 있어요</button>
        </div>
      </fieldset>
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend className="legend" style={{ marginBottom: 10 }}>가구 월평균소득 (전년도 도시근로자 월평균소득 대비)</legend>
        <div className="chips">
          {INCOME_BANDS.map((b, i) => (
            <button key={b} type="button" className="chip" aria-pressed={d.income?.pctOfUrbanAvg === b}
              onClick={() => setDocs({ income: { annual: 0, monthly: 0, pctOfUrbanAvg: b } })}>
              {i === INCOME_BANDS.length - 1 ? "150% 초과" : `${b}% 이하`}
            </button>
          ))}
        </div>
        <p className="small" style={{ margin: "8px 0 0" }}>공고문이 소득 기준을 정하는 방식 그대로예요. 홈택스 소득금액증명을 불러오면 정확한 값으로 바뀌어요.</p>
      </fieldset>
      <label className="check"><input type="checkbox" checked={Boolean(d.car?.owns)} onChange={(e) => setDocs({ car: { owns: e.target.checked, value: 0 } })} />자동차가 있어요</label>
    </>
  );
}
