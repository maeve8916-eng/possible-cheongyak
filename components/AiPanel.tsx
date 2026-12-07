"use client";

import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { useChat } from "@/lib/useChat";
import { Markdown } from "./Markdown";

const ASKS = [
  "공고문 원문 기준으로 내가 지원할 수 있는지 확인해줘",
  "이 공고에 필요한 서류랑 준비 순서 알려줘",
  "임대료·보증금이랑 공급 호수 알려줘",
];

/** 공고 상세: AI가 공고문 원문을 읽고 내 조건으로 풀어줘요. */
export function AiPanel({ announcementId, url }: { announcementId: string; url?: string }) {
  const { profile, userId } = useProfile();
  const { messages, send, busy, status, error } = useChat(profile, announcementId);
  const loggedIn = userId !== "guest";
  const answer = messages.filter((m) => m.role === "assistant").at(-1);
  const asked = messages.filter((m) => m.role === "user").at(-1);

  return (
    <section className="card" style={{ borderColor: "#d9d2ff", background: "linear-gradient(180deg,#fbfaff,#fff)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2>AI가 이 공고를 내 조건으로 풀어드려요</h2>
        <span className="ai-badge">✦ AI 상담</span>
      </div>
      {!loggedIn ? (
        <p className="hint">로그인하면 AI가 공고문{url ? " 원문" : ""}을 읽고 내 서류 정보로 자격을 설명해 드려요.</p>
      ) : (
        <>
          <div className="chips">
            {ASKS.map((q) => (
              <button key={q} type="button" className="chip" disabled={busy} onClick={() => send(q)} style={{ height: "auto", minHeight: 40, padding: "8px 14px", textAlign: "left" }}>{q}</button>
            ))}
          </div>
          {asked && <p className="small" style={{ margin: 0 }}>Q. {asked.content}</p>}
          {status && <p className="hint" role="status" style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="spinner" style={{ width: 16, height: 16, borderWidth: 3, alignSelf: "auto" }} />{status}</p>}
          {answer?.content && <div className="bubble ai" style={{ maxWidth: "100%" }}><Markdown text={answer.content} /></div>}
          {error && <p className="err">{error}</p>}
          {answer?.content && !busy && (
            <Link href={`/chat?ann=${encodeURIComponent(announcementId)}`} style={{ fontSize: 15 }}>AI 상담에서 이어서 물어보기 →</Link>
          )}
        </>
      )}
    </section>
  );
}
