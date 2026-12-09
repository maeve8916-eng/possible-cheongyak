"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { useApplications } from "@/lib/applications";
import { ChatBox } from "./ChatBox";
import { unitTargets, type Judged } from "@/lib/eligibility";
import type { Unit, UnitsError, UnitsResult } from "@/lib/units";

type Resp = UnitsResult | UnitsError | { ok: false; reason: "LOGIN"; message: string };

const man = (n: number | null) => {
  if (n == null) return "-";
  const v = n / 10000;
  return `${v >= 100 ? Math.round(v).toLocaleString() : v.toLocaleString(undefined, { maximumFractionDigits: 1 })}만`;
};
const pyeong = (m2: number | null) => (m2 ? `${(m2 / 3.3058).toFixed(1)}평` : "");
/** 보증금을 연 3.5%로 빌린다고 보고 더한 월 주거비 */
const monthly = (u: Unit) => (u.monthlyRent == null ? null : u.monthlyRent + Math.round(((u.deposit ?? 0) * 0.035) / 12));

/**
 * 당첨 가능성 가늠: 경쟁률은 접수 뒤에야 나오니, 공고문의 공급 세대수·예비 인원·예비자만 뽑는지로 판단해요.
 * 바로 입주로 10세대 이상 뽑으면 높음, 3~9세대 보통, 1~2세대나 예비자만 뽑으면 낮음.
 */
type Chance = { level: "high" | "mid" | "low" | "unknown"; label: string; why: string };
function chanceOf(u: Unit): Chance {
  const wait = u.waitlistCount != null ? ` · 예비 ${u.waitlistCount}명` : "";
  if (u.waitlistOnly || u.supplyCount === 0)
    return { level: "low", label: "예비자만 모집", why: `이번엔 대기자만 뽑아요${u.waitlistCount != null ? ` (${u.waitlistCount}명)` : ""}. 당첨돼도 빈집이 생길 때 순번대로 입주해요.` };
  if (u.supplyCount == null) return { level: "unknown", label: "확인 필요", why: `공고문에 세대수가 없어요${wait}.` };
  const why = `바로 입주 ${u.supplyCount}세대${wait}`;
  if (u.supplyCount >= 10) return { level: "high", label: "높음", why };
  if (u.supplyCount >= 3) return { level: "mid", label: "보통", why };
  return { level: "low", label: "낮음", why };
}
const CHANCE_BADGE: Record<Chance["level"], string> = { high: "ok", mid: "check", low: "no", unknown: "no" };
const CHANCE_RANK: Record<Chance["level"], number> = { high: 0, mid: 1, low: 2, unknown: 3 };

type Sort = "monthly" | "deposit" | "area" | "count" | "chance";
const memo = new Map<string, Resp>();

