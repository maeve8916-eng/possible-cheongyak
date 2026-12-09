"use client";

import { useEffect, useMemo, useState } from "react";
import { useProfile, readJson, writeJson } from "@/lib/profileStore";
import { useApplications } from "@/lib/applications";

/**
 * 커뮤니티: ① 우리 동네(단지 단위) 실거주 정보 + 댓글 ② 주택 유형별 게시판(당첨·거주 후기)
 * 글·댓글은 지금은 이 브라우저(localStorage)에 저장해요. 서버 DB를 붙이면 저장소만 바꾸면 돼요.
 */
type Comment = { id: string; author: string; text: string; at: string; tag?: string };
type Post = { id: string; board: string; cat: string; title: string; body: string; author: string; at: string; comments: Comment[] };
type Nb =
  | { ok: true; place: string; address: string | null; summary: string; groups: { title: string; items: { name: string; detail: string }[] }[]; sources: { title: string; url: string }[]; fetchedAt: string }
  | { ok: false; message: string };

const BOARDS = ["행복주택", "국민임대", "매입임대", "전세임대", "장기전세", "영구임대", "10년 공공임대"];
const CATS = ["당첨 후기", "거주 후기", "질문"];
const PLACE_TAGS = ["교통", "생활·편의", "소음·관리", "학교·보육", "기타"];
const SUGGEST = ["서울가좌역 행복주택", "휘경 행복주택", "의왕월암 공공주택지구"];

const POSTS_KEY = "doeneun:community:posts";
const placeKey = (p: string) => `doeneun:community:place:${p}`;
const uid = () => Math.random().toString(36).slice(2, 10);
const mask = (n?: string) => (n ? (n.length <= 2 ? `${n[0]}*` : `${n[0]}${"*".repeat(n.length - 2)}${n[n.length - 1]}`) : "익명");
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "오늘" : d < 30 ? `${d}일 전` : `${Math.floor(d / 30)}달 전`;
};
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

const SEED: Post[] = [
  { id: "s1", board: "행복주택", cat: "당첨 후기", title: "청년 계층 예비 12번에서 3달 만에 입주했어요", author: "이*원", at: daysAgo(3),
    body: "처음엔 예비 순번이라 기대 안 했는데, 계약 포기 세대가 생각보다 많았어요. 예비 순번이 공급 세대수 안쪽이면 꽤 희망 있어요. 서류는 소득금액증명이랑 건보 자격득실 미리 떼 두세요.",
    comments: [{ id: "c1", author: "박*진", text: "예비 순번 연락은 문자로 왔나요?", at: daysAgo(2) }, { id: "c2", author: "이*원", text: "네 문자 오고 다음 날 LH에서 전화 왔어요.", at: daysAgo(2) }] },
  { id: "s2", board: "행복주택", cat: "거주 후기", title: "16㎡ 원룸 1년 살아본 후기", author: "정*우", at: daysAgo(9),
    body: "혼자 살기엔 충분해요. 빌트인 냉장고·세탁기 있어서 이사 짐이 적었어요. 대신 수납이 부족해서 침대 밑 수납함은 필수. 관리비는 여름 기준 월 7만 원대였어요.", comments: [] },
  { id: "s3", board: "국민임대", cat: "당첨 후기", title: "신혼부부 맞벌이 합산 소득으로 당첨됐어요", author: "최*아", at: daysAgo(15),
    body: "부부 합산이 기준 근처라 걱정했는데 맞벌이 기준이 따로 있어서 통과했어요. 배우자 서류도 같이 준비해야 하니 미리 공유받아 두세요.",
    comments: [{ id: "c3", author: "김*수", text: "합산 몇 %였는지 여쭤봐도 될까요?", at: daysAgo(14) }] },
  { id: "s4", board: "매입임대", cat: "질문", title: "매입임대 청년 1순위 조건 헷갈려요", author: "한*솔", at: daysAgo(1),
    body: "부모님과 따로 살면 부모 소득도 보나요? 공고문마다 표현이 조금씩 달라서요.", comments: [] },
  { id: "s5", board: "전세임대", cat: "거주 후기", title: "전세임대로 집 구하는 데 걸린 시간", author: "윤*희", at: daysAgo(20),
    body: "당첨 후 집 찾는 데 한 달 반 걸렸어요. LH 전세임대 가능한 집인지 중개사분께 처음부터 말하는 게 시간 아끼는 방법이에요.", comments: [] },
];

