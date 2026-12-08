"use client";

import { useCallback, useRef, useState } from "react";
import type { Profile } from "./types";

export type ChatMsg = { role: "user" | "assistant"; content: string };

/** /api/chat 스트림을 받아 대화에 이어 붙여요. */
export function useChat(profile: Profile, focusId?: string, unitKeys?: string[]) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<ChatMsg[]>([]);

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || busy) return;
      const history: ChatMsg[] = [...ref.current, { role: "user", content: q }];
      ref.current = [...history, { role: "assistant", content: "" }];
      setMessages(ref.current);
      setBusy(true);
      setError(null);
      setStatus("내 판정 결과와 공고를 살펴보고 있어요…");
      const append = (v: string) => {
        const last = ref.current[ref.current.length - 1];
        ref.current = [...ref.current.slice(0, -1), { ...last, content: last.content + v }];
        setMessages(ref.current);
      };
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messages: history,
            focusId,
            unitKeys,
            profile: { identity: profile.identity, docs: profile.docs, manual: profile.manual, spouse: profile.spouse, completedAt: profile.completedAt },
          }),
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.message ?? "AI 상담에 연결하지 못했어요.");
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const ev = JSON.parse(line) as { t: string; v: string };
            if (ev.t === "text") {
              setStatus(null);
              append(ev.v);
            } else if (ev.t === "status") setStatus(ev.v);
            else if (ev.t === "error") setError(ev.v);
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "AI 상담에 연결하지 못했어요.");
      } finally {
        // 답이 비었으면 빈 말풍선을 지워요
        if (!ref.current[ref.current.length - 1]?.content) {
          ref.current = ref.current.slice(0, -1);
          setMessages(ref.current);
        }
        setBusy(false);
        setStatus(null);
      }
    },
    [busy, focusId, profile, unitKeys],
  );

  return { messages, send, busy, status, error };
}
