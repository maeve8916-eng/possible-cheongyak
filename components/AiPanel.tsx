"use client";

import Link from "next/link";
import { useProfile } from "@/lib/profileStore";
import { ChatBox } from "./ChatBox";

/** 공고 상세: AI가 공고문 원문을 읽고 내 조건으로 풀어줘요. */
export function AiPanel({ announcementId, title, url }: { announcementId: string; title: string; url?: string }) {
  const { userId } = useProfile();
  const loggedIn = userId !== "guest";

  return (
    <section className="card" style={{ borderColor: "#d9d2ff", background: "linear-gradient(180deg,#fbfaff,#fff)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2>이 공고, AI에게 물어보세요</h2>
        <span className="ai-badge">✦ AI 상담</span>
      </div>
      {!loggedIn ? (
        <p className="hint">로그인하면 AI가 공고문{url ? " 원문" : ""}을 읽고 내 서류 정보로 자격을 설명해 드려요.</p>
      ) : (
        <>
          <p className="hint" style={{ margin: 0 }}>공고문 원문과 내 서류 정보를 보고 답해요. 자격, 서류, 임대료, 위치 무엇이든 물어보세요.</p>
          <ChatBox announcementId={announcementId} title={title} placeholder="예: 이 공고 나 지원할 수 있어? 서류는 뭐 준비해?" />
          <Link href={`/chat?ann=${encodeURIComponent(announcementId)}&t=${encodeURIComponent(title)}`} style={{ fontSize: 14 }}>AI 상담 탭에서 이 대화 이어보기 →</Link>
        </>
      )}
    </section>
  );
}