export function UnitsPanel({ judged }: { judged: Judged }) {
  const a = judged.announcement;
  const { profile, userId } = useProfile();
  const hasProfile = Boolean(profile.completedAt);
  const { apps, set } = useApplications();
  const [data, setData] = useState<Resp | null>(memo.get(a.id) ?? null);
  const [secs, setSecs] = useState(0);
  const [mineOnly, setMineOnly] = useState(true);
  const [complex, setComplex] = useState("all");
  const [sort, setSort] = useState<Sort>("monthly");
  const [picked, setPicked] = useState<number[]>([]);
  const lh = Boolean(a.url?.startsWith("https://apply.lh.or.kr/"));

  useEffect(() => {
    if (userId === "guest" || !lh || memo.has(a.id)) return;
    let alive = true;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    fetch(`/api/units?id=${encodeURIComponent(a.id)}`)
      .then((r) => r.json())
      .then((j: Resp) => {
        if (j.ok) memo.set(a.id, j);
        if (alive) setData(j);
      })
      .catch(() => alive && setData({ ok: false, reason: "FAILED", message: "공고문을 불러오지 못했어요." }))
      .finally(() => clearInterval(t));
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [a.id, userId, lh]);

  const eligibleUnit = (u: Unit) => unitTargets(u.target).some((t) => judged.eligibleTargets.includes(t));
  const units = data?.ok ? data.units.map((u, i) => ({ ...u, i, mine: hasProfile && eligibleUnit(u) })) : [];
  const complexes = [...new Set(units.map((u) => u.complex))];
  const shown = useMemo(() => {
    const key: Record<Sort, (u: (typeof units)[number]) => number> = {
      monthly: (u) => monthly(u) ?? 1e12,
      deposit: (u) => u.deposit ?? 1e12,
      area: (u) => -(u.exclusiveArea ?? 0),
      count: (u) => -(u.supplyCount ?? 0),
      chance: (u) => CHANCE_RANK[chanceOf(u).level] * 1e6 - (u.supplyCount ?? 0) * 100 - (u.waitlistCount ?? 0),
    };
    return units
      .filter((u) => !(hasProfile && mineOnly) || u.mine)
      .filter((u) => complex === "all" || u.complex === complex)
      .sort((x, y) => key[sort](x) - key[sort](y));
  }, [units, mineOnly, complex, sort, hasProfile]); // eslint-disable-line react-hooks/exhaustive-deps

  const app = apps[a.id];
  const roomText = (u: Unit) =>
    u.rooms != null || u.bathrooms != null ? `방 ${u.rooms ?? "?"} · 화장실 ${u.bathrooms ?? "?"}` : null;
  const mapUrl = (u: Unit) => `https://map.naver.com/p/search/${encodeURIComponent(u.location ?? u.complex)}`;
  const keyOf = (u: Unit) => `${u.complex}|${u.houseType}|${u.target}`;
  const done = Boolean(app?.unit) && app?.status !== "관심";
  const choose = (u: Unit) => {
    const s = data?.ok ? data.schedule : undefined;
    // 같은 공고 안에서는 한 호실만: 다른 호실을 누르면 그 호실로 바꿔 신청완료
    const status = app?.status && app.status !== "관심" ? app.status : "신청완료";
    set(a, status, {
      unit: { complex: u.complex, houseType: u.houseType, target: u.target, exclusiveArea: u.exclusiveArea, deposit: u.deposit, monthlyRent: u.monthlyRent },
      custom: s
        ? Object.fromEntries(
            Object.entries({ receiptStart: s.receiptStart, receiptEnd: s.receiptEnd, docsDue: s.docsDue, winnerDate: s.winnerDate }).filter(([, v]) => v),
          )
        : undefined,
    });
  };
  const isChosen = (u: Unit) => Boolean(app?.unit && app.unit.complex === u.complex && app.unit.houseType === u.houseType && app.unit.target === u.target);
  const press = (u: Unit) => (isChosen(u) && done ? set(a, "관심") : choose(u));
  const label = (u: Unit) => (isChosen(u) && done ? `✓ ${app!.status}` : "이 호실로 신청완료");
  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length >= 4 ? p : [...p, i]));
  const compare = units.filter((u) => picked.includes(u.i));
  const best = (f: (u: Unit) => number | null, dir: 1 | -1) => {
    const vals = compare.map(f).filter((v): v is number => v != null);
    return vals.length ? (dir === 1 ? Math.min(...vals) : Math.max(...vals)) : null;
  };

  return (
    <section className="card" id="units">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2>호실 비교하고 고르기</h2>
        <span className="ai-badge">✦ AI가 공고문 PDF에서 추출</span>
      </div>

      {!lh ? (
        <p className="hint">{a.org} 공고문은 아직 자동으로 못 읽어요. 공고 원문에서 호실별 임대조건을 확인해 주세요.</p>
      ) : userId === "guest" ? (
        <p className="hint">로그인하면 공고문 PDF에서 단지·주택형·공급대상별 면적, 세대수, 보증금, 월임대료를 뽑아 나란히 비교해 드려요.</p>
      ) : !data ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }} role="status">
          <p className="hint" style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="spinner" style={{ width: 18, height: 18, borderWidth: 3, alignSelf: "auto" }} />
            AI가 공고문 PDF를 읽고 호실별 임대조건을 정리하고 있어요… {secs}초
          </p>
          <p className="small" style={{ margin: 0 }}>공고마다 처음 한 번만 1분 안팎 걸려요. 그 뒤로는 바로 보여요.</p>
        </div>
      ) : !data.ok ? (
        <p className="hint">{data.message}</p>
      ) : (
        <>
          <p className="hint" style={{ margin: 0 }}>
            <a href={data.pdfUrl} target="_blank" rel="noreferrer">{data.pdfName}</a>에서 단지 {complexes.length}곳, 호실 {units.length}가지를 찾았어요
            {hasProfile ? ` · 내가 지원할 수 있는 호실 ${units.filter((u) => u.mine).length}가지` : ""}.
          </p>
          {(() => {
            const supply = units.reduce((n, u) => n + (u.waitlistOnly ? 0 : u.supplyCount ?? 0), 0);
            const wait = units.reduce((n, u) => n + (u.waitlistCount ?? 0), 0);
            const allWait = units.length > 0 && units.every((u) => u.waitlistOnly || u.supplyCount === 0);
            const someWait = units.some((u) => u.waitlistOnly || u.supplyCount === 0);
            return (
              <div className="recruit-sum" role="note">
                <strong>{allWait ? "이번 공고는 예비입주자(대기)만 뽑아요" : someWait ? "일부 호실은 예비입주자만 뽑아요" : "이번 공고는 바로 입주할 세대를 뽑아요"}</strong>
                <span>
                  {allWait ? "" : `바로 입주 ${supply.toLocaleString()}세대`}
                  {wait ? `${allWait ? "" : " · "}예비 ${wait.toLocaleString()}명` : ""}
                  {allWait ? " · 당첨돼도 빈집이 생길 때 순번대로 입주해요." : ""}
                </span>
                {data.waitlistInfo && <span className="small">예비입주자: {data.waitlistInfo}</span>}
                {data.competitionNote && <span className="small">참고: {data.competitionNote}</span>}
              </div>
            );
          })()}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {hasProfile && (
              <label className="check" style={{ fontSize: 14 }}><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />내가 지원 가능한 호실만</label>
            )}
            {complexes.length > 1 && (
              <select className="input" style={{ height: 40, fontSize: 14 }} value={complex} onChange={(e) => setComplex(e.target.value)} aria-label="단지">
                <option value="all">단지 전체</option>
                {complexes.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
            <select className="input" style={{ height: 40, fontSize: 14 }} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="정렬">
              <option value="monthly">월 부담 적은 순</option>
              <option value="deposit">보증금 적은 순</option>
              <option value="area">넓은 순</option>
              <option value="chance">당첨 가능성 높은 순</option>
              <option value="count">모집 세대 많은 순</option>
            </select>
          </div>

          <div className="units">
            <div className="unit-row head" aria-hidden="true">
              <span>비교</span><span>단지 · 주택형</span><span>전용면적</span><span>공급대상</span><span>당첨 가능성</span><span>보증금</span><span>월임대료</span><span>월 부담*</span><span />
            </div>
            {shown.length === 0 && <p className="hint" style={{ padding: "12px 0" }}>조건에 맞는 호실이 없어요. 필터를 바꿔 보세요.</p>}
            {shown.map((u) => (
              <div key={u.i} className={`unit-row ${isChosen(u) ? "chosen" : ""}`}>
                <span><input type="checkbox" aria-label={`${u.complex} ${u.houseType} 비교에 넣기`} checked={picked.includes(u.i)} onChange={() => toggle(u.i)} /></span>
                <span>
                  <strong>{u.houseType}</strong> <span className="small">{u.complex}</span>{" "}
                  <a href={mapUrl(u)} target="_blank" rel="noreferrer" className="small" title={u.location ?? undefined}>지도</a>
                  {u.note && <span className="small" style={{ display: "block" }}>{u.note}</span>}
                </span>
                <span data-k="전용">
                  {u.exclusiveArea ? `${u.exclusiveArea}㎡ (${pyeong(u.exclusiveArea)})` : "-"}
                  {roomText(u) && <span className="small" style={{ display: "block" }}>{roomText(u)}</span>}
                </span>
                <span data-k="대상">{u.target} {hasProfile && (u.mine ? <span className="badge ok">지원 가능</span> : <span className="badge no">대상 아님</span>)}</span>
                <span data-k="당첨 가능성">
                  <span className={`badge ${CHANCE_BADGE[chanceOf(u).level]}`}>{chanceOf(u).label}</span>
                  <span className="small" style={{ display: "block", marginTop: 4 }}>
                    {u.waitlistOnly || u.supplyCount === 0 ? `예비 ${u.waitlistCount ?? "?"}명` : `모집 ${u.supplyCount ?? "?"}${u.waitlistCount != null ? ` · 예비 ${u.waitlistCount}` : ""}`}
                  </span>
                </span>
                <span data-k="보증금">{man(u.deposit)}</span>
                <span data-k="월임대료">{man(u.monthlyRent)}</span>
                <span data-k="월 부담"><strong>{man(monthly(u))}</strong></span>
                <span>
                  <button type="button" className={isChosen(u) && done ? "btn btn-primary btn-sm" : "chip"} style={{ height: 34, fontSize: 13, whiteSpace: "nowrap" }}
                    aria-pressed={isChosen(u) && done} title={isChosen(u) && done ? "다시 누르면 신청완료를 취소해요" : undefined} onClick={() => press(u)}>
                    {label(u)}
                  </button>
                </span>
              </div>
            ))}
          </div>
          {done && app?.unit && (
            <p className="ok" role="status" style={{ margin: 0, fontSize: 14 }}>
              {app.unit.complex} {app.unit.houseType}({app.unit.target}) 호실로 {app.status} 상태예요. 접수·서류·발표 일정이 내 일정에 담겼어요. <Link href="/schedule">내 일정 보기</Link>
            </p>
          )}
          <p className="small" style={{ margin: 0 }}>당첨 가능성은 경쟁률이 접수 뒤에야 나와서, 공고문의 바로 입주 세대수(10세대 이상 높음, 3~9 보통, 1~2 낮음)와 예비자만 뽑는지로 가늠해요.</p>
          <p className="small" style={{ margin: 0 }}>* 월 부담 = 월임대료 + 보증금을 연 3.5%로 빌렸을 때 이자. 같은 공고 안에서는 한 호실만 신청할 수 있어요.{data.conversion ? ` 보증금 전환: ${data.conversion}` : ""}</p>

          {compare.length >= 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ margin: "8px 0 0", fontSize: 17 }}>고른 호실 {compare.length}개 나란히 보기</h3>
              <div className="compare">
                {compare.map((u) => {
                  const hi = (ok: boolean) => (ok ? { color: "var(--success)", fontWeight: 700 } : undefined);
                  return (
                    <div key={u.i} className="stat" style={{ gap: 8 }}>
                      <span className="small">{u.complex}</span>
                      <strong style={{ fontSize: 18 }}>{u.houseType} · {u.target}</strong>
                      <span style={hi(u.exclusiveArea === best((x) => x.exclusiveArea, -1))}>전용 {u.exclusiveArea ?? "-"}㎡ {pyeong(u.exclusiveArea)}</span>
                      {roomText(u) && <span>{roomText(u)}</span>}
                      {u.location && <span className="small">{u.location} · <a href={mapUrl(u)} target="_blank" rel="noreferrer">지도</a></span>}
                      <span style={hi(u.deposit === best((x) => x.deposit, 1))}>보증금 {man(u.deposit)} 원</span>
                      <span style={hi(u.monthlyRent === best((x) => x.monthlyRent, 1))}>월임대료 {man(u.monthlyRent)} 원</span>
                      <span style={hi(monthly(u) === best(monthly, 1))}>월 부담 {man(monthly(u))} 원</span>
                      <span style={hi(u.supplyCount === best((x) => x.supplyCount, -1))}>
                        당첨 가능성 <span className={`badge ${CHANCE_BADGE[chanceOf(u).level]}`}>{chanceOf(u).label}</span>
                      </span>
                      <span className="small">{chanceOf(u).why}</span>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => press(u)}>{label(u)}</button>
                    </div>
                  );
                })}
              </div>
              <p className="small" style={{ margin: 0 }}>초록색은 고른 호실 중 가장 유리한 값이에요.</p>
            </div>
          )}

          <div className="ai-ask">
            <h3 style={{ margin: 0, fontSize: 17 }}>
              ✦ {compare.length ? `체크한 호실 ${compare.length}개, AI에게 물어보기` : "호실에 대해 AI에게 물어보기"}
            </h3>
            <p className="small" style={{ margin: 0 }}>
              {compare.length
                ? compare.map((u) => `${u.houseType}(${u.target})`).join(", ") + " 기준으로 답해요. 직장까지 거리, 가까운 지하철역, 방 구조 무엇이든 물어보세요."
                : "표에서 호실을 체크하면 그 호실들만 비교해서 답해요."}
            </p>
            <ChatBox
              announcementId={a.id}
              title={a.title}
              unitKeys={compare.map(keyOf)}
              placeholder={profile.manual?.workplace ? `예: ${profile.manual.workplace}까지 출퇴근 얼마나 걸려? 어느 호실이 당첨 가능성이 높아?` : "예: 강남역까지 출퇴근 얼마나 걸려? 지하철역 가까워?"}
            />
          </div>

          {data.eligibility.length > 0 && (
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 500 }}>공고문 원문의 자격 요건 보기</summary>
              <ul style={{ margin: "8px 0 0", paddingLeft: 20, fontSize: 14, lineHeight: 1.7 }}>
                {data.eligibility.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
