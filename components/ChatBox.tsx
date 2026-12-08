"use client";

import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/lib/profileStore";
import { useChat } from "@/lib/useChat";
import { Markdown } from "./Markdown";

/** 공고 화면 안에서 바로 이어 묻는 AI 대화창 */
export function ChatBox({ announcementId, title, unitKeys, placeholder }: { announcementId: string; title: string; unitKeys?: string[]; placeholder: string }) {
  const { profile } = useProfile();
  const { messages, send, busy, status, error } = useChat(profile, announcementId, unitKeys, { title });
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const started = messages.length > 0;

  useEffect(() => {
    if (started) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, status, started]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    send(text);
    setText("");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {started && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 520, overflowY: "auto", padding: "4px 2px" }} aria-live="polite">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="bubble me">{m.content}</div>
            ) : m.content ? (
              <div key={i} className="bubble ai"><Markdown text={m.content} /></div>
            ) : null,
          )}
          {status && (
            <p className="hint" role="status" style={{ display: "flex", gap: 8, alignItems: "center", margin: 0 }}>
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 3, alignSelf: "auto" }} />{status}
            </p>
          )}
          <div ref={end} />
        </div>
      )}
      {error && <p className="err">{error}</p>}
      <form onSubmit={submit} style={{ display: "flex", gap: 8 }}>
        <input className="input" style={{ flex: 1, minWidth: 0 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="AI에게 질문" disabled={busy} />
        <button className="btn btn-primary" style={{ height: 52, flex: "none", padding: "0 18px" }} disabled={busy || !text.trim()}>보내기</button>
      </form>
    </div>
  );
}