export default function CommunityPage() {
  const [tab, setTab] = useState<"place" | "board">("place");
  return (
    <main className="page w-1120">
      <div className="section-head"><h1 style={{ margin: 0, fontSize: 28 }}>커뮤니티</h1></div>
      <p className="lead" style={{ margin: 0 }}>살아본 사람, 당첨된 사람의 이야기를 나눠요.</p>
      <div className="chips" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "place"} className="chip" aria-pressed={tab === "place"} onClick={() => setTab("place")}>우리 동네 실거주 정보</button>
        <button type="button" role="tab" aria-selected={tab === "board"} className="chip" aria-pressed={tab === "board"} onClick={() => setTab("board")}>주택 유형별 게시판</button>
      </div>
      {tab === "place" ? <PlaceTab /> : <BoardTab />}
    </main>
  );
}

function PlaceTab() {
  const { profile } = useProfile();
  const { apps } = useApplications();
  const mine = useMemo(() => [...new Set(Object.values(apps).map((a) => a.unit?.complex).filter((x): x is string => Boolean(x)))], [apps]);
  const chips = [...new Set([...mine, ...SUGGEST])].slice(0, 6);
  const [q, setQ] = useState("");
  const [place, setPlace] = useState<string | null>(null);
  const [nb, setNb] = useState<Nb | null>(null);
  const [secs, setSecs] = useState(0);
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [tag, setTag] = useState(PLACE_TAGS[0]);

  useEffect(() => {
    if (!place) return;
    setNb(null);
    setSecs(0);
    setComments(readJson<Comment[]>(placeKey(place)) ?? []);
    let alive = true;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    fetch(`/api/neighborhood?q=${encodeURIComponent(place)}`)
      .then((r) => r.json())
      .then((j: Nb) => alive && setNb(j))
      .catch(() => alive && setNb({ ok: false, message: "주변 정보를 불러오지 못했어요." }))
      .finally(() => clearInterval(t));
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [place]);

  function add() {
    if (!place || !text.trim()) return;
    const next = [{ id: uid(), author: mask(profile.identity?.name), text: text.trim(), tag, at: new Date().toISOString() }, ...comments];
    setComments(next);
    writeJson(placeKey(place), next);
    setText("");
  }

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <form className="card" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) setPlace(q.trim()); }}>
        <h2 style={{ margin: 0 }}>어느 단지가 궁금하세요?</h2>
        <p className="hint" style={{ margin: 0 }}>AI가 웹에서 주변 교통·마트·학교·병원·공원을 찾아 정리하고, 아래에 실제 사는 분들이 정보를 보태요.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="input" style={{ flex: 1 }} placeholder="단지명 또는 주소 (예: 서울가좌역 행복주택)" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-primary" style={{ height: 48 }}>찾기</button>
        </div>
        <div className="chips">
          {chips.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={place === c} onClick={() => { setQ(c); setPlace(c); }}>
              {mine.includes(c) ? "★ " : ""}{c}
            </button>
          ))}
        </div>
        {mine.length > 0 && <p className="small" style={{ margin: 0 }}>★ 내가 신청한 호실의 단지예요.</p>}
      </form>

      {place && (
        <div className="card" style={{ gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <h2 style={{ margin: 0 }}>{place}</h2>
            <span className="ai-badge">✦ AI가 웹에서 찾아 정리</span>
          </div>
          {!nb ? (
            <p className="hint" role="status" style={{ display: "flex", gap: 10, alignItems: "center", margin: 0 }}>
              <span className="spinner" style={{ width: 18, height: 18, borderWidth: 3, alignSelf: "auto" }} />
              주변 시설을 웹에서 찾고 있어요… {secs}초 (처음 한 번만 30초 안팎)
            </p>
          ) : !nb.ok ? (
            <p className="hint" style={{ margin: 0 }}>{nb.message}</p>
          ) : (
            <>
              {nb.address && <p className="small" style={{ margin: 0 }}>{nb.address} · <a href={`https://map.naver.com/p/search/${encodeURIComponent(nb.address)}`} target="_blank" rel="noreferrer">지도</a></p>}
              {nb.summary && <p style={{ margin: 0 }}>{nb.summary}</p>}
              <div className="nb-grid">
                {nb.groups.map((g) => (
                  <div key={g.title} className="stat" style={{ gap: 6 }}>
                    <strong>{g.title}</strong>
                    {g.items.map((it, i) => <span key={i} style={{ fontSize: 14 }}>{it.name} <span className="small">· {it.detail}</span></span>)}
                  </div>
                ))}
              </div>
              {nb.sources.length > 0 && (
                <p className="small" style={{ margin: 0 }}>출처: {nb.sources.slice(0, 4).map((s, i) => <span key={s.url}>{i ? " · " : ""}<a href={s.url} target="_blank" rel="noreferrer">{s.title.slice(0, 24)}</a></span>)}</p>
              )}
            </>
          )}

          <div style={{ borderTop: "1px solid var(--divider)", paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 17 }}>실거주 정보 {comments.length}개</h3>
            <div className="chips">
              {PLACE_TAGS.map((t) => <button key={t} type="button" className="chip" aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input" style={{ flex: 1 }} placeholder="살아보니 어땠나요? 예: 출근 시간엔 마을버스가 10분 간격이에요" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
              <button type="button" className="btn btn-primary" style={{ height: 48 }} onClick={add} disabled={!text.trim()}>남기기</button>
            </div>
            {comments.length === 0 && <p className="hint" style={{ margin: 0 }}>아직 실거주 정보가 없어요. 첫 정보를 남겨 주세요.</p>}
            {comments.map((c) => (
              <div key={c.id} className="comment">
                <span className="small">{c.tag && <span className="badge check" style={{ marginRight: 6 }}>{c.tag}</span>}{c.author} · {ago(c.at)}</span>
                <span>{c.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function BoardTab() {
  const { profile } = useProfile();
  const [posts, setPosts] = useState<Post[]>([]);
  const [board, setBoard] = useState(BOARDS[0]);
  const [cat, setCat] = useState("전체");
  const [open, setOpen] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState({ cat: CATS[0], title: "", body: "" });
  const [reply, setReply] = useState("");

  useEffect(() => setPosts(readJson<Post[]>(POSTS_KEY) ?? SEED), []);
  const save = (next: Post[]) => { setPosts(next); writeJson(POSTS_KEY, next); };
  const me = mask(profile.identity?.name);
  const list = posts.filter((p) => p.board === board && (cat === "전체" || p.cat === cat)).sort((a, b) => b.at.localeCompare(a.at));
  const count = (b: string) => posts.filter((p) => p.board === b).length;

  function submit() {
    if (!draft.title.trim() || !draft.body.trim()) return;
    save([{ id: uid(), board, cat: draft.cat, title: draft.title.trim(), body: draft.body.trim(), author: me, at: new Date().toISOString(), comments: [] }, ...posts]);
    setDraft({ cat: CATS[0], title: "", body: "" });
    setWriting(false);
  }
  function comment(id: string) {
    if (!reply.trim()) return;
    save(posts.map((p) => (p.id === id ? { ...p, comments: [...p.comments, { id: uid(), author: me, text: reply.trim(), at: new Date().toISOString() }] } : p)));
    setReply("");
  }

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="chips">
        {BOARDS.map((b) => (
          <button key={b} type="button" className="chip" aria-pressed={board === b} onClick={() => { setBoard(b); setOpen(null); }}>{b} 커뮤니티 {count(b) ? `· ${count(b)}` : ""}</button>
        ))}
      </div>
      <div className="card" style={{ gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>{board} 커뮤니티</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setWriting((w) => !w)}>{writing ? "닫기" : "글쓰기"}</button>
        </div>
        <div className="chips">
          {["전체", ...CATS].map((c) => <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        {writing && (
          <div className="write-box">
            <div className="chips">{CATS.map((c) => <button key={c} type="button" className="chip" aria-pressed={draft.cat === c} onClick={() => setDraft({ ...draft, cat: c })}>{c}</button>)}</div>
            <input className="input" placeholder="제목" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <textarea className="input" style={{ minHeight: 110, paddingTop: 12 }} placeholder="당첨 과정, 살아보니 좋은 점·아쉬운 점, 서류 팁 등을 나눠 주세요." value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: "flex-end" }} onClick={submit} disabled={!draft.title.trim() || !draft.body.trim()}>올리기</button>
          </div>
        )}
        {list.length === 0 && <p className="hint" style={{ margin: 0 }}>아직 글이 없어요. 첫 후기를 남겨 주세요.</p>}
        {list.map((p) => (
          <article key={p.id} className="post">
            <button type="button" className="post-head" onClick={() => { setOpen(open === p.id ? null : p.id); setReply(""); }} aria-expanded={open === p.id}>
              <span className={`badge ${p.cat === "당첨 후기" ? "ok" : p.cat === "질문" ? "check" : "no"}`}>{p.cat}</span>
              <strong>{p.title}</strong>
              <span className="small">{p.author} · {ago(p.at)} · 댓글 {p.comments.length}</span>
            </button>
            {open === p.id && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 4px 8px" }}>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{p.body}</p>
                {p.comments.map((c) => <div key={c.id} className="comment"><span className="small">{c.author} · {ago(c.at)}</span><span>{c.text}</span></div>)}
                <div style={{ display: "flex", gap: 8 }}>
                  <input className="input" style={{ flex: 1, height: 44 }} placeholder="댓글 달기" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === "Enter" && comment(p.id)} />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => comment(p.id)} disabled={!reply.trim()}>등록</button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
