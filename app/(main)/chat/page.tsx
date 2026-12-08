"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useProfile } from "@/lib/profileStore";
import { useChat } from "@/lib/useChat";
import { Markdown } from "@/components/Markdown";
import { CHATS_EVENT, GENERAL, readThreads, removeThread, type ChatThread } from "@/lib/chatStore";

const SUGGEST_SINGLE = [
  "지금 지원할 수 있는 공고 마감 순서대로 다 알려줘",
  "확인필요로 나온 공고는 뭘 확인해야 해?",
  "직장에서 출퇴근하기 좋은 공고만 골라줘",
  "행복주택이랑 매입임대 차이가 뭐야?",
];
const SUGGEST_COUPLE = [
  "맞벌이 신혼부부로 지원할 수 있는 공고 다 알려줘",
  "부부 합산 소득이면 어떤 유형이 유리해?",
  "신혼부부 Ⅰ유형이랑 Ⅱ유형 차이가 뭐야?",
  "아이 계획이 있으면 어떤 공고를 노려야 해?",
];

function Chat() {
  const params = useSearchParams();
  const focusId = params.get("ann") ?? undefined;
  const { profile, ready, userId } = useProfile();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  useEffect(() => {
    if (!ready || userId === "guest") return;
    const load = () => setThreads(readThreads(userId));
    load();
    window.addEventListener(CHATS_EVENT, load);
    return () => window.removeEventListener(CHATS_EVENT, load);
  }, [ready, userId]);
  const current = threads.find((t) => t.id === (focusId ?? GENERAL));
  const title = current?.title ?? params.get("t") ?? undefined;
  const { messages, send, busy, status, error } = useChat(profile, focusId, undefined, { title, restore: ready });
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const couple = profile.docs.marriage?.marital === "married" || profile.docs.marriage?.marital === "engaged";
  const suggest = focusId
    ? ["이 공고 내가 지원할 수 있어? 공고문 기준으로 봐줘", "이 공고 필요한 서류 알려줘", "이 공고랑 같이 넣을 만한 공고도 알려줘"]
    : couple
      ? SUGGEST_COUPLE
      : SUGGEST_SINGLE;

  // 홈에서 고른 질문(?q=)은 바로 물어봐요
  const asked = useRef(false);
  const initial = params.get("q");
  useEffect(() => {
    if (!ready || asked.current || !initial || userId === "guest") return;
    asked.current = true;
    send(initial);
  }, [ready, initial, userId, send]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  if (ready && userId === "guest") {
    return (
      <main className="page w-720" style={{ paddingTop: 72 }}>
        <span className="ai-badge" style={{ alignSelf: "flex-start" }}>✦ AI 상담</span>
        <h1 className="title">가입하면 AI가 내 서류로 자격을 설명해 드려요</h1>
        <p className="lead">공공서류에서 불러온 내 소득·혼인·주택 정보와 서울·경기 공고 전체를 바탕으로, 어떤 공고에 왜 지원할 수 있는지 대화로 알려드려요.</p>
        <Link href="/" className="btn btn-primary">3분 만에 시작하기</Link>
      </main>
    );
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim()) return;
    send(text);
    setText("");
  }

  const when = (iso: string) => {
    const d = new Date(iso);
    return `${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const list = (
    <ul className="chat-threads">
      <li>
        <Link href="/chat" aria-current={!focusId ? "page" : undefined}>
          <strong>일반 상담</strong>
          <span className="small">{threads.find((t) => t.id === GENERAL) ? when(threads.find((t) => t.id === GENERAL)!.updatedAt) : "공고 전체에 대해 물어보기"}</span>
        </Link>
      </li>
      {threads.filter((t) => t.id !== GENERAL).map((t) => (
        <li key={t.id}>
          <Link href={`/chat?ann=${encodeURIComponent(t.id)}`} aria-current={t.id === focusId ? "page" : undefined}>
            <strong>{t.title}</strong>
            <span className="small">{when(t.updatedAt)} · {t.messages.filter((m) => m.role === "user").length}개 질문</span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <main className="page w-1120 chat-layout" style={{ paddingTop: 28, minHeight: "calc(100vh - 80px)" }}>
      <aside className="chat-side">
        <h2 style={{ fontSize: 16, margin: 0 }}>지난 상담</h2>
        {list}
      </aside>
      <details className="chat-side-m">
        <summary>지난 상담 {threads.filter((t) => t.id !== GENERAL).length + 1}개 보기</summary>
        {list}
      </details>
      <div className="chat-main">
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="ai-badge" style={{ alignSelf: "flex-start" }}>✦ AI 상담 · Claude</span>
        <h1 className="title" style={{ fontSize: 26 }}>청약 자격, 무엇이든 물어보세요</h1>
        <p className="lead" style={{ fontSize: 15 }}>
          {profile.completedAt
            ? "내 서류 정보와 판정 결과, 서울·경기 LH·SH·GH 공고 전체를 보고 답해요. 공고문 원문이 필요하면 직접 읽고 답해요."
            : "가입 정보를 마치면 내 조건으로 답해 드려요. 지금은 일반 기준으로 답해요."}
        </p>
        {focusId && (
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <span className="pill blue">{title ?? "보고 있던 공고"}</span>
            <Link href={`/announcements/${encodeURIComponent(focusId)}`} style={{ fontSize: 14 }}>공고 보기</Link>
          </div>
        )}
      </div>

      <section style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }} aria-live="polite">
        {messages.length === 0 && (
          <div className="chips">
            {suggest.map((q) => (
              <button key={q} type="button" className="chip" onClick={() => send(q)} style={{ height: "auto", minHeight: 44, padding: "10px 16px", textAlign: "left" }}>{q}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="bubble me">{m.content}</div>
          ) : m.content ? (
            <div key={i} className="bubble ai"><Markdown text={m.content} /></div>
          ) : null,
        )}
        {status && (
          <p className="hint" role="status" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="spinner" style={{ width: 16, height: 16, borderWidth: 3, alignSelf: "auto" }} />{status}
          </p>
        )}
        {error && <p className="err">{error}</p>}
        <div ref={end} />
      </section>

      <form onSubmit={submit} style={{ position: "sticky", bottom: 12, display: "flex", gap: 8, background: "var(--bg)", paddingTop: 8 }}>
        <input className="input" style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 다음 달 마감인 행복주택 중에 내가 되는 거 있어?" aria-label="질문" disabled={busy} />
        <button className="btn btn-primary" style={{ height: 52 }} disabled={busy || !text.trim()}>보내기</button>
      </form>
      <p className="small" style={{ margin: 0 }}>
        AI 답변은 공고문과 기관 심사로 최종 확정돼요. 대화 기록은 이 기기에만 저장돼요.
        {messages.length > 0 && !busy && (
          <>
            {" "}
            <button type="button" className="btn-text" style={{ border: "none", cursor: "pointer", fontSize: 13, padding: 0 }}
              onClick={() => { removeThread(userId, focusId ?? GENERAL); window.location.reload(); }}>
              이 대화 지우기
            </button>
          </>
        )}
      </p>
      </div>
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <Chat />
    </Suspense>
  );
}
