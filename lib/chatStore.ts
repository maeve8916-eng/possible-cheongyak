"use client";

import { readJson, writeJson } from "./profileStore";
import type { ChatMsg } from "./useChat";

/** AI 상담 대화 기록. 공고마다 대화 하나(이름 = 공고명), 공고 없이 나눈 대화는 "general". */
export type ChatThread = { id: string; title: string; annId?: string; messages: ChatMsg[]; updatedAt: string };

export const GENERAL = "general";
const key = (userId: string) => `doeneun:chats:${userId}`;
export const CHATS_EVENT = "doeneun:chats";

export function readThreads(userId: string): ChatThread[] {
  const all = readJson<Record<string, ChatThread>>(key(userId)) ?? {};
  return Object.values(all).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function readThread(userId: string, id: string): ChatThread | undefined {
  return readJson<Record<string, ChatThread>>(key(userId))?.[id];
}

export function appendThread(userId: string, id: string, title: string | undefined, msgs: ChatMsg[]) {
  const all = readJson<Record<string, ChatThread>>(key(userId)) ?? {};
  const cur = all[id];
  all[id] = {
    id,
    annId: id === GENERAL ? undefined : id,
    title: title || cur?.title || (id === GENERAL ? "일반 상담" : "공고 상담"),
    messages: [...(cur?.messages ?? []), ...msgs].slice(-60),
    updatedAt: new Date().toISOString(),
  };
  writeJson(key(userId), all);
  window.dispatchEvent(new Event(CHATS_EVENT));
}

export function removeThread(userId: string, id: string) {
  const all = readJson<Record<string, ChatThread>>(key(userId)) ?? {};
  delete all[id];
  writeJson(key(userId), all);
  window.dispatchEvent(new Event(CHATS_EVENT));
}
